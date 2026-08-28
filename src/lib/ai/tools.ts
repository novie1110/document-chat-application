import { tool } from "ai";
import { z } from "zod";
import { getChunksByIds } from "@/lib/db/queries";
import { formatLocator } from "@/lib/rag/chunk";
import type { DocumentBrief, DocumentRecord, EvidenceItem } from "@/lib/types";

export function buildChatTools(options: {
  chatId: string;
  documents: DocumentRecord[];
}) {
  const latestDocument = options.documents[0];

  return {
    presentEvidence: tool({
      description:
        "Show expandable evidence cards for the sources used in the answer. Call this before answering any factual question about the uploaded document. Use at most 8 chunk IDs from the retrieved sources list. Prefer the most relevant passages.",
      inputSchema: z.object({
        citations: z
          .array(
            z.object({
              chunkId: z
                .string()
                .describe("The exact chunk ID from the retrieved sources."),
              why: z
                .string()
                .describe("One sentence on how this excerpt supports the answer."),
            }),
          )
          .min(1)
          .max(24),
      }),
      execute: async ({ citations }): Promise<{ items: EvidenceItem[] }> => {
        const chosen = citations.slice(0, 8);
        const rows = await getChunksByIds(
          chosen.map((citation) => citation.chunkId),
          options.chatId,
        );
        const byId = new Map(rows.map((row) => [row.id, row]));

        const items = chosen.flatMap((citation) => {
          const row = byId.get(citation.chunkId);
          if (!row) return [];
          return [
            {
              chunkId: row.id,
              filename: row.filename,
              locator: formatLocator(row.page, row.section),
              excerpt: row.content,
              score: null,
              why: citation.why,
            } satisfies EvidenceItem,
          ];
        });

        return { items };
      },
    }),
    documentBrief: tool({
      description:
        "Show a structured overview after a document is uploaded. Include a short summary, key topics, and useful follow-up questions.",
      inputSchema: z.object({
        summary: z
          .string()
          .describe("2-3 sentences describing what the document is about."),
        keyTopics: z
          .array(z.string())
          .min(1)
          .max(12)
          .describe("Concrete topics or sections found in the document."),
        suggestedQuestions: z
          .array(z.string())
          .min(1)
          .max(8)
          .describe("Questions the user can ask next, grounded in the document."),
      }),
      execute: async ({
        summary,
        keyTopics,
        suggestedQuestions,
      }): Promise<DocumentBrief> => {
        return {
          filename: latestDocument?.filename ?? "Uploaded document",
          kind: latestDocument?.mimeType ?? "unknown",
          pageCount: latestDocument?.pageCount ?? null,
          chunkCount: latestDocument?.chunkCount ?? 0,
          summary,
          keyTopics: keyTopics.slice(0, 6),
          suggestedQuestions: suggestedQuestions.slice(0, 4),
        };
      },
    }),
  };
}
