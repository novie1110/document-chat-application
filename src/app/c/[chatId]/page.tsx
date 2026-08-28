import { notFound } from "next/navigation";
import { ChatView } from "@/components/chat-view";
import { getChat, listDocuments, listMessages } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export default async function ChatPage({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  const { chatId } = await params;
  const [chat, messages, documents] = await Promise.all([
    getChat(chatId),
    listMessages(chatId),
    listDocuments(chatId),
  ]);

  if (!chat) notFound();

  return (
    <ChatView
      key={chatId}
      chatId={chatId}
      initialMessages={messages}
      initialDocuments={documents}
    />
  );
}
