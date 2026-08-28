import type { UIMessage } from "ai";

export type DocumentRecord = {
  id: string;
  chatId: string;
  filename: string;
  mimeType: string;
  pageCount: number | null;
  chunkCount: number;
  status: "ready" | "error";
  createdAt: string;
};

export type ChatRecord = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

export type EvidenceItem = {
  chunkId: string;
  filename: string;
  locator: string;
  excerpt: string;
  score: number | null;
  why: string;
};

export type DocumentBrief = {
  filename: string;
  kind: string;
  pageCount: number | null;
  chunkCount: number;
  summary: string;
  keyTopics: string[];
  suggestedQuestions: string[];
};

export type ChatTools = {
  presentEvidence: {
    input: { citations: { chunkId: string; why: string }[] };
    output: { items: EvidenceItem[] };
  };
  documentBrief: {
    input: {
      summary: string;
      keyTopics: string[];
      suggestedQuestions: string[];
    };
    output: DocumentBrief;
  };
};

export type ChatUIMessage = UIMessage<never, never, ChatTools>;

export type RetrievedChunk = {
  id: string;
  content: string;
  page: number | null;
  section: string | null;
  filename: string;
  similarity: number;
};
