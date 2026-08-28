export const EMBEDDING_DIMENSIONS = 384;
export const GOOGLE_CHAT_MODEL =
  process.env.GOOGLE_CHAT_MODEL ?? "gemini-3.6-flash";

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_CHUNKS_PER_DOCUMENT = 80;
export const CHUNK_SIZE = 900;
export const CHUNK_OVERLAP = 160;
export const RETRIEVAL_LIMIT = 8;
export const MIN_SIMILARITY = 0.05;
export const FALLBACK_CHUNK_LIMIT = 24;

export const ALLOWED_EXTENSIONS = [".pdf", ".txt", ".md", ".markdown"] as const;

export const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
] as const;
