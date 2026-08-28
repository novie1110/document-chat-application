import { CHUNK_OVERLAP, CHUNK_SIZE } from "@/lib/constants";

export type ExtractedSection = {
  page: number | null;
  section: string | null;
  text: string;
};

export function chunkSections(sections: ExtractedSection[]) {
  const chunks: {
    content: string;
    page: number | null;
    section: string | null;
    chunkIndex: number;
  }[] = [];

  for (const section of sections) {
    const pieces = splitWithOverlap(section.text);
    for (const content of pieces) {
      chunks.push({
        content,
        page: section.page,
        section: section.section,
        chunkIndex: chunks.length,
      });
    }
  }

  return chunks;
}

function splitWithOverlap(
  text: string,
  size = CHUNK_SIZE,
  overlap = CHUNK_OVERLAP,
) {
  const cleaned = text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!cleaned) return [];
  if (cleaned.length <= size) return [cleaned];

  const parts: string[] = [];
  let cursor = 0;

  while (cursor < cleaned.length) {
    let end = Math.min(cursor + size, cleaned.length);

    if (end < cleaned.length) {
      const window = cleaned.slice(cursor, end);
      const breakAt = Math.max(
        window.lastIndexOf("\n\n"),
        window.lastIndexOf(". "),
        window.lastIndexOf("\n"),
      );
      if (breakAt > size * 0.45) {
        end = cursor + breakAt + (window[breakAt] === "." ? 2 : 1);
      }
    }

    const piece = cleaned.slice(cursor, end).trim();
    if (piece) parts.push(piece);

    if (end >= cleaned.length) break;
    cursor = Math.max(end - overlap, cursor + 1);
  }

  return parts;
}

export function formatLocator(page: number | null, section: string | null) {
  if (page && section) return `Page ${page} · ${section}`;
  if (page) return `Page ${page}`;
  return section || "Document";
}
