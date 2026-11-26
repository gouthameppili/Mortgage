/*
 * Haven Phase 7 — TransitionPanel
 * Processing stage transition interface with status checks, date scheduling,
 * and confirmation dialog.
 */
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import Card, { CardBody, CardHeader } from "../ui/Card";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import { Field, Input } from "../ui/Fields";
import { STAGE_LABELS } from "../../constants/stages";
import { CHECKLIST_TYPE_LABELS } from "../../constants/documentTypes";

function nextTransitionFor(stage) {
  switch (stage) {
    case "DOCUMENT_COLLECTION":
      return {
        targetStage: "DOCUMENT_VERIFICATION",
        label: "Move to Document Verification",
        needsDate: false,
        gate: "All five mandatory checklist items must be SATISFIED.",
      };
    case "DOCUMENT_VERIFICATION":
      return {
        targetStage: "VALUATION_BOOKED",
        label: "Book valuation",
        needsDate: true,
        dateLabel: "Valuation date and time",
        gate: "A scheduled valuation date must be recorded.",
      };
    case "VALUATION_BOOKED":
      return {
        targetStage: "READY_FOR_BANK_ASSESSMENT",
        label: "Record valuation completion",
        needsDate: true,
        dateLabel: "Valuation completion date and time",
        gate: "The completed valuation date must be recorded. This does not approve the loan.",
      };
    default:
      return null;
  }
}

export default function TransitionPanel({ application, onTransition }) {
  const [valuationDate, setValuationDate] = useState("");
  const [dateError, setDateError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [refusal, setRefusal] = useState(null);

  const next = nextTransitionFor(application.currentStage);

  if (!next) {
    return (
      <Card>
        <CardHeader
          title="Stage transition"
          description="No further transition is available in this workflow."
        />
        <CardBody className="space-y-4">
          {application.currentStage === "READY_FOR_BANK_ASSESSMENT" ? (
            <Alert tone="info" title="Ready for Bank Assessment">
              The application is with the bank for its own assessment. This is not a loan approval.
            </Alert>
          ) : null}
          {application.status === "DRAFT" ? (
            <Alert tone="warning" title="Draft application">
              The application must be submitted by the applicant before stage transitions are possible.
            </Alert>
          ) : null}
          {application.status === "ON_HOLD" || application.status === "WITHDRAWN" ? (
            <Alert tone="warning" title={`Application is ${application.status.toLowerCase().replace("_", " ")}`}>
              Stage transitions are not available for applications in this status.
            </Alert>
          ) : null}
        </CardBody>
      </Card>
    );
  }

  const blockedItems =
    next.targetStage === "DOCUMENT_VERIFICATION"
      ? (application.checklist || []).filter((entry) => entry.status !== "SATISFIED")
      : [];

  async function execute() {
    setSubmitting(true);
    setRefusal(null);
    try {
      const body = next.needsDate
        ? { targetStage: next.targetStage, valuationDate: new Date(valuationDate).toISOString() }
        : { targetStage: next.targetStage };
      const response = await onTransition(body);
      setResult(response);
      setValuationDate("");
    } catch (err) {
      setResult(null);
      setRefusal(err);
    } finally {
      setSubmitting(false);
      setConfirming(false);
    }
  }

  function requestConfirmation() {
    if (next.needsDate) {
      if (!valuationDate) {
        setDateError(`${next.dateLabel} is required.`);
        return;
      }
      const parsed = new Date(valuationDate);
      if (Number.isNaN(parsed.getTime())) {
        setDateError("Enter a valid date and time.");
        return;
      }
    }
    setDateError(null);
    setConfirming(true);
  }

  return (
    <Card>
      <CardHeader
        title="Stage transition"
        description={`Current stage: ${STAGE_LABELS[application.currentStage]}`}
      />
      <CardBody className="space-y-4">
        {result ? (
          <Alert tone="success" title={`Stage updated to ${STAGE_LABELS[result.application.currentStage]}`}>
            Stage history was recorded and the applicant has been notified.
          </Alert>
        ) : null}
        {refusal ? (
          <Alert tone="error" title="Transition refused — no changes were made">
            <p>
              {refusal.payload?.error?.message || refusal.message}
              {refusal.payload?.error?.code ? (
                <span className="ml-1 font-mono text-xs opacity-75">
                  ({refusal.payload.error.code})
                </span>
              ) : null}
            </p>
            {refusal.payload?.error?.details?.length ? (
              <ul className="mt-1 list-disc pl-4 text-xs">
                {refusal.payload.error.details.map((detail, index) => (
                  <li key={index}>{detail.message}</li>
                ))}
              </ul>
            ) : null}
          </Alert>
        ) : null}

        {blockedItems.length > 0 ? (
          <Alert tone="warning" title={`Transition blocked — ${blockedItems.length} item(s) not satisfied`}>
            <ul className="mt-1 list-disc pl-4 text-xs">
              {blockedItems.map((entry) => (
                <li key={entry.id}>
                  {CHECKLIST_TYPE_LABELS[entry.type]} is {entry.status.replace("_", " ").toLowerCase()}
                </li>
              ))}
            </ul>
          </Alert>
        ) : null}

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <span>{STAGE_LABELS[application.currentStage]}</span>
            <ArrowRight aria-hidden="true" className="size-4 text-slate-400" />
            <span className="text-brand-700">{STAGE_LABELS[next.targetStage]}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Requirement: {next.gate}</p>
        </div>

        {next.needsDate ? (
          <Field label={next.dateLabel} htmlFor="valuation-date" required error={dateError}>
            <Input
              id="valuation-date"
              type="datetime-local"
              value={valuationDate}
              invalid={Boolean(dateError)}
              onChange={(event) => setValuationDate(event.target.value)}
            />
          </Field>
        ) : null}

        {next.targetStage === "READY_FOR_BANK_ASSESSMENT" ? (
          <Alert tone="info">
            Ready for Bank Assessment means the file is ready for the bank's own assessment. It is
            never labelled as a loan approval.
          </Alert>
        ) : null}

        <div className="flex justify-end pt-2">
          <Button
            variant="accent"
            icon={next.needsDate ? undefined : ArrowRight}
            onClick={requestConfirmation}
          >
            {next.label}
          </Button>
        </div>
      </CardBody>

      <ConfirmDialog
        open={confirming}
        title="Confirm stage transition"
        message={
          <>
            <p>
              Move this application from <strong>{STAGE_LABELS[application.currentStage]}</strong> to{" "}
              <strong>{STAGE_LABELS[next.targetStage]}</strong>?
            </p>
            {next.needsDate && valuationDate ? (
              <p className="mt-2 text-xs text-slate-600">
                {next.dateLabel}: {new Date(valuationDate).toLocaleString()}
              </p>
            ) : null}
            <p className="mt-2 text-xs text-slate-400">
              On success the stage history is written and the applicant receives a notification. A
              refused transition changes nothing.
            </p>
          </>
        }
        confirmLabel="Confirm transition"
        loading={submitting}
        onConfirm={execute}
        onCancel={() => setConfirming(false)}
      />
    </Card>
  );
}
