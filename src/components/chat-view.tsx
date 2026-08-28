"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { AlertCircle, FileText, LoaderCircle } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Composer } from "@/components/composer";
import {
  EmptyConversation,
  MessageParts,
  UserMessage,
} from "@/components/message-parts";
import type { ChatUIMessage, DocumentRecord } from "@/lib/types";
import { formatClientError } from "@/lib/public-error";
import { titleFromFilename, titleFromQuestion } from "@/lib/files";
import { useActiveChat } from "@/components/active-chat";

export function ChatView({
  chatId,
  initialMessages,
  initialDocuments,
}: {
  chatId: string | null;
  initialMessages: ChatUIMessage[];
  initialDocuments: DocumentRecord[];
}) {
  const { setLiveChat } = useActiveChat();
  const filePickerRef = useRef<HTMLInputElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pinToBottomRef = useRef(true);
  const chatIdRef = useRef(chatId);
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [documents, setDocuments] = useState(initialDocuments);
  const [ingesting, setIngesting] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);

  chatIdRef.current = chatIdRef.current ?? chatId;

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: () => ({ chatId: chatIdRef.current }),
      }),
    [],
  );

  const { messages, sendMessage, status, error, regenerate, stop } =
    useChat<ChatUIMessage>({
      id: chatId ?? "draft",
      messages: initialMessages,
      transport,
      onFinish: () => {
        const id = chatIdRef.current;
        if (id) revealChatUrl(id);
      },
    });

  function scrollToBottom() {
    const scroller = scrollerRef.current;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }

  useLayoutEffect(() => {
    pinToBottomRef.current = true;
    scrollToBottom();
  }, [chatId]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content) return;

    const observer = new ResizeObserver(() => {
      if (pinToBottomRef.current) scrollToBottom();
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [chatId]);

  useLayoutEffect(() => {
    if (pinToBottomRef.current) scrollToBottom();
  }, [messages, status, ingesting]);

  const busy =
    ingesting || status === "submitted" || status === "streaming";

  async function ensureChat() {
    if (chatIdRef.current) return chatIdRef.current;

    const response = await fetch("/api/chats", { method: "POST" });
    const data = (await response.json()) as {
      chat?: { id: string };
      error?: string;
    };
    if (!response.ok || !data.chat) {
      throw new Error(data.error || "Could not start a conversation.");
    }

    chatIdRef.current = data.chat.id;
    setLiveChat({ id: data.chat.id, title: "New conversation" });
    revealChatUrl(data.chat.id);
    return data.chat.id;
  }

  async function ask(text: string, justIngested = false) {
    pinToBottomRef.current = true;
    setInput("");
    const id = await ensureChat();
    const title = titleFromQuestion(text);
    if (title) setLiveChat({ id, title });
    await sendMessage(
      { text },
      { body: { chatId: id, justIngested } },
    );
  }

  async function handleSubmit() {
    const attached = file;
    const text = input.trim();
    if (!attached && !text) return;

    pinToBottomRef.current = true;
    setIngestError(null);

    if (attached) {
      setIngesting(true);
      try {
        const id = await ensureChat();
        setLiveChat({ id, title: titleFromFilename(attached.name) });
        const formData = new FormData();
        formData.append("chatId", id);
        formData.append("file", attached);
        const response = await fetch("/api/documents", {
          method: "POST",
          body: formData,
        });
        let data: { document?: DocumentRecord; error?: string } = {};
        try {
          data = (await response.json()) as {
            document?: DocumentRecord;
            error?: string;
          };
        } catch {
          throw new Error(
            "The server did not respond. Restart npm run dev and try again.",
          );
        }
        if (!response.ok || !data.document) {
          throw new Error(data.error || "Could not index that file.");
        }
        setDocuments((current) => [data.document!, ...current]);
        setFile(null);
        await ask(
          text ||
            `I've uploaded ${data.document.filename}. Confirm it is indexed and give a brief overview.`,
          true,
        );
      } catch (err) {
        const raw = err instanceof Error ? err.message : "Could not index that file.";
        setIngestError(
          raw === "Failed to fetch"
            ? "Could not reach the server. Start npm run dev and try again."
            : raw,
        );
      } finally {
        setIngesting(false);
      }
      return;
    }

    await ask(text);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 md:px-6">
        <div className="min-w-0">
          <p className="text-sm font-medium">Conversation</p>
          <p className="truncate text-xs text-muted">
            {documents.length === 0
              ? "No document indexed yet"
              : documents.map((document) => document.filename).join(", ")}
          </p>
        </div>
        {documents.length > 0 ? (
          <div className="hidden items-center gap-1.5 sm:flex">
            {documents.slice(0, 3).map((document) => (
              <span
                key={document.id}
                className="inline-flex max-w-40 items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs text-accent"
              >
                <FileText className="size-3.5" />
                <span className="truncate">{document.filename}</span>
              </span>
            ))}
          </div>
        ) : null}
      </header>

      <div
        ref={scrollerRef}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6"
        onScroll={(event) => {
          const scroller = event.currentTarget;
          pinToBottomRef.current =
            scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <
            96;
        }}
      >
        <div
          ref={contentRef}
          className="mx-auto flex min-h-full max-w-3xl flex-col gap-5"
        >
          {messages.length === 0 ? (
            <EmptyConversation
              onPickFile={() => filePickerRef.current?.click()}
            />
          ) : (
            messages.map((message) =>
              message.role === "user" ? (
                <UserMessage key={message.id} message={message} />
              ) : (
                <div key={message.id} className="max-w-[92%]">
                  <MessageParts
                    message={message}
                    onAsk={(question) => {
                      if (!busy) void ask(question);
                    }}
                  />
                </div>
              ),
            )
          )}

          {ingesting ? (
            <div className="flex items-center gap-2 text-sm text-muted">
              <LoaderCircle className="size-4 animate-spin" />
              Extracting text, chunking, and storing embeddings…
            </div>
          ) : null}

          {status === "submitted" ? (
            <div className="flex items-center gap-2 text-sm text-muted">
              <LoaderCircle className="size-4 animate-spin" />
              Searching the document…
            </div>
          ) : null}

          {ingestError ? (
            <ErrorBanner
              message={ingestError}
              actionLabel="Dismiss"
              onAction={() => setIngestError(null)}
            />
          ) : null}

          {error ? (
            <ErrorBanner
              message={formatClientError(
                error,
                "The assistant could not answer just now.",
              )}
              actionLabel="Retry"
              onAction={() => regenerate()}
            />
          ) : null}
        </div>
      </div>

      <input
        ref={filePickerRef}
        type="file"
        className="sr-only"
        accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null);
          event.target.value = "";
        }}
      />

      <Composer
        input={input}
        onInputChange={setInput}
        file={file}
        onFileChange={setFile}
        onSubmit={() => void handleSubmit()}
        onStop={() => {
          if (status === "submitted" || status === "streaming") stop();
        }}
        disabled={false}
        ingesting={ingesting}
        status={status}
      />
    </div>
  );
}

function revealChatUrl(id: string) {
  const path = `/c/${id}`;
  if (window.location.pathname === path) return;
  window.history.replaceState(window.history.state, "", path);
}

function ErrorBanner({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
      <p className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        {message}
      </p>
      <button type="button" onClick={onAction} className="font-medium underline">
        {actionLabel}
      </button>
    </div>
  );
}
