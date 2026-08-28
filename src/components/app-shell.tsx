import { Suspense } from "react";
import { listChats } from "@/lib/db/queries";
import { isDatabaseConfigured } from "@/lib/db";
import { Sidebar } from "@/components/sidebar";
import { ShellLayout } from "@/components/shell-layout";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ShellLayout
      sidebar={
        <Suspense fallback={<Sidebar chats={[]} loading />}>
          <ChatListSidebar />
        </Suspense>
      }
    >
      {children}
    </ShellLayout>
  );
}

async function ChatListSidebar() {
  let chats: Awaited<ReturnType<typeof listChats>> = [];

  if (isDatabaseConfigured()) {
    try {
      chats = await listChats();
    } catch (error) {
      console.error(
        "Could not list chats from Neon:",
        error instanceof Error ? error.message : error,
      );
    }
  }

  return (
    <Sidebar
      chats={chats.map((chat) => ({
        id: chat.id,
        title: chat.title,
        createdAt: chat.createdAt.toISOString(),
        updatedAt: chat.updatedAt.toISOString(),
      }))}
    />
  );
}
