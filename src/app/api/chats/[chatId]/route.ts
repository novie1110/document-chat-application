import { NextResponse } from "next/server";
import {
  deleteChat,
  getChat,
  listDocuments,
  listMessages,
} from "@/lib/db/queries";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ chatId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { chatId } = await context.params;
    const chat = await getChat(chatId);
    if (!chat) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const [messages, documents] = await Promise.all([
      listMessages(chatId),
      listDocuments(chatId),
    ]);

    return NextResponse.json({ chat, messages, documents });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Could not load this conversation." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { chatId } = await context.params;
    await deleteChat(chatId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Could not delete this conversation." },
      { status: 500 },
    );
  }
}
