export default function AdminPortalLoading() {
  return (
    <div className="flex flex-col flex-1 animate-pulse">
      <div className="bg-surface border-b border-outline-variant px-6 sm:px-8 py-5 flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <div className="h-7 w-56 rounded bg-surface-variant" />
          <div className="h-4 w-72 rounded bg-surface-variant" />
        </div>
        <div className="h-10 w-36 rounded-md bg-surface-variant" />
      </div>
      <div className="p-6 sm:p-8 flex flex-col gap-6 max-w-7xl w-full">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-32 rounded-lg bg-surface border border-outline-variant p-5 flex flex-col justify-between"
            >
              <div className="h-4 w-28 rounded bg-surface-variant" />
              <div className="h-8 w-24 rounded bg-surface-variant" />
            </div>
          ))}
        </div>
        <div className="h-72 rounded-lg bg-surface border border-outline-variant" />
      </div>
    </div>
  );
}
