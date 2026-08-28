import { NextResponse } from "next/server";
import { createChat, listChats } from "@/lib/db/queries";
import { publicErrorMessage } from "@/lib/public-error";

export const runtime = "nodejs";

export async function GET() {
  try {
    const chats = await listChats();
    return NextResponse.json({ chats });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: publicErrorMessage(error, "Could not load conversations.") },
      { status: 500 },
    );
  }
}

export async function POST() {
  try {
    const chat = await createChat();
    return NextResponse.json({ chat });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: publicErrorMessage(error, "Could not create a conversation.") },
      { status: 500 },
    );
  }
}
