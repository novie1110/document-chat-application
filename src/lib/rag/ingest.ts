import { MAX_CHUNKS_PER_DOCUMENT } from "@/lib/constants";
import { insertChunks, insertDocument } from "@/lib/db/queries";
import { chunkSections } from "@/lib/rag/chunk";
import { embedChunks } from "@/lib/rag/embed";
import { extractFile } from "@/lib/rag/extract";

export async function ingestDocument(chatId: string, file: File) {
  const extracted = await extractFile(file);

  if (extracted.sections.length === 0) {
    throw new Error(
      "No extractable text was found. Scanned PDFs without a text layer are not supported.",
    );
  }

  const chunks = chunkSections(extracted.sections).slice(
    0,
    MAX_CHUNKS_PER_DOCUMENT,
  );

  if (chunks.length === 0) {
    throw new Error("The file did not contain enough text to index.");
  }

  const embeddings = await embedChunks(chunks.map((chunk) => chunk.content));

  const document = await insertDocument({
    chatId,
    filename: file.name,
    mimeType: extracted.mimeType,
    pageCount: extracted.pageCount,
    chunkCount: chunks.length,
  });

  await insertChunks(
    chunks.map((chunk, index) => ({
      documentId: document.id,
      chatId,
      content: chunk.content,
      page: chunk.page,
      section: chunk.section,
      chunkIndex: chunk.chunkIndex,
      embedding: embeddings[index],
    })),
  );

  return document;
}
