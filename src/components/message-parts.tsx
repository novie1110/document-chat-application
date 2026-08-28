"use client";

import { FileText } from "lucide-react";
import { DocumentBriefCard } from "@/components/document-brief";
import { EvidenceCards } from "@/components/evidence-cards";
import type { ChatUIMessage, DocumentBrief, EvidenceItem } from "@/lib/types";

export function MessageParts({
  message,
  onAsk,
}: {
  message: ChatUIMessage;
  onAsk: (question: string) => void;
}) {
  return (
    <div className="space-y-1">
      {message.parts.map((part, index) => {
        if (part.type === "text") {
          return <RichText key={index} text={part.text} />;
        }

        if (part.type === "tool-presentEvidence") {
          const pending =
            part.state === "input-streaming" || part.state === "input-available";
          const items =
            part.state === "output-available"
              ? (part.output.items as EvidenceItem[])
              : undefined;
          return (
            <EvidenceCards key={index} items={items} pending={pending} />
          );
        }

        if (part.type === "tool-documentBrief") {
          const pending =
            part.state === "input-streaming" || part.state === "input-available";
          const brief =
            part.state === "output-available"
              ? (part.output as DocumentBrief)
              : undefined;
          return (
            <DocumentBriefCard
              key={index}
              brief={brief}
              pending={pending}
              onAsk={onAsk}
            />
          );
        }

        return null;
      })}
    </div>
  );
}

function RichText({ text }: { text: string }) {
  if (!text.trim()) return null;

  const blocks = splitMarkdownBlocks(closeDanglingBold(text));

  return (
    <div className="space-y-3 text-[15px] leading-7">
      {blocks.map((block, index) => {
        if (block.type === "ol") {
          return (
            <ol key={index} className="list-decimal space-y-2 pl-5 marker:text-muted">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{renderInline(item)}</li>
              ))}
            </ol>
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={index} className="list-disc space-y-2 pl-5 marker:text-muted">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === "p") {
          return (
            <p key={index} className="whitespace-pre-wrap">
              {renderInline(block.text)}
            </p>
          );
        }

        return null;
      })}
    </div>
  );
}

function closeDanglingBold(text: string) {
  const marks = text.match(/\*\*/g)?.length ?? 0;
  if (marks % 2 === 0) return text;
  const last = text.lastIndexOf("**");
  return `${text.slice(0, last)}**${text.slice(last + 2)}**`;
}

type MarkdownBlock =
  | { type: "p"; text: string }
  | { type: "ol"; items: string[] }
  | { type: "ul"; items: string[] };

function splitMarkdownBlocks(text: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let paragraph: string[] = [];
  let list: Extract<MarkdownBlock, { type: "ol" | "ul" }> | null = null;

  function flushParagraph() {
    if (paragraph.length === 0) return;
    blocks.push({ type: "p", text: paragraph.join("\n") });
    paragraph = [];
  }

  function flushList() {
    if (!list) return;
    blocks.push(list);
    list = null;
  }

  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const numbered = line.match(/^\s*\d+\.\s+(.*)$/);
    const bullet = line.match(/^\s*(?:[-•]|\*)\s+(.*)$/);

    if (numbered) {
      flushParagraph();
      if (list?.type !== "ol") {
        flushList();
        list = { type: "ol", items: [] };
      }
      list.items.push(numbered[1]);
      continue;
    }

    if (bullet) {
      flushParagraph();
      if (list?.type !== "ul") {
        flushList();
        list = { type: "ul", items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }

    if (line.trim() === "") {
      flushParagraph();
      flushList();
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
}

function renderInline(text: string): React.ReactNode {
  const chunks = text.split(/(\*\*[\s\S]*?\*\*)/g);

  return chunks.map((chunk, index) => {
    if (chunk.startsWith("**") && chunk.endsWith("**") && chunk.length >= 4) {
      return (
        <strong key={index} className="font-semibold text-ink">
          {renderMarks(chunk.slice(2, -2), `${index}-b`)}
        </strong>
      );
    }

    return <span key={index}>{renderMarks(chunk, `${index}-t`)}</span>;
  });
}

function renderMarks(text: string, keyPrefix: string): React.ReactNode {
  const parts = text.split(/(\[\d+\]|`[^`]+`|\*[^*]+\*)/g);

  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;

    if (/^\[\d+\]$/.test(part)) {
      return (
        <sup
          key={key}
          className="mx-0.5 inline-flex translate-y-[-1px] items-center rounded-full bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent"
        >
          {part.replace(/[[\]]/g, "")}
        </sup>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={key}
          className="rounded bg-paper-deep px-1 py-0.5 font-mono text-[13px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length >= 3) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <span key={key}>{part}</span>;
  });
}

export function UserMessage({ message }: { message: ChatUIMessage }) {
  const text = message.parts
    .filter((part) => part.type === "text")
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("\n");

  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-[22px] rounded-br-md bg-ink px-4 py-3 text-[15px] leading-6 text-paper">
        {text}
      </div>
    </div>
  );
}

export function EmptyConversation({
  onPickFile,
}: {
  onPickFile: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <FileText className="size-6" />
      </span>
      <h1 className="mt-5 font-serif text-3xl tracking-tight">
        Drop a document into the conversation
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        Upload a PDF, TXT, or Markdown file, then ask questions. Answers stay
        grounded in the file, with page or section citations you can expand.
      </p>
      <button
        type="button"
        onClick={onPickFile}
        className="mt-6 rounded-full bg-ink px-5 py-2.5 text-sm text-paper hover:bg-accent"
      >
        Choose a file
      </button>
    </div>
  );
}
