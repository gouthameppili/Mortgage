/*
 * Haven Phase 7 — Card
 * White surface, 1px slate-200 border, 12px radius.
 * Dark: navy-900 surface, navy-800 border.
 * CardHeader: h2 15px/600 + optional muted description + optional actions slot.
 * CardBody: px-6 py-5 with optional className override.
 * CardFooter: px-6 py-4, border-t slate-100 / navy-800.
 * KpiCard: Metric card with label, value, footnote, icon, and accent border.
 */

export default function Card({ className = "", as: Tag = "section", children, ...rest }) {
  return (
    <Tag
      className={`rounded-xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900 transition-colors ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({ title, description, actions, className = "" }) {
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-navy-800 px-6 pb-4 pt-6 ${className}`}
    >
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {title}
        </h2>
        {description ? (
          <p className="text-xs font-medium text-slate-400 dark:text-slate-400">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

export function CardBody({ className = "", children }) {
  return <div className={`px-6 py-5 ${className}`}>{children}</div>;
}

export function CardFooter({ className = "", children }) {
  return (
    <div className={`border-t border-slate-100 dark:border-navy-800 px-6 py-4 ${className}`}>
      {children}
    </div>
  );
}

export function KpiCard({ label, value, footnote, icon, accent = "slate", className = "" }) {
  const accentBorders = {
    slate: "border-slate-200 dark:border-navy-800",
    amber: "border-amber-200 dark:border-amber-900/40",
    rose: "border-rose-200 dark:border-rose-900/40",
    emerald: "border-emerald-200 dark:border-emerald-900/40",
    teal: "border-brand-200 dark:border-brand-900/40",
  };
  return (
    <div className={`rounded-xl border bg-white dark:bg-navy-900 p-6 ${accentBorders[accent] ?? accentBorders.slate} ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-400">
          {label}
        </p>
        {icon?.node ? (
          <div className={`flex size-8 items-center justify-center rounded-lg ${icon.bubble ?? "bg-slate-100 dark:bg-navy-800"}`}>
            {icon.node}
          </div>
        ) : null}
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
        {value}
      </p>
      {footnote ? (
        <p className="mt-1 text-xs text-slate-400 dark:text-slate-400">{footnote}</p>
      ) : null}
    </div>
  );
}
