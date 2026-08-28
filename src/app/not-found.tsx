import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <h1 className="font-serif text-3xl">That conversation was not found</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        It may have been deleted, or the link is incomplete.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-full bg-ink px-5 py-2.5 text-sm text-paper"
      >
        Back to Document Chat
      </Link>
    </div>
  );
}
