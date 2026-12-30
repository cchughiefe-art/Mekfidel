export default function Loading() {
  return (
    <div className="container-custom py-16" aria-busy="true" aria-label="Loading">
      <div className="space-y-6">
        <div className="skeleton h-9 w-64 rounded-xl" />
        <div className="skeleton h-4 w-full max-w-xl rounded-lg" />
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="skeleton aspect-square" />
              <div className="skeleton h-4 w-3/4 rounded-lg" />
              <div className="skeleton h-4 w-1/3 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
