/*
 * Haven Phase 7 — Button
 * Variants: primary (slate-900), accent (teal-700), secondary (bordered),
 * danger (rose), ghost, outline (teal border).
 * Sizes: sm (h-8), md (h-9), lg (h-11).
 */
export default function Button({
  as: Component = "button",
  variant = "primary",
  size = "md",
  type = "button",
  loading = false,
  disabled = false,
  icon: Icon = null,
  iconRight: IconRight = null,
  className = "",
  children,
  ...rest
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium tracking-tight transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]";

  const variants = {
    primary:
      "bg-slate-900 text-white hover:bg-slate-800 focus-visible:outline-slate-900 shadow-sm dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white",
    accent:
      "bg-brand-700 text-white hover:bg-brand-800 focus-visible:outline-brand-700 shadow-sm dark:bg-brand-600 dark:hover:bg-brand-500",
    secondary:
      "bg-white text-slate-900 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 focus-visible:outline-slate-400 shadow-sm dark:bg-navy-800 dark:text-slate-100 dark:border-navy-700 dark:hover:bg-navy-700",
    danger:
      "bg-rose-600 text-white hover:bg-rose-700 focus-visible:outline-rose-600 shadow-sm dark:bg-rose-600 dark:hover:bg-rose-500",
    ghost:
      "text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-slate-400 dark:text-slate-300 dark:hover:bg-navy-800 dark:hover:text-white",
    outline:
      "bg-transparent text-brand-700 border border-brand-200 hover:bg-brand-50 hover:border-brand-300 focus-visible:outline-brand-600 dark:border-brand-500/40 dark:text-brand-300 dark:hover:bg-brand-950/40",
  };

  const sizes = {
    xs: "h-7 px-2.5 text-xs",
    sm: "h-8 px-3 text-xs",
    md: "h-9 px-4 text-sm",
    lg: "h-11 px-5 text-sm",
    xl: "h-12 px-6 text-base",
  };

  const Tag = Component;
  const isButton = Tag === "button";

  return (
    <Tag
      type={isButton ? type : undefined}
      disabled={isButton ? disabled || loading : undefined}
      aria-busy={loading || undefined}
      className={`${base} ${variants[variant] ?? variants.primary} ${sizes[size] ?? sizes.md} ${className}`}
      {...rest}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent opacity-70"
        />
      ) : (
        Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />
      )}
      {children}
      {!loading && IconRight && (
        <IconRight aria-hidden="true" className="size-4 shrink-0 opacity-60" />
      )}
    </Tag>
  );
}
