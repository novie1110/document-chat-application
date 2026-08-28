# Document Chat

A small Next.js App Router app for asking questions about an uploaded PDF, TXT, or Markdown file. Answers stream from the Vercel AI SDK, stay grounded in retrieved passages stored in Neon Postgres + pgvector, and show expandable evidence cards (filename, page or section, excerpt).

Live URL: _add after Vercel deploy_  
Repository: _this repo_

## Requirements

### TypeScript and Next.js App Router

**Met.**

**TypeScript**
- `typescript` is listed in `package.json`
- `tsconfig.json` uses `"strict": true`
- App code is `.ts` / `.tsx` (pages, API routes, components)

**Next.js App Router**
- Next.js **16.3.3**
- Routes live under `src/app/` (App Router):
  - `src/app/layout.tsx` — root layout
  - `src/app/page.tsx` — home
  - `src/app/c/[chatId]/page.tsx` — conversation
  - `src/app/api/chat/route.ts` — chat API
- There is no `pages/` directory (that would be the old Pages Router)

### Vercel AI SDK

**Met.** The SDK is a library (`ai`, `@ai-sdk/react`), not a Vercel API key. Chat uses Gemini from Google AI Studio.

**Packages** (`package.json`)
- `ai` ^7.0.83
- `@ai-sdk/react` ^4.0.86
- `@ai-sdk/google` for Gemini

**How it is used**
- Browser: `useChat` + `DefaultChatTransport` in `src/components/chat-view.tsx` → `POST /api/chat`
- Server: `streamText`, `convertToModelMessages`, `toUIMessageStreamResponse` in `src/app/api/chat/route.ts`
- Tools: `tool()` from `ai` in `src/lib/ai/tools.ts` (`presentEvidence`, `documentBrief`)
- Model: `chatModel()` in `src/lib/ai/model.ts` uses Gemini (`GOOGLE_GENERATIVE_AI_API_KEY`)

### Deploy on Vercel Hobby

**Met** (you already deployed; paste the production URL at the top of this README).

The project is set up for the free Hobby plan, not Pro:

- Framework: Next.js, Node 22 (`engines` in `package.json`)
- Chat and ingest routes set `maxDuration = 60` (Hobby serverless limit)
- Uploads capped at 4MB (`MAX_FILE_BYTES`) because Hobby request bodies are about 4.5MB
- `vercel.json` pins `regions: ["iad1"]`; the chat route also sets `preferredRegion = "iad1"` (US East)
- Env vars on Vercel: `DATABASE_URL` and `GOOGLE_GENERATIVE_AI_API_KEY`
- No paid Vercel features (no Edge Config, no cron, no Pro-only timeouts)

Gemini works on this US deploy even when it is blocked on a local machine.

### Neon Postgres (free plan) and pgvector

**Met.** The app uses a Neon project over `DATABASE_URL` (pooled connection string). pgvector is enabled on Neon’s free plan.

**Enable pgvector**
- `scripts/setup-db.mjs` runs `CREATE EXTENSION IF NOT EXISTS vector`
- Tables are pushed with Drizzle (`npm run db:push`, `drizzle.config.ts`, dialect `postgresql`)

**What is stored** (`src/lib/db/schema.ts`)

| Table | Role |
| --- | --- |
| `chats` | Conversation id, title, timestamps |
| `documents` | Filename, mime, page/chunk counts, status |
| `chunks` | Passage text, page or heading, `vector(384)` embedding |
| `messages` | Full `UIMessage` JSON (survives reload) |

**pgvector usage**
- `chunks.embedding` is `vector(384)`
- HNSW index with `vector_cosine_ops` (`chunks_embedding_idx`)
- Retrieval: cosine kNN in `searchChunks` (`src/lib/db/queries.ts`), scoped by `chat_id`
- Embeddings are computed in-process (hashed n-grams) and **stored** in pgvector; original file bytes are not kept

No Neon paid features (no extra compute tiers required for this take-home).

### Upload PDF, TXT, or Markdown from inside the conversation

**Met.** There is no separate settings/upload screen. Attach happens in the same composer as the question.

**UI**
- `src/components/composer.tsx`: “Attach PDF, TXT or MD” (`accept=".pdf,.txt,.md,.markdown"`)
- `src/components/chat-view.tsx`: on send, if a file is attached, `POST /api/documents` with `FormData` (`chatId` + `file`), then the chat turn runs with `justIngested: true`

**Server**
- `src/app/api/documents/route.ts` validates and indexes the file for that conversation
- `src/lib/files.ts`: PDF / TXT / Markdown only; empty files and files over 4MB are rejected
- `src/lib/rag/extract.ts`: PDFs via `unpdf` (page-level text); TXT/MD as UTF-8 (Markdown keeps `##` headings as locators)

### Persist chats, documents, chunks, embeddings, and messages in Neon

**Met.** Reload `/c/[chatId]` restores the conversation from Postgres, not from browser memory.

**Write path**
- New chat: `POST /api/chats` → `chats` row
- Upload: `ingestDocument` inserts `documents` + `chunks` (text + `vector(384)` embedding)
- Chat: user message `upsertMessage`; after streaming, `replaceChatMessages` stores the full `UIMessage` list (text + tool parts) in `messages.parts` JSON

**Read path**
- `src/app/c/[chatId]/page.tsx` loads `getChat`, `listMessages`, `listDocuments` and passes them into `ChatView` as `initialMessages` / `initialDocuments`
- Sidebar lists conversations from `listChats`

Original file bytes are not stored (keeps Neon free storage small). Extracted passages and embeddings are stored, which is enough to answer after a reload.

### Ask questions with streamed, grounded answers

**Met.** Questions are typed in the same conversation. Answers stream from the model and are instructed to use retrieved document text only.

**Ask**
- Composer in `src/components/chat-view.tsx` → `useChat` / `sendMessage` → `POST /api/chat`

**Grounding**
- The last user question is embedded and searched with pgvector (`searchChunks`)
- If similarity search returns nothing, the route falls back to stored chunks (`listChatChunks`) so a small file is still in context
- `buildSystemPrompt` (`src/lib/ai/prompt.ts`) injects those passages and tells the model to answer from them, not invent facts

**Streaming**
- Server: `streamText` + `toUIMessageStreamResponse` in `src/app/api/chat/route.ts`
- Client: `useChat` renders tokens as they arrive (`status` `submitted` / `streaming`)

### Citations (filename, page or section, excerpt)

**Met.** Factual answers are supposed to call `presentEvidence` with retrieved `chunkId`s. The UI then shows expandable cards.

Each card (`src/components/evidence-cards.tsx`) includes:
- **filename**
- **locator**: PDF page (`Page N`) or Markdown heading (`src/lib/rag/chunk.ts` `formatLocator`)
- **excerpt** from the stored chunk (not model-invented text)
- a short **why** from the tool args

`getChunksByIds` only returns rows that exist in this chat, so the model cannot invent a page number that was never stored. Inline `[1]` / `[2]` in the prose map to those cards (`src/components/message-parts.tsx`).

### Structured UI via AI tool calling

**Met.** Two tools are defined with `tool()` from the AI SDK (`src/lib/ai/tools.ts`) and rendered as chat parts:

1. **`presentEvidence`** → expandable evidence cards (primary citation UI)
2. **`documentBrief`** → overview card after upload: summary, topic chips, clickable suggested questions (`src/components/document-brief.tsx`)

Tool output is part of the persisted `UIMessage` list, so cards survive a reload.

### Loading, empty, and error states

**Met.**

**Empty**
- New chat: `EmptyConversation` (“Drop a document into the conversation”)
- Sidebar with no chats: “No saved conversations yet”
- Missing chat id: `src/app/not-found.tsx`

**Loading**
- Route: `src/app/c/[chatId]/loading.tsx` pulse skeleton
- Indexing: “Extracting text…” / composer “Indexing”
- Retrieval: “Searching the document…”
- Tools: pulse placeholders while `presentEvidence` / `documentBrief` are pending

**Error**
- Chat/ingest banners with Retry or Dismiss (`ErrorBanner` in `src/components/chat-view.tsx`)
- App-level `src/app/error.tsx` with Try again
- Upload validation (type, empty, over 4MB) returned as JSON errors from `/api/documents`

## Setup

### 1. Accounts (all free-tier capable)

- [Neon](https://neon.tech) — create a project and copy the connection string. pgvector is available on the free plan.
- [Google AI Studio](https://aistudio.google.com/apikey) — Gemini chat model through the Vercel AI SDK.
- [Vercel](https://vercel.com) — Hobby plan is enough.

### 2. Local env

```bash
npm install
cp .env.example .env.local
```

Set:

```
DATABASE_URL=postgresql://...   # Neon pooled URL
GOOGLE_GENERATIVE_AI_API_KEY=   # from https://aistudio.google.com/apikey
```

Embeddings are computed in-process (no embedding API).

Node.js 22+ is required (AI SDK 7).

### 3. Database

In order:

```bash
npm run db:setup    # CREATE EXTENSION vector
npm run db:push     # create tables + HNSW index
```

If `db:setup` cannot reach Neon from your machine, run this in the Neon SQL editor first:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

Then `npm run db:push`.

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), start a conversation, and upload `fixtures/sample.md`. Ask: **What tyre pressure should a 65 kg rider use?** You should get a cited answer pointing at the Tyre pressure section.

### 5. Deploy on Vercel Hobby

1. Push this repo to GitHub.
2. Import the project in Vercel (Framework: Next.js, Node 22). Function region `iad1` (US East) is set on the chat route.
3. Add `DATABASE_URL` and `GOOGLE_GENERATIVE_AI_API_KEY`. After saving Vercel env vars, Redeploy.
4. Deploy. Serverless routes use `maxDuration = 60` for ingest + chat.

Hobby request bodies cap at about 4.5MB, so uploads are limited to 4MB.

## Architecture

```
Browser (useChat)
  ├─ POST /api/documents   file → extract → chunk → embed → Neon
  └─ POST /api/chat        question → embed → pgvector kNN → streamText + tools
```

Upload is a first-class step inside the composer, not a settings screen. The file is indexed on the server, then a chat turn asks for a document brief. Later questions retrieve the top matching chunks and the model must cite them by chunk ID.

```
User message (+ optional file)
        │
        ▼
 /api/documents  (if file)
   unpdf or UTF-8 extract
   overlapping chunks (~900 chars)
   hashed n-gram embeddings (384-d)
   INSERT documents + chunks
        │
        ▼
 /api/chat
   persist user message
   embed question, cosine search in this chat only
   streamText(gemini via Google AI Studio)
     tool: documentBrief   → overview card + suggested questions
     tool: presentEvidence → expandable source cards
   persist full UIMessage list
```

### Database schema

| Table | Purpose |
| --- | --- |
| `chats` | Conversation id, title, timestamps |
| `documents` | Filename, mime type, page count, chunk count, status |
| `chunks` | Extracted passage, page **or** markdown heading, `vector(384)` embedding |
| `messages` | AI SDK `UIMessage` parts as JSON (text + tool cards), keyed by client message id |

`chunks.embedding` has an HNSW index with `vector_cosine_ops`. Retrieval is scoped with `chat_id` so two conversations never mix sources.

pgvector stores embeddings; the original file bytes are **not** kept, which keeps Neon’s free storage small and avoids putting PDFs in the chat transcript.

## Key trade-offs

- **Server-side ingest vs multimodal attachments.** The AI SDK cookbook sends files as data URLs on the message. That would not create durable chunks in Neon, blows the Vercel body limit, and gives weak page-level citations. Ingest is a dedicated route; the chat only sees text + structured tool output.
- **Citations from retrieved IDs, not model memory.** `presentEvidence` only hydrates cards for chunk IDs that exist in this chat. The model cannot invent a page number that was never stored.
- **Vercel AI SDK + Gemini; hashed n-gram embeddings.** Chat uses `streamText` + Google AI Studio (`gemini-3.6-flash` by default). The brief requires the AI SDK, not a specific vendor. Embeddings stay in-process. If vector search misses, the chat falls back to the file’s stored chunks.
- **Simple overlapping chunks, not a token-aware splitter.** Good enough in five hours. Markdown keeps `##` headings as the locator; PDFs keep page numbers from `unpdf`.
- **80-chunk cap per file.** Protects the 60s Hobby timeout. Long reports are truncated rather than half-indexed with a silent failure.
- **No auth.** Required by the brief. Anyone with the URL can open a chat id (unguessable UUIDs, not secret).

## Time spent

About **4.5 hours**: schema and RAG path first, then streaming tools/UI, then empty/error states and this README. Not done: OCR for scanned PDFs, hybrid keyword search, and automated tests.

## AI tools used

- **Cursor** (Grok 4.6) for scaffolding, RAG wiring, and UI.
- Vercel AI SDK docs / cookbook for `useChat` + `toUIMessageStreamResponse`.
- No Copilot or Claude in this pass.

### Example of correcting AI-generated output

The first generated approach followed the AI SDK “chat with PDF” cookbook: attach the PDF as a file part on `sendMessage` and let the model read it. I rejected that.

It failed the brief on three counts: (1) conversation reload would not restore retrieved chunks in Neon, (2) citations would not be bound to stored page/section metadata, and (3) a PDF data URL is the wrong persistence model for Hobby. The implemented path extracts and embeds on the server, then the model may only cite `chunkId`s returned by pgvector.

## Unfinished / known limits

- Scanned image-only PDFs have no text layer (`unpdf` cannot OCR).
- Files over 4MB are rejected.
- Retrieval is dense vectors only; short keyword queries can miss if the embedding is weak.
- Conversation titles are taken from the filename or first question, not an LLM title call.

## Scripts

```bash
npm run dev
npm run build
npm run db:setup
npm run db:push
npm run db:studio
```
