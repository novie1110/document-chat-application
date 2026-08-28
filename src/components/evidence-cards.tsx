"use client";

import { useState } from "react";
import type { EvidenceItem } from "@/lib/types";

export function EvidenceCards({
  items,
  pending,
}: {
  items?: EvidenceItem[];
  pending?: boolean;
}) {
  if (pending && (!items || items.length === 0)) {
    return (
      <div className="mt-3 space-y-2">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-faint">
          Gathering evidence
        </p>
        <div className="h-16 animate-pulse rounded-2xl bg-paper-deep" />
        <div className="h-16 animate-pulse rounded-2xl bg-paper-deep" />
      </div>
    );
  }

  if (!items || items.length === 0) return null;

  return (
    <div className="mt-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-faint">
        Evidence
      </p>
      <div className="space-y-2">
        {items.map((item, index) => (
          <EvidenceCard key={item.chunkId} item={item} index={index + 1} />
        ))}
      </div>
    </div>
  );
}

function EvidenceCard({ item, index }: { item: EvidenceItem; index: number }) {
  const [open, setOpen] = useState(index === 1);

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-card">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-start gap-3 px-3.5 py-3 text-left"
      >
        <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
          {index}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{item.filename}</span>
          <span className="mt-0.5 block text-xs text-muted">{item.locator}</span>
        </span>
        <span className="text-xs text-faint">{open ? "Hide" : "Show"}</span>
      </button>
      {open ? (
        <div className="border-t border-line px-3.5 py-3">
          <p className="font-serif text-[15px] leading-6 text-ink/90">
            “{item.excerpt}”
          </p>
          <p className="mt-2 text-xs leading-5 text-muted">{item.why}</p>
        </div>
      ) : null}
    </article>
  );
}
