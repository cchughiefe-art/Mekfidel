export default function Loading() {
  return (
    <div className="container-custom py-16" aria-busy="true" aria-label="Loading">
      <div className="animate-pulse space-y-6">
        <div className="h-8 w-64 rounded-lg bg-gray-200" />
        <div className="h-4 w-full max-w-xl rounded bg-gray-100" />
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-square rounded-2xl bg-gray-100" />
              <div className="h-4 w-3/4 rounded bg-gray-200" />
              <div className="h-4 w-1/3 rounded bg-gray-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
