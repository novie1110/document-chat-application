"use client";

import { FileText } from "lucide-react";
import type { DocumentBrief } from "@/lib/types";

export function DocumentBriefCard({
  brief,
  pending,
  onAsk,
}: {
  brief?: DocumentBrief;
  pending?: boolean;
  onAsk: (question: string) => void;
}) {
  if (pending && !brief) {
    return (
      <div className="mt-3 h-40 animate-pulse rounded-2xl bg-paper-deep" />
    );
  }

  if (!brief) return null;

  return (
    <section className="mt-3 overflow-hidden rounded-2xl border border-line bg-card">
      <div className="flex items-start gap-3 border-b border-line px-4 py-3">
        <span className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <FileText className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{brief.filename}</p>
          <p className="text-xs text-muted">
            {brief.pageCount ? `${brief.pageCount} pages · ` : ""}
            {brief.chunkCount} searchable passages
          </p>
        </div>
      </div>
      <div className="space-y-3 px-4 py-3">
        <p className="text-sm leading-6 text-ink/90">{brief.summary}</p>
        <div className="flex flex-wrap gap-1.5">
          {brief.keyTopics.map((topic) => (
            <span
              key={topic}
              className="rounded-full bg-paper-deep px-2.5 py-1 text-xs text-muted"
            >
              {topic}
            </span>
          ))}
        </div>
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-faint">
            Try asking
          </p>
          <div className="flex flex-col gap-2">
            {brief.suggestedQuestions.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => onAsk(question)}
                className="rounded-xl border border-line bg-paper px-3 py-2 text-left text-sm leading-5 text-ink transition hover:border-accent hover:bg-accent-soft"
              >
                {question}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
