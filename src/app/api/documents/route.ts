import { NextResponse } from "next/server";
import { getChat, toDocumentRecord, touchChat } from "@/lib/db/queries";
import { titleFromFilename, validateUpload } from "@/lib/files";
import { publicErrorMessage } from "@/lib/public-error";
import { ingestDocument } from "@/lib/rag/ingest";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const chatId = String(formData.get("chatId") ?? "");
    const file = formData.get("file");

    if (!chatId) {
      return NextResponse.json({ error: "Missing chat id." }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please choose a file." }, { status: 400 });
    }

    const chat = await getChat(chatId);
    if (!chat) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const validationError = validateUpload(file);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const document = await ingestDocument(chatId, file);

    if (chat.title === "New conversation") {
      await touchChat(chatId, titleFromFilename(file.name));
    } else {
      await touchChat(chatId);
    }

    return NextResponse.json({ document: toDocumentRecord(document) });
  } catch (error) {
    console.error(error);
    const message = publicErrorMessage(
      error,
      "Could not index that file. Try a smaller text-based PDF, TXT, or Markdown file.",
    );
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
