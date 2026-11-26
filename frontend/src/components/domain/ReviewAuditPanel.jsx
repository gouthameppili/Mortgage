/*
 * Haven Phase 7 — ReviewAuditPanel
 * Visual audit card recording manual officer decisions.
 */
import { formatDateTime } from "../../utils/format";
import { OFFICER_DECISION_LABELS } from "../../constants/statuses";
import Badge from "../ui/Badge";

export default function ReviewAuditPanel({ checklistItem, officerName }) {
  if (!checklistItem.reviewedBy) return null;
  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Manual review audit record
        </p>
        <Badge tone={checklistItem.reviewDecision === "SATISFIED" ? "emerald" : "amber"}>
          {OFFICER_DECISION_LABELS[checklistItem.reviewDecision] || checklistItem.reviewDecision}
        </Badge>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
        <div className="flex gap-1.5">
          <dt className="text-slate-400">Reviewed by:</dt>
          <dd className="font-semibold text-slate-800">
            {officerName || checklistItem.reviewedBy} ({checklistItem.reviewedBy})
          </dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-slate-400">Reviewed at:</dt>
          <dd className="font-semibold text-slate-800">{formatDateTime(checklistItem.reviewedAt)}</dd>
        </div>
        <div className="flex gap-1.5 sm:col-span-2">
          <dt className="text-slate-400">Review reason:</dt>
          <dd className="font-semibold text-slate-800 leading-relaxed">{checklistItem.reviewReason}</dd>
        </div>
      </dl>
    </div>
  );
}
