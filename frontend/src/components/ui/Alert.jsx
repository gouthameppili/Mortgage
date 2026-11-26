/*
 * Haven Phase 7 — Alert
 * Tone-mapped alert banners with icon, title, and body.
 * Tones: info / success / warning / error
 */
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";

const TONES = {
  info: {
    wrap: "border-sky-200 bg-sky-50 text-sky-900",
    icon: "text-sky-500",
    Icon: Info,
  },
  success: {
    wrap: "border-emerald-200 bg-emerald-50 text-emerald-900",
    icon: "text-emerald-500",
    Icon: CheckCircle2,
  },
  warning: {
    wrap: "border-amber-200 bg-amber-50 text-amber-900",
    icon: "text-amber-500",
    Icon: AlertTriangle,
  },
  error: {
    wrap: "border-rose-200 bg-rose-50 text-rose-900",
    icon: "text-rose-500",
    Icon: XCircle,
  },
};

export default function Alert({ tone = "info", title, children, className = "" }) {
  const config = TONES[tone] ?? TONES.info;
  const { Icon } = config;
  return (
    <div
      role="alert"
      className={`flex gap-3 rounded-xl border p-4 text-sm ${config.wrap} ${className}`}
    >
      <Icon
        aria-hidden="true"
        className={`mt-0.5 size-4 shrink-0 ${config.icon}`}
      />
      <div className="min-w-0 flex-1">
        {title ? (
          <p className="font-semibold leading-snug">{title}</p>
        ) : null}
        {children ? (
          <div className={`leading-relaxed ${title ? "mt-1 opacity-90" : ""}`}>
            {children}
          </div>
        ) : null}
      </div>
    </div>
  );
}
