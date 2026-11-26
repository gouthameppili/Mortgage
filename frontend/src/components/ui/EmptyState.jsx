/*
 * Haven Phase 7 — EmptyState
 * Centered empty content with icon bubble, h3 title, muted description, action.
 */
export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className = "",
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center ${className}`}
    >
      {Icon ? (
        <span className="flex size-14 items-center justify-center rounded-full bg-slate-50 ring-1 ring-slate-200">
          <Icon aria-hidden="true" className="size-6 text-slate-400" />
        </span>
      ) : null}
      <h3 className="mt-4 text-[15px] font-semibold text-slate-900">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-slate-500">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
