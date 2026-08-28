import { and, asc, cosineDistance, desc, eq, exists, inArray, not, or, sql } from "drizzle-orm";
import { getDb, withDbRetry } from "@/lib/db";
import { chats, chunks, documents, messages } from "@/lib/db/schema";
import { FALLBACK_CHUNK_LIMIT, MIN_SIMILARITY, RETRIEVAL_LIMIT } from "@/lib/constants";
import type { ChatUIMessage, DocumentRecord, RetrievedChunk } from "@/lib/types";

function db() {
  return getDb();
}

export async function createChat(title = "New conversation") {
  return withDbRetry(async () => {
    const [chat] = await db().insert(chats).values({ title }).returning();
    return chat;
  });
}

export async function listChats() {
  return withDbRetry(() =>
    db()
      .select()
      .from(chats)
      .where(
        or(
          exists(
            db()
              .select({ id: messages.id })
              .from(messages)
              .where(eq(messages.chatId, chats.id)),
          ),
          exists(
            db()
              .select({ id: documents.id })
              .from(documents)
              .where(eq(documents.chatId, chats.id)),
          ),
        ),
      )
      .orderBy(desc(chats.updatedAt)),
  );
}

export async function getChat(chatId: string) {
  return withDbRetry(async () => {
    const [chat] = await db().select().from(chats).where(eq(chats.id, chatId));
    return chat ?? null;
  });
}

export async function touchChat(chatId: string, title?: string) {
  await withDbRetry(async () => {
    await db()
      .update(chats)
      .set({
        updatedAt: new Date(),
        ...(title ? { title } : {}),
      })
      .where(eq(chats.id, chatId));
  });
}

export async function deleteChat(chatId: string) {
  await withDbRetry(() => db().delete(chats).where(eq(chats.id, chatId)));
}

export async function listMessages(chatId: string): Promise<ChatUIMessage[]> {
  return withDbRetry(async () => {
    const rows = await db()
      .select()
      .from(messages)
      .where(eq(messages.chatId, chatId))
      .orderBy(asc(messages.createdAt));

    return rows.map((row) => ({
      id: row.id,
      role: row.role as ChatUIMessage["role"],
      parts: row.parts as ChatUIMessage["parts"],
    }));
  });
}

export async function upsertMessage(
  chatId: string,
  message: ChatUIMessage,
) {
  await withDbRetry(async () => {
    await db()
      .insert(messages)
      .values({
        id: message.id,
        chatId,
        role: message.role,
        parts: message.parts,
      })
      .onConflictDoUpdate({
        target: messages.id,
        set: {
          role: message.role,
          parts: message.parts,
        },
      });
  });
}

export async function replaceChatMessages(
  chatId: string,
  nextMessages: ChatUIMessage[],
) {
  const ids = nextMessages.map((message) => message.id);

  if (ids.length === 0) {
    await withDbRetry(() =>
      db().delete(messages).where(eq(messages.chatId, chatId)),
    );
    return;
  }

  await withDbRetry(() =>
    db()
      .delete(messages)
      .where(and(eq(messages.chatId, chatId), not(inArray(messages.id, ids)))),
  );

  for (const message of nextMessages) {
    await upsertMessage(chatId, message);
  }
}

export function toDocumentRecord(
  row: typeof documents.$inferSelect,
): DocumentRecord {
  return {
    id: row.id,
    chatId: row.chatId,
    filename: row.filename,
    mimeType: row.mimeType,
    pageCount: row.pageCount,
    chunkCount: row.chunkCount,
    status: row.status === "error" ? "error" : "ready",
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listDocuments(chatId: string): Promise<DocumentRecord[]> {
  return withDbRetry(async () => {
    const rows = await db()
      .select()
      .from(documents)
      .where(eq(documents.chatId, chatId))
      .orderBy(desc(documents.createdAt));

    return rows.map(toDocumentRecord);
  });
}

export async function insertDocument(values: {
  chatId: string;
  filename: string;
  mimeType: string;
  pageCount: number | null;
  chunkCount: number;
}) {
  return withDbRetry(async () => {
    const [row] = await db().insert(documents).values(values).returning();
    return row;
  });
}

export async function insertChunks(
  values: {
    documentId: string;
    chatId: string;
    content: string;
    page: number | null;
    section: string | null;
    chunkIndex: number;
    embedding: number[];
  }[],
) {
  if (values.length === 0) return;
  await withDbRetry(() => db().insert(chunks).values(values));
}

export async function searchChunks(
  chatId: string,
  queryEmbedding: number[],
  limit = RETRIEVAL_LIMIT,
): Promise<RetrievedChunk[]> {
  return withDbRetry(async () => {
    const distance = cosineDistance(chunks.embedding, queryEmbedding);
    const similarity = sql<number>`1 - (${distance})`;

    const rows = await db()
      .select({
        id: chunks.id,
        content: chunks.content,
        page: chunks.page,
        section: chunks.section,
        filename: documents.filename,
        similarity,
      })
      .from(chunks)
      .innerJoin(documents, eq(chunks.documentId, documents.id))
      .where(eq(chunks.chatId, chatId))
      .orderBy(asc(distance))
      .limit(limit);

    return rows
      .map((row) => ({
        ...row,
        similarity: Number(row.similarity),
      }))
      .filter((row) => row.similarity >= MIN_SIMILARITY);
  });
}

export async function listChatChunks(
  chatId: string,
  limit = FALLBACK_CHUNK_LIMIT,
): Promise<RetrievedChunk[]> {
  return withDbRetry(async () => {
    const rows = await db()
      .select({
        id: chunks.id,
        content: chunks.content,
        page: chunks.page,
        section: chunks.section,
        filename: documents.filename,
      })
      .from(chunks)
      .innerJoin(documents, eq(chunks.documentId, documents.id))
      .where(eq(chunks.chatId, chatId))
      .orderBy(asc(chunks.chunkIndex))
      .limit(limit);

    return rows.map((row) => ({
      ...row,
      similarity: 1,
    }));
  });
}

export async function getChunksByIds(ids: string[], chatId: string) {
  if (ids.length === 0) return [];

  return withDbRetry(() =>
    db()
      .select({
        id: chunks.id,
        content: chunks.content,
        page: chunks.page,
        section: chunks.section,
        filename: documents.filename,
      })
      .from(chunks)
      .innerJoin(documents, eq(chunks.documentId, documents.id))
      .where(and(inArray(chunks.id, ids), eq(chunks.chatId, chatId))),
  );
}
