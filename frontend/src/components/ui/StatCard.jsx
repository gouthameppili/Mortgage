/*
 * Haven Phase 7 — StatCard (legacy alias)
 * Wraps KpiCard for backward compatibility.
 * New code should use KpiCard from Card.jsx directly.
 */
import { KpiCard } from "./Card";

const ACCENT_MAP = {
  "text-slate-900": "slate",
  "text-emerald-600": "emerald",
  "text-amber-600": "amber",
  "text-rose-600": "rose",
  "text-teal-600": "teal",
  "text-[28px] font-extrabold text-slate-900": "slate",
  "text-[36px] font-extrabold text-slate-900": "slate",
  "text-[36px] font-extrabold text-emerald-600": "emerald",
  "text-[36px] font-extrabold text-amber-600": "amber",
};

export default function StatCard({
  label,
  value,
  footnote,
  valueClass = "",
  icon = null,
  className = "",
}) {
  // Map legacy valueClass strings to Phase 7 accent tokens
  const accent = ACCENT_MAP[valueClass] ?? "slate";
  return (
    <KpiCard
      label={label}
      value={value}
      footnote={footnote}
      accent={accent}
      icon={icon}
      className={className}
    />
  );
}
