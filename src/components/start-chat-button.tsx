"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function StartChatButton({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      onClick={() => {
        startTransition(() => {
          router.push("/new");
        });
      }}
      disabled={pending}
      className="rounded-full bg-ink px-5 py-2.5 text-sm text-paper transition hover:bg-accent disabled:opacity-60"
    >
      {pending ? (
        <span className="inline-flex items-center gap-2">
          <LoaderCircle className="size-4 animate-spin" />
          Starting…
        </span>
      ) : (
        children
      )}
    </button>
  );
}
