import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

type Sql = ReturnType<typeof postgres>;
type Database = ReturnType<typeof drizzle<typeof schema>>;

let client: Sql | null = null;
let cached: Database | null = null;

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set.");
  }

  return url
    .replace(/&channel_binding=require/, "")
    .replace(/\?channel_binding=require&?/, "?");
}

function sslOption() {
  if (process.env.NODE_ENV === "production") {
    return "require" as const;
  }

  return { rejectUnauthorized: false };
}

function resetDb() {
  const previous = client;
  client = null;
  cached = null;
  void previous?.end({ timeout: 1 }).catch(() => undefined);
}

export function getDb() {
  if (cached) return cached;

  const isProd = process.env.NODE_ENV === "production";

  client = postgres(databaseUrl(), {
    ssl: sslOption(),
    max: isProd ? 1 : 4,
    idle_timeout: 20,
    max_lifetime: 60 * 5,
    connect_timeout: isProd ? 8 : 5,
    prepare: false,
  });

  cached = drizzle(client, { schema });
  return cached;
}

function errorText(error: unknown, depth = 0): string {
  if (depth > 4 || error == null) return "";
  if (typeof error === "string") return error.toLowerCase();
  if (!(error instanceof Error)) return String(error).toLowerCase();

  const parts = [error.message, error.name];
  if ("code" in error) parts.push(String(error.code));
  if (error.cause) parts.push(errorText(error.cause, depth + 1));
  if ("errors" in error && Array.isArray(error.errors)) {
    for (const nested of error.errors) {
      parts.push(errorText(nested, depth + 1));
    }
  }

  return parts.join(" ").toLowerCase();
}

function isTransientDbError(error: unknown) {
  const text = errorText(error);
  return (
    text.includes("fetch failed") ||
    text.includes("connecting to database") ||
    text.includes("connect_timeout") ||
    text.includes("etimedout") ||
    text.includes("econnreset") ||
    text.includes("connection terminated") ||
    text.includes("connection closed") ||
    text.includes("connection_destroyed") ||
    text.includes("connect timeout")
  );
}

export async function withDbRetry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  const attempts = process.env.NODE_ENV === "production" ? 3 : 2;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientDbError(error) || attempt === attempts - 1) throw error;
      resetDb();
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }

  throw lastError;
}
