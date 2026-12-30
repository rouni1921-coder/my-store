// هيكل الصفحة أثناء التحميل الأول
export default function Skeleton({ rows = 3 }) {
  return (
    <div className="space-y-3" role="status" aria-label="جارٍ التحميل">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card animate-pulse space-y-3">
          <div className="h-4 w-1/2 rounded-full bg-violet-100" />
          <div className="h-4 w-3/4 rounded-full bg-violet-100" />
        </div>
      ))}
    </div>
  );
}
