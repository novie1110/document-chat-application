"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <h1 className="font-serif text-3xl">Something went wrong</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        The app hit an unexpected error. Try again, or check that Neon and the
        model API key are configured.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-full bg-ink px-5 py-2.5 text-sm text-paper"
      >
        Try again
      </button>
    </div>
  );
}
