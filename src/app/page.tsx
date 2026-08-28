import { StartChatButton } from "@/components/start-chat-button";

export default function HomePage() {
  const needsSetup =
    !process.env.DATABASE_URL || !process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-faint">
        Document Q&A
      </p>
      <h1 className="mt-4 max-w-xl font-serif text-4xl leading-tight tracking-tight md:text-5xl">
        A small reading room for one file and a conversation.
      </h1>
      <p className="mt-4 max-w-md text-sm leading-6 text-muted">
        Start a chat, upload a PDF, TXT, or Markdown file, then ask questions.
        Answers stream back with expandable evidence from the original pages
        or headings. Reload the page — the conversation is still here.
      </p>
      {needsSetup ? (
        <div className="mt-8 max-w-md rounded-2xl border border-line bg-card px-5 py-4 text-left text-sm leading-6 text-muted">
          <p className="font-medium text-ink">Local setup needed</p>
          <p className="mt-1">
            Copy <code className="rounded bg-paper-deep px-1">.env.example</code> to{" "}
            <code className="rounded bg-paper-deep px-1">.env.local</code>, add your
            Neon <code className="rounded bg-paper-deep px-1">DATABASE_URL</code> and a
            Google AI Studio key from{" "}
            <a
              className="underline"
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
            >
              aistudio.google.com
            </a>{" "}
            as{" "}
            <code className="rounded bg-paper-deep px-1">
              GOOGLE_GENERATIVE_AI_API_KEY
            </code>
            , then run <code className="rounded bg-paper-deep px-1">npm run db:setup</code> and{" "}
            <code className="rounded bg-paper-deep px-1">npm run db:push</code>. Restart{" "}
            <code className="rounded bg-paper-deep px-1">npm run dev</code> after saving the file.
          </p>
        </div>
      ) : (
        <div className="mt-8">
          <StartChatButton>Start a conversation</StartChatButton>
        </div>
      )}
    </div>
  );
}
