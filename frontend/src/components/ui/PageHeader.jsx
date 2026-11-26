/*
 * Haven Phase 7 — PageHeader
 * Eyebrow (teal uppercase micro) + H1 + muted subtitle + optional right actions.
 * Supports optional back link slot.
 */
export default function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  back,
  className = "",
}) {
  return (
    <div className={`mb-8 ${className}`}>
      {back && <div className="mb-4">{back}</div>}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-brand-600">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 max-w-2xl text-sm text-slate-500">{subtitle}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}
