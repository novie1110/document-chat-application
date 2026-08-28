"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FileText, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import {
  DRAFT_CHAT_ID,
  useActiveChat,
} from "@/components/active-chat";
import type { ChatRecord } from "@/lib/types";

export function Sidebar({
  chats,
  loading = false,
}: {
  chats: ChatRecord[];
  loading?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { activeChatId, liveChat, isDraft } = useActiveChat();
  const [pending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const items = useMemo(() => {
    const next = [...chats];

    if (liveChat) {
      const index = next.findIndex((chat) => chat.id === liveChat.id);
      if (index === -1) {
        next.unshift({
          id: liveChat.id,
          title: liveChat.title,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      } else if (next[index].title === "New conversation" && liveChat.title) {
        next[index] = { ...next[index], title: liveChat.title };
      }
    } else if (isDraft) {
      next.unshift({
        id: DRAFT_CHAT_ID,
        title: "New conversation",
        createdAt: "",
        updatedAt: "",
      });
    }

    return next;
  }, [chats, liveChat, isDraft]);

  function startChat() {
    if (pathname === "/new") return;
    startTransition(() => {
      router.push("/new");
    });
  }

  async function removeChat(chatId: string) {
    if (chatId === DRAFT_CHAT_ID) return;

    setDeletingId(chatId);
    setError(null);
    try {
      const response = await fetch(`/api/chats/${chatId}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error || "Could not delete this conversation.");
      }
      startTransition(() => {
        if (chatId === activeChatId) {
          router.push("/");
        }
        router.refresh();
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete this conversation.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const busy = pending || Boolean(deletingId);

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-line bg-paper-deep md:h-full md:w-72 md:overflow-hidden md:border-b-0 md:border-r">
      <div className="flex items-center justify-between gap-3 px-4 py-4">
        <Link href="/" className="min-w-0">
          <p className="font-serif text-lg leading-none tracking-tight">Document Chat</p>
          <p className="mt-1 truncate text-xs text-muted">Ask a file, cite the page</p>
        </Link>
        <button
          type="button"
          onClick={startChat}
          disabled={busy}
          className="inline-flex size-9 items-center justify-center rounded-full bg-ink text-paper transition hover:bg-accent disabled:opacity-60"
          aria-label="New conversation"
        >
          {pending ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <Plus className="size-4" />
          )}
        </button>
      </div>

      {error ? (
        <p className="px-4 pb-2 text-xs text-danger">{error}</p>
      ) : null}

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
        {loading ? (
          <div className="space-y-2 px-1 py-2">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="h-10 animate-pulse rounded-xl bg-card/90"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="px-3 py-6 text-sm text-muted">
            No saved conversations yet. Start one and upload a document.
          </p>
        ) : (
          items.map((chat) => {
            const active = chat.id === activeChatId;
            const deleting = deletingId === chat.id;
            const isPlaceholder = chat.id === DRAFT_CHAT_ID;
            return (
              <div
                key={chat.id}
                className={`group flex items-start gap-1 rounded-xl pr-1 ${
                  active
                    ? "bg-card text-ink shadow-[0_1px_0_rgba(28,24,20,0.04)]"
                    : "text-muted hover:bg-card/70 hover:text-ink"
                }`}
              >
                {isPlaceholder ? (
                  <span className="flex min-w-0 flex-1 items-start gap-2 px-3 py-2.5 text-sm">
                    <FileText className="mt-0.5 size-4 shrink-0" />
                    <span className="line-clamp-2 leading-5">{chat.title}</span>
                  </span>
                ) : (
                  <Link
                    href={`/c/${chat.id}`}
                    className="flex min-w-0 flex-1 items-start gap-2 px-3 py-2.5 text-sm"
                  >
                    <FileText className="mt-0.5 size-4 shrink-0" />
                    <span className="line-clamp-2 leading-5">{chat.title}</span>
                  </Link>
                )}
                {isPlaceholder ? null : (
                  <button
                    type="button"
                    onClick={() => void removeChat(chat.id)}
                    disabled={busy}
                    className="mt-1.5 mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted opacity-100 transition hover:bg-danger-soft hover:text-danger disabled:opacity-40 md:opacity-0 md:group-hover:opacity-100"
                    aria-label={`Delete ${chat.title}`}
                  >
                    {deleting ? (
                      <LoaderCircle className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5" />
                    )}
                  </button>
                )}
              </div>
            );
          })
        )}
      </nav>
    </aside>
  );
}
