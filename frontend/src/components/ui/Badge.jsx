/*
 * Haven Phase 7 — Badge
 * 22px-tall status pills, 10px uppercase, ring-inset border.
 * Tones: slate / teal / emerald / amber / rose / sky / indigo / purple / navy / ink
 * Full dark mode styling.
 */
const TONES = {
  slate: "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-navy-800 dark:text-slate-300 dark:ring-navy-700",
  teal: "bg-brand-100 text-brand-700 ring-brand-200 dark:bg-brand-950/60 dark:text-brand-300 dark:ring-brand-800",
  brand: "bg-brand-100 text-brand-700 ring-brand-200 dark:bg-brand-950/60 dark:text-brand-300 dark:ring-brand-800",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800",
  amber: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800",
  rose: "bg-rose-50 text-rose-800 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800",
  sky: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-800",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:ring-indigo-800",
  purple: "bg-purple-50 text-purple-700 ring-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:ring-purple-800",
  navy: "bg-slate-800 text-slate-200 ring-slate-700 dark:bg-navy-700 dark:text-slate-100 dark:ring-navy-600",
  ink: "bg-slate-900 text-white ring-slate-800 dark:bg-navy-800 dark:text-white dark:ring-navy-600",
};

export default function Badge({ tone = "slate", dot = false, className = "", children }) {
  return (
    <span
      className={`inline-flex h-[22px] items-center gap-1.5 rounded-full px-2.5 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${TONES[tone] ?? TONES.slate} ${className}`}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-current opacity-80"
        />
      )}
      {children}
    </span>
  );
}
