export default function ChatLoading() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="h-14 border-b border-line bg-paper-deep/50" />
      <div className="flex-1 space-y-4 px-6 py-8">
        <div className="ml-auto h-16 w-2/3 animate-pulse rounded-2xl bg-paper-deep" />
        <div className="h-24 w-4/5 animate-pulse rounded-2xl bg-paper-deep" />
        <div className="h-20 w-3/5 animate-pulse rounded-2xl bg-paper-deep" />
      </div>
    </div>
  );
}
