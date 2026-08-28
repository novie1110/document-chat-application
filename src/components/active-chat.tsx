"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";

export const DRAFT_CHAT_ID = "__draft__";

type LiveChat = { id: string; title: string };

type ActiveChatValue = {
  activeChatId: string | undefined;
  liveChat: LiveChat | null;
  isDraft: boolean;
  setLiveChat: (chat: LiveChat) => void;
};

const ActiveChatContext = createContext<ActiveChatValue | null>(null);

export function ActiveChatProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const [liveChat, setLiveChat] = useState<LiveChat | null>(null);

  useEffect(() => {
    const arrivedOnNew = pathname === "/new" && previousPath.current !== "/new";
    const leftChatFlow =
      pathname !== "/new" && !pathname.startsWith("/c/");

    if (arrivedOnNew || leftChatFlow) {
      setLiveChat(null);
    }

    previousPath.current = pathname;
  }, [pathname]);

  const pathChatId = pathname.startsWith("/c/")
    ? pathname.slice("/c/".length)
    : undefined;
  const isDraft = pathname === "/new" && !liveChat;
  const activeChatId =
    liveChat?.id ?? pathChatId ?? (isDraft ? DRAFT_CHAT_ID : undefined);

  const value = useMemo(
    () => ({
      activeChatId,
      liveChat,
      isDraft,
      setLiveChat,
    }),
    [activeChatId, liveChat, isDraft],
  );

  return (
    <ActiveChatContext.Provider value={value}>
      {children}
    </ActiveChatContext.Provider>
  );
}

export function useActiveChat() {
  const value = useContext(ActiveChatContext);
  if (!value) {
    throw new Error("useActiveChat must be used within ActiveChatProvider.");
  }
  return value;
}
