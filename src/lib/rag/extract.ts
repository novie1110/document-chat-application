import { extractText } from "unpdf";
import type { ExtractedSection } from "@/lib/rag/chunk";

export async function extractFile(file: File): Promise<{
  mimeType: string;
  pageCount: number | null;
  sections: ExtractedSection[];
}> {
  const filename = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());
  const declaredType = file.type || "";

  if (declaredType === "application/pdf" || filename.endsWith(".pdf")) {
    const { text, totalPages } = await extractText(new Uint8Array(buffer), {
      mergePages: false,
    });
    const pages = Array.isArray(text) ? text : [text];
    return {
      mimeType: "application/pdf",
      pageCount: totalPages,
      sections: pages
        .map((pageText, index) => ({
          page: index + 1,
          section: null,
          text: pageText.trim(),
        }))
        .filter((section) => section.text.length > 0),
    };
  }

  const content = buffer.toString("utf8");

  if (
    filename.endsWith(".md") ||
    filename.endsWith(".markdown") ||
    declaredType.includes("markdown")
  ) {
    return {
      mimeType: "text/markdown",
      pageCount: null,
      sections: splitMarkdownSections(content),
    };
  }

  return {
    mimeType: "text/plain",
    pageCount: null,
    sections: [{ page: null, section: "Document", text: content }],
  };
}

function splitMarkdownSections(markdown: string): ExtractedSection[] {
  const lines = markdown.split(/\r?\n/);
  const sections: ExtractedSection[] = [];
  let heading = "Introduction";
  let buffer: string[] = [];

  const flush = () => {
    const text = buffer.join("\n").trim();
    if (text) {
      sections.push({ page: null, section: heading, text });
    }
    buffer = [];
  };

  for (const line of lines) {
    const match = /^(#{1,3})\s+(.+)$/.exec(line);
    if (match) {
      flush();
      heading = match[2].trim();
    } else {
      buffer.push(line);
    }
  }

  flush();

  return sections.length > 0
    ? sections
    : [{ page: null, section: "Document", text: markdown }];
}
