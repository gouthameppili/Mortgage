/*
 * Haven Phase 7 — Form Fields
 * Field: label wrapper with hint and error.
 * Input / Select / Textarea: consistent 40px height, Inter, teal focus ring, dark mode support.
 */

export function Field({ label, htmlFor, hint, error, required = false, children }) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-[13px] font-medium text-slate-700 dark:text-slate-300"
      >
        {label}
        {required ? (
          <span className="ml-0.5 text-rose-500" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint && !error ? (
        <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-400">{hint}</p>
      ) : null}
      {error ? (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400"
        >
          <span aria-hidden="true">↑</span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

const BASE =
  "block w-full rounded-lg border bg-white dark:bg-navy-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors duration-100 focus:outline-none focus:ring-2 disabled:bg-slate-50 dark:disabled:bg-navy-950 disabled:text-slate-400 dark:disabled:text-slate-600 disabled:cursor-not-allowed";

const NORMAL = "border-slate-200 dark:border-navy-700 focus:border-brand-500 focus:ring-brand-100 dark:focus:ring-brand-900/40";
const INVALID = "border-rose-400 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-100 dark:focus:ring-rose-900/40";

export function Input({ invalid = false, className = "", ...rest }) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={`${BASE} ${invalid ? INVALID : NORMAL} h-10 ${className}`}
      {...rest}
    />
  );
}

export function Select({ invalid = false, className = "", children, ...rest }) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={`${BASE} ${invalid ? INVALID : NORMAL} h-10 ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Textarea({ invalid = false, className = "", rows = 3, ...rest }) {
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || undefined}
      className={`${BASE} ${invalid ? INVALID : NORMAL} py-2.5 ${className}`}
      {...rest}
    />
  );
}
