import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local", override: true });

const url = process.env.DATABASE_URL;

if (!url) {
  console.error("DATABASE_URL is missing from .env.local");
  process.exit(1);
}

const connection = url
  .replace(/&channel_binding=require/, "")
  .replace(/\?channel_binding=require&?/, "?");

const sql = postgres(connection, {
  ssl:
    process.env.NODE_ENV === "production"
      ? "require"
      : { rejectUnauthorized: false },
  max: 1,
  connect_timeout: 15,
  prepare: false,
});

await sql`CREATE EXTENSION IF NOT EXISTS vector`;
await sql.end({ timeout: 2 });
console.log("pgvector is enabled.");
