import { formatLocator } from "@/lib/rag/chunk";
import { FALLBACK_CHUNK_LIMIT } from "@/lib/constants";
import type { DocumentRecord, RetrievedChunk } from "@/lib/types";

export function capSources(sources: RetrievedChunk[]) {
  return sources.slice(0, FALLBACK_CHUNK_LIMIT);
}

export function buildSystemPrompt(options: {
  documents: DocumentRecord[];
  sources: RetrievedChunk[];
  justIngested: boolean;
}) {
  const documentList =
    options.documents.length === 0
      ? "No documents are indexed in this conversation yet."
      : options.documents
          .map((document) => {
            const pages = document.pageCount
              ? `${document.pageCount} pages`
              : "text file";
            return `- ${document.filename} (${pages}, ${document.chunkCount} chunks)`;
          })
          .join("\n");

  const sourceBlock =
    options.sources.length === 0
      ? "No retrieved passages matched this question."
      : options.sources
          .map((source, index) => {
            const locator = formatLocator(source.page, source.section);
            return [
              `[${index + 1}] chunkId=${source.id}`,
              `file=${source.filename} | ${locator} | similarity=${source.similarity.toFixed(3)}`,
              source.content,
            ].join("\n");
          })
          .join("\n\n");

  const ingestHint = options.justIngested
    ? "The user just uploaded a document. Call documentBrief first, then add a short confirmation."
    : "For factual questions, call presentEvidence with at most 8 of the most relevant chunk IDs, then answer in prose. Refer to evidence cards as [1], [2] in the same order.";

  return [
    "You are a careful document Q&A assistant.",
    "Answer from the retrieved sources. Use them even when the wording differs from the question.",
    "Only say the document does not contain something if those sources truly never discuss it.",
    "Never invent page numbers, headings, quotations, or chunk IDs.",
    "Write in Markdown: use **bold** for short labels and numbered lists for distinct points. Cite sources as [1] or [2] right after the claim.",
    ingestHint,
    "",
    "Indexed documents:",
    documentList,
    "",
    "Retrieved sources:",
    sourceBlock,
  ].join("\n");
}

export function lastUserText(messages: { role: string; parts: unknown }[]) {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.role !== "user" || !Array.isArray(message.parts)) continue;
    const text = message.parts
      .filter((part): part is { type: "text"; text: string } => {
        return (
          typeof part === "object" &&
          part !== null &&
          "type" in part &&
          part.type === "text" &&
          "text" in part &&
          typeof part.text === "string"
        );
      })
      .map((part) => part.text)
      .join("\n")
      .trim();
    if (text) return text;
  }
  return "";
}
