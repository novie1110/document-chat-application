import { google } from "@ai-sdk/google";
import { GOOGLE_CHAT_MODEL } from "@/lib/constants";

export function chatModel() {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not set.");
  }

  return google(GOOGLE_CHAT_MODEL);
}
