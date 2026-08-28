"use client";

import { ActiveChatProvider } from "@/components/active-chat";

export function ShellLayout({
  sidebar,
  children,
}: {
  sidebar: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <ActiveChatProvider>
      <div className="flex h-dvh flex-col overflow-hidden md:flex-row">
        {sidebar}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {children}
        </div>
      </div>
    </ActiveChatProvider>
  );
}
