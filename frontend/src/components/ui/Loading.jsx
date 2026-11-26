/*
 * Haven Phase 7 — Loading states
 * Spinner: animated circle with teal head.
 * Skeleton: animated shimmer bar.
 * SkeletonList: stacked skeleton rows for list/table loading.
 * SkeletonCard: card-shaped skeleton for dashboard KPI loading.
 * Dark mode support.
 */

export function Spinner({ className = "size-5", label = "Loading" }) {
  return (
    <span role="status" aria-label={label} className="inline-flex">
      <span
        aria-hidden="true"
        className={`${className} animate-spin rounded-full border-2 border-slate-200 dark:border-navy-700 border-t-brand-600 dark:border-t-brand-400`}
      />
    </span>
  );
}

export function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-100 dark:bg-navy-800 ${className}`}
    />
  );
}

export function SkeletonList({ rows = 3, rowHeight = "h-[72px]" }) {
  return (
    <div
      className="space-y-3 animate-haven-fade"
      aria-busy="true"
      aria-label="Loading content"
    >
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={`w-full ${rowHeight}`} />
      ))}
    </div>
  );
}

export function SkeletonCard({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl border border-slate-200 dark:border-navy-800 bg-white dark:bg-navy-900 p-6 ${className}`}
    >
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-8 w-20" />
      <Skeleton className="mt-2 h-2.5 w-32" />
    </div>
  );
}

export function PageSpinner() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <Spinner className="size-8" />
    </div>
  );
}
