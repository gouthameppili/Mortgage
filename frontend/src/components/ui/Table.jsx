/*
 * Haven Phase 7 — Table
 * White card wrapper with fixed thead, hairline row dividers, sticky header option.
 * Columns: array of { label, className? }
 * Dark mode support.
 */
export default function Table({ caption, head = [], children, className = "" }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-slate-200 dark:border-navy-800 bg-white dark:bg-navy-900 transition-colors ${className}`}>
      <div className="overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-0">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="bg-slate-50 dark:bg-navy-800/60">
              {head.map((col, i) => (
                <th
                  key={i}
                  scope="col"
                  className={`border-b border-slate-200 dark:border-navy-800 px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-400 ${col.className ?? ""}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-navy-800 bg-white dark:bg-navy-900">{children}</tbody>
        </table>
      </div>
    </div>
  );
}
