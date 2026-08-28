"use client";

import { FileUp, LoaderCircle, Send, Square, X } from "lucide-react";
import { useRef } from "react";

export function Composer({
  input,
  onInputChange,
  file,
  onFileChange,
  onSubmit,
  onStop,
  disabled,
  ingesting,
  status,
}: {
  input: string;
  onInputChange: (value: string) => void;
  file: File | null;
  onFileChange: (file: File | null) => void;
  onSubmit: () => void;
  onStop: () => void;
  disabled: boolean;
  ingesting: boolean;
  status: "submitted" | "streaming" | "ready" | "error";
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = status === "submitted" || status === "streaming" || ingesting;

  return (
    <form
      className="border-t border-line bg-paper/90 p-3 backdrop-blur md:p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onSubmit();
      }}
    >
      <div className="mx-auto max-w-3xl rounded-[28px] border border-line bg-card p-2 shadow-[0_12px_40px_rgba(28,24,20,0.06)]">
        {file ? (
          <div className="mb-1 flex items-center justify-between gap-3 rounded-2xl bg-paper-deep px-3 py-2 text-sm">
            <span className="truncate">{file.name}</span>
            <button
              type="button"
              onClick={() => {
                onFileChange(null);
                if (fileRef.current) fileRef.current.value = "";
              }}
              className="text-muted hover:text-ink"
              aria-label="Remove file"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : null}

        <textarea
          value={input}
          rows={1}
          onChange={(event) => onInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (!busy) onSubmit();
            }
          }}
          placeholder={
            file
              ? "Add a note, or send to index this file"
              : "Ask about the document, or attach a file"
          }
          disabled={disabled && !busy}
          className="max-h-40 min-h-12 w-full resize-none bg-transparent px-3 py-3 text-[15px] leading-6 outline-none placeholder:text-faint disabled:opacity-60"
        />

        <div className="flex items-center justify-between gap-2 px-1 pb-1">
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"
              className="sr-only"
              onChange={(event) => {
                onFileChange(event.target.files?.[0] ?? null);
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-muted transition hover:bg-paper-deep hover:text-ink disabled:opacity-50"
            >
              <FileUp className="size-4" />
              Attach PDF, TXT or MD
            </button>
          </div>

          {ingesting ? (
            <div className="inline-flex items-center gap-2 rounded-full bg-ink/80 px-4 py-2 text-sm text-paper">
              <LoaderCircle className="size-4 animate-spin" />
              Indexing
            </div>
          ) : busy ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm text-paper"
            >
              {status === "submitted" ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Square className="size-3.5 fill-current" />
              )}
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={disabled || (!input.trim() && !file)}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm text-paper transition hover:bg-accent disabled:opacity-40"
            >
              <Send className="size-4" />
              Send
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
