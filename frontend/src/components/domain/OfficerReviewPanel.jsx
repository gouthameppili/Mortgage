/*
 * Haven Phase 7 — OfficerReviewPanel
 * Exception resolution panel: radio card choices (SATISFIED / ACTION_REQUIRED),
 * mandatory written reason textarea, and confirmation modal.
 */
import { useState } from "react";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import { Field, Textarea } from "../ui/Fields";
import { OFFICER_DECISIONS, OFFICER_DECISION_LABELS } from "../../constants/statuses";
import { formatDateTime, formatFileSize } from "../../utils/format";
import { ValidationResultBadge } from "./StatusBadges";

export default function OfficerReviewPanel({
  applicationId,
  checklistItem,
  latestDocument,
  onReview,
  officerName,
}) {
  const [decision, setDecision] = useState("SATISFIED");
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);

  const eligible =
    checklistItem.status === "EXCEPTION" &&
    latestDocument &&
    latestDocument.validationResult === "EXCEPTION";

  async function execute() {
    setSubmitting(true);
    setError(null);
    try {
      const updated = await onReview({
        documentId: latestDocument.id,
        decision,
        reason: reason.trim(),
      });
      setSaved(updated);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
      setConfirming(false);
    }
  }

  function requestConfirmation() {
    const trimmed = reason.trim();
    if (!trimmed) {
      setFieldError("A review reason is required.");
      return;
    }
    if (trimmed.length > 2000) {
      setFieldError("The review reason must be at most 2000 characters.");
      return;
    }
    setFieldError(null);
    setConfirming(true);
  }

  if (saved) {
    return (
      <Alert tone="success" title="Exception review recorded">
        Decision <strong>{OFFICER_DECISION_LABELS[saved.reviewDecision]}</strong> was saved with
        your officer ID ({saved.reviewedBy}), reason and timestamp. The application stage was not
        changed.
        <p className="mt-1 text-xs">
          <span className="font-semibold">Reason:</span> {saved.reviewReason} ·{" "}
          <span className="font-semibold">Recorded at:</span> {formatDateTime(saved.reviewedAt)}
        </p>
      </Alert>
    );
  }

  if (!eligible) return null;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Document under review (latest upload)
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{latestDocument.fileName}</p>
            <p className="mt-0.5 text-xs text-slate-400">
              Uploaded {formatDateTime(latestDocument.uploadedAt)} · {formatFileSize(latestDocument.sizeBytes)}
              {latestDocument.detectedDocumentType ? ` · Detected: ${latestDocument.detectedDocumentType}` : ""}
            </p>
          </div>
          <ValidationResultBadge result={latestDocument.validationResult} />
        </div>
        {latestDocument.reason ? (
          <p className="mt-2.5 rounded-lg bg-amber-50/80 p-2.5 text-xs text-amber-900 leading-relaxed">
            <span className="font-semibold">Validation reason:</span> {latestDocument.reason}
          </p>
        ) : null}
      </div>

      <fieldset>
        <legend className="text-[13px] font-semibold text-slate-900">
          Decision <span aria-hidden="true" className="text-rose-500">*</span>
        </legend>
        <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
          {OFFICER_DECISIONS.map((option) => (
            <label
              key={option}
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-sm transition-all ${
                decision === option
                  ? "border-brand-600 bg-brand-50/60 ring-1 ring-brand-300"
                  : "border-slate-200 bg-white hover:bg-slate-50/60"
              }`}
            >
              <input
                type="radio"
                name={`decision-${checklistItem.id}-${applicationId}`}
                value={option}
                checked={decision === option}
                onChange={() => setDecision(option)}
                className="mt-0.5 accent-brand-600"
              />
              <span>
                <span className="block font-semibold text-slate-900">{OFFICER_DECISION_LABELS[option]}</span>
                <span className="mt-0.5 block text-xs text-slate-500 leading-normal">
                  {option === "SATISFIED"
                    ? "Accept the document as satisfying the requirement."
                    : "Ask the applicant to upload a corrected document."}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <Field
        label="Review reason (mandatory)"
        htmlFor={`review-reason-${checklistItem.id}`}
        required
        error={fieldError}
        hint="Recorded with your officer ID and decision timestamp for audit."
      >
        <Textarea
          id={`review-reason-${checklistItem.id}`}
          rows={4}
          value={reason}
          invalid={Boolean(fieldError)}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Explain the evidence and reason for your decision..."
        />
      </Field>

      {error ? (
        <Alert tone="error" title="Review could not be saved">
          {error.payload?.error?.message || error.message}
          {error.payload?.error?.code ? (
            <span className="ml-1 font-mono text-xs opacity-75">({error.payload.error.code})</span>
          ) : null}
        </Alert>
      ) : null}

      <Button variant="accent" className="w-full" onClick={requestConfirmation}>
        Submit review decision
      </Button>

      <ConfirmDialog
        open={confirming}
        title="Confirm review decision"
        message={
          <>
            <p>
              Record <strong>{OFFICER_DECISION_LABELS[decision]}</strong> for{" "}
              <strong>{checklistItem.type.replace("_", " ").toLowerCase()}</strong> with your written
              reason?
            </p>
            <p className="mt-2 truncate text-xs text-slate-500">Reason: {reason.trim()}</p>
            <p className="mt-2 text-xs text-slate-400">
              Reviewing officer: {officerName || "you"}. This decision never changes the application
              stage.
            </p>
          </>
        }
        confirmLabel="Save review"
        loading={submitting}
        onConfirm={execute}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
