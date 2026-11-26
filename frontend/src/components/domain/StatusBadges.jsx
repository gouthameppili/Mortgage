/*
 * Haven Phase 7 — StatusBadges
 * Semantic badge components for document status, application status, stage, and row icons.
 */
import { AlertTriangle, Check, FileText } from "lucide-react";
import Badge from "../ui/Badge";
import {
  APPLICATION_STATUS_LABELS,
  CHECKLIST_STATUS_LABELS,
  VALIDATION_RESULT_LABELS,
} from "../../constants/statuses";
import { STAGE_LABELS } from "../../constants/stages";

export function ChecklistStatusBadge({ status }) {
  const tones = {
    PENDING: "slate",
    SATISFIED: "emerald",
    ACTION_REQUIRED: "amber",
    EXCEPTION: "rose",
  };
  return (
    <Badge tone={tones[status] ?? "slate"}>
      {CHECKLIST_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}

export function ValidationResultBadge({ result }) {
  const tones = {
    ACCEPTED: "emerald",
    REJECTED: "rose",
    EXCEPTION: "amber",
  };
  if (!result) return null;
  return (
    <Badge tone={tones[result] ?? "slate"}>
      {VALIDATION_RESULT_LABELS[result] ?? result}
    </Badge>
  );
}

export function ApplicationStatusBadge({ status }) {
  const tones = {
    DRAFT: "slate",
    ACTIVE: "teal",
    ON_HOLD: "amber",
    WITHDRAWN: "slate",
  };
  return (
    <Badge tone={tones[status] ?? "slate"}>
      {APPLICATION_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}

export function StageBadge({ stage }) {
  if (!stage) return <Badge tone="slate">Not submitted</Badge>;
  return <Badge tone="teal">{STAGE_LABELS[stage] ?? stage}</Badge>;
}

/*
 * RowIcon — 32px semantic icon bubble used in checklist rows, notification rows.
 * Tone maps to background + icon colour.
 */
export function RowIcon({ tone = "slate", glyph = "doc", className = "" }) {
  const tones = {
    slate: { bg: "bg-slate-100", text: "text-slate-400", Icon: FileText },
    emerald: { bg: "bg-emerald-50", text: "text-emerald-600", Icon: Check },
    amber: { bg: "bg-amber-50", text: "text-amber-600", Icon: AlertTriangle },
    rose: { bg: "bg-rose-50", text: "text-rose-500", Icon: AlertTriangle },
    teal: { bg: "bg-brand-50", text: "text-brand-600", Icon: FileText },
  };
  const config = tones[tone] ?? tones.slate;
  const Icon =
    glyph === "alert" ? AlertTriangle : glyph === "check" ? Check : config.Icon;

  return (
    <span
      aria-hidden="true"
      className={`flex size-8 shrink-0 items-center justify-center rounded-full ${config.bg} ${className}`}
    >
      <Icon className={`size-4 ${config.text}`} strokeWidth={2} />
    </span>
  );
}
