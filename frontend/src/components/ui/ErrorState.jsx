/*
 * Haven Phase 7 — ErrorState
 * Full-width error display with retry button.
 */
import { AlertTriangle } from "lucide-react";
import Button from "./Button";

export default function ErrorState({
  error,
  onRetry,
  title = "Something went wrong",
  className = "",
}) {
  const message =
    error?.message || (typeof error === "string" ? error : "An unexpected error occurred.");

  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-6 py-14 text-center ${className}`}
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-rose-100">
        <AlertTriangle aria-hidden="true" className="size-6 text-rose-500" />
      </span>
      <h3 className="mt-4 text-[15px] font-semibold text-rose-900">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-rose-700">{message}</p>
      {onRetry ? (
        <div className="mt-5">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  );
}
