export default function StorefrontLoading() {
  return (
    <div className="min-h-screen bg-background animate-pulse">
      <div className="h-20 bg-surface border-b border-outline-variant" />
      <div className="bg-primary/90 py-24 px-6">
        <div className="max-w-7xl mx-auto flex flex-col gap-4">
          <div className="h-7 w-56 rounded-full bg-surface/20" />
          <div className="h-12 w-full max-w-2xl rounded-md bg-surface/25" />
          <div className="h-6 w-full max-w-xl rounded-md bg-surface/20" />
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-72 rounded-lg bg-surface border border-outline-variant p-4 flex flex-col gap-3"
          >
            <div className="flex-1 rounded-md bg-surface-variant" />
            <div className="h-5 w-3/4 rounded bg-surface-variant" />
            <div className="h-4 w-1/2 rounded bg-surface-variant" />
          </div>
        ))}
      </div>
    </div>
  );
}
