/*
 * Haven Phase 7 — ChecklistItemCard
 * Reusable checklist card displaying document type, validation status,
 * guidance alerts, upload slot, and audit records.
 */
import { Lock } from "lucide-react";
import Card from "../ui/Card";
import Alert from "../ui/Alert";
import { ChecklistStatusBadge, RowIcon, ValidationResultBadge } from "./StatusBadges";
import AttemptHistory from "./AttemptHistory";
import { CHECKLIST_STATUS_HELP, CHECKLIST_STATUS_LABELS } from "../../constants/statuses";
import { CHECKLIST_TYPE_LABELS } from "../../constants/documentTypes";

export default function ChecklistItemCard({
  checklistItem,
  documents,
  uploadSlot = null,
  footer = null,
}) {
  const helpText =
    checklistItem.status === "SATISFIED" && checklistItem.reviewDecision
      ? "Accepted manually by the assigned mortgage officer after reviewing an exception."
      : CHECKLIST_STATUS_HELP[checklistItem.status];

  return (
    <Card className="p-6 transition-all">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <RowIcon
            tone={
              checklistItem.status === "SATISFIED"
                ? "emerald"
                : checklistItem.status === "EXCEPTION"
                  ? "rose"
                  : checklistItem.status === "ACTION_REQUIRED"
                    ? "amber"
                    : "slate"
            }
            className="mt-0.5"
          />
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-slate-900">
              {CHECKLIST_TYPE_LABELS[checklistItem.type]}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">{helpText}</p>
            {checklistItem.latestValidationResult ? (
              <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="font-medium text-slate-500">Latest validation:</span>
                <ValidationResultBadge result={checklistItem.latestValidationResult} />
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {checklistItem.isMandatory ? (
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Mandatory
            </span>
          ) : null}
          <ChecklistStatusBadge status={checklistItem.status} />
        </div>
      </div>

      {checklistItem.status === "ACTION_REQUIRED" && checklistItem.reason ? (
        <Alert tone="warning" title={CHECKLIST_STATUS_LABELS.ACTION_REQUIRED} className="mt-4">
          {checklistItem.reason}
        </Alert>
      ) : null}

      {checklistItem.status === "EXCEPTION" && checklistItem.reason ? (
        <Alert tone="warning" title="Waiting for officer review" className="mt-4">
          {checklistItem.reason}
          <p className="mt-1 text-xs opacity-90">
            The assigned mortgage officer will manually review the latest upload. You do not need to
            re-upload while the review is pending.
          </p>
        </Alert>
      ) : null}

      {uploadSlot}

      {documents && documents.length > 0 ? (
        <details className="mt-4 group">
          <summary className="cursor-pointer text-xs font-semibold text-brand-700 hover:text-brand-800 transition-colors">
            Upload history ({documents.length} attempt{documents.length === 1 ? "" : "s"})
          </summary>
          <div className="mt-3">
            <AttemptHistory documents={documents} />
          </div>
        </details>
      ) : null}

      {checklistItem.status === "SATISFIED" ? (
        <p className="mt-4 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <Lock aria-hidden="true" className="size-3.5" />
          Satisfied items are locked; re-upload is not available.
        </p>
      ) : null}

      {footer}
    </Card>
  );
}
