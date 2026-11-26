/*
 * Haven Phase 7 — ApplicationDetailPage
 * Tracker view: application id, status, journey progress bar, StageTracker,
 * and next-step / what happens next guidance cards.
 */
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Send } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Button from "../../components/ui/Button";
import Card, { CardBody, CardHeader } from "../../components/ui/Card";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import ErrorState from "../../components/ui/ErrorState";
import { SkeletonList } from "../../components/ui/Loading";
import StageTracker from "../../components/domain/StageTracker";
import { ApplicationStatusBadge } from "../../components/domain/StatusBadges";
import { applicationService } from "../../services/applicationService";
import { useAsyncResource } from "../../utils/useAsyncResource";
import { formatDate } from "../../utils/format";
import { STAGE_LABELS, stageIndex, BANK_ASSESSMENT_NOTE } from "../../constants/stages";
import { CHECKLIST_TYPE_LABELS } from "../../constants/documentTypes";

function stageGuidance(stage) {
  switch (stage) {
    case "APPLICATION_SUBMITTED":
      return "Your application has entered the workflow. The five mandatory document checklist items have been created and are awaiting your uploads.";
    case "DOCUMENT_COLLECTION":
      return "Upload every mandatory document in the Document Centre. Each latest upload is validated automatically and updates the checklist.";
    case "DOCUMENT_VERIFICATION":
      return "Your submitted documents are being checked. Outstanding checklist items still need your attention before the application can move forward.";
    case "VALUATION_BOOKED":
      return "A valuation has been scheduled by the processing team. No action is required from you right now.";
    case "READY_FOR_BANK_ASSESSMENT":
      return "The file is with the bank for its own assessment.";
    default:
      return "This application has not been submitted yet.";
  }
}

function nextStageLabel(stage) {
  switch (stage) {
    case "APPLICATION_SUBMITTED":
      return STAGE_LABELS.DOCUMENT_COLLECTION;
    case "DOCUMENT_COLLECTION":
      return STAGE_LABELS.DOCUMENT_VERIFICATION;
    case "DOCUMENT_VERIFICATION":
      return STAGE_LABELS.VALUATION_BOOKED;
    case "VALUATION_BOOKED":
      return STAGE_LABELS.READY_FOR_BANK_ASSESSMENT;
    default:
      return null;
  }
}

function DraftSubmitCard({ onSubmit, submitting, error }) {
  return (
    <Card>
      <CardHeader title="Draft application" description="Submit to enter the mortgage workflow." />
      <CardBody className="space-y-3">
        <p className="text-sm leading-relaxed text-slate-600">
          Submitting changes the status from DRAFT to ACTIVE, generates the five mandatory checklist
          items and moves the application into Document Collection. These actions cannot be undone.
        </p>
        {error ? (
          <Alert tone="error" title="Submission failed">
            {error.payload?.error?.message || error.message}
          </Alert>
        ) : null}
        <div className="flex justify-end pt-2">
          <Button icon={Send} variant="accent" onClick={onSubmit} loading={submitting}>
            Submit application
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}

export default function ApplicationDetailPage() {
  const { applicationId } = useParams();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const detail = useAsyncResource(
    () => applicationService.getApplicationDetail(applicationId),
    [applicationId]
  );

  async function handleSubmitDraft() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await applicationService.submitApplication(applicationId);
      await detail.reload();
    } catch (err) {
      setSubmitError(err);
    } finally {
      setSubmitting(false);
    }
  }

  if (detail.loading) {
    return (
      <div className="space-y-5">
        <SkeletonList rows={2} rowHeight="h-28" />
        <SkeletonList rows={3} rowHeight="h-24" />
      </div>
    );
  }
  if (detail.error) return <ErrorState error={detail.error} onRetry={detail.reload} />;

  const application = detail.data;
  const isDraft = application.status === "DRAFT";
  const currentIndex = application.currentStage ? stageIndex(application.currentStage) : -1;
  const percent =
    !isDraft && currentIndex >= 0 ? Math.round(((currentIndex + 1) / 5) * 100) : 0;
  const notSatisfied = application.checklist.filter((entry) => entry.status !== "SATISFIED");
  const outstandingNames = notSatisfied
    .slice(0, 3)
    .map((entry) => CHECKLIST_TYPE_LABELS[entry.type]);
  const nextStage = nextStageLabel(application.currentStage);

  return (
    <div className="animate-haven-fade">
      <PageHeader
        eyebrow="Your mortgage journey"
        title="Application tracker"
        subtitle="Follow each stage and see what needs your attention."
        actions={
          <div className="flex items-center gap-2">
            <Link
              to={`/app/applications/${application.id}/details`}
              className="text-xs font-semibold text-brand-700 hover:underline mr-2"
            >
              View application details →
            </Link>
            <ApplicationStatusBadge status={application.status} />
          </div>
        }
      />

      {application.currentStage === "READY_FOR_BANK_ASSESSMENT" ? (
        <Alert tone="info" title="Ready for Bank Assessment" className="mb-6">
          {BANK_ASSESSMENT_NOTE}
        </Alert>
      ) : null}

      {/* Top progress card */}
      <Card className="mb-6">
        <CardBody className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-400">
                Application {application.id}
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {isDraft ? "Not submitted" : STAGE_LABELS[application.currentStage]}
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-400">
                {isDraft
                  ? `Created on ${formatDate(application.createdAt)}`
                  : `Submitted on ${formatDate(application.createdAt)}`}
              </p>
            </div>
            {!isDraft ? (
              <Badge tone="teal" className="px-3 py-1">
                {percent}% complete
              </Badge>
            ) : null}
          </div>

          {!isDraft ? (
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-500">Journey progression</span>
                <span className="text-brand-600 font-mono">{currentIndex + 1} of 5 stages</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="mt-8">
                <StageTracker currentStage={application.currentStage} />
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              This application is still a draft and has not entered the workflow.
            </p>
          )}
        </CardBody>
      </Card>

      {isDraft ? (
        <div className="mb-6">
          <DraftSubmitCard
            onSubmit={handleSubmitDraft}
            submitting={submitting}
            error={submitError}
          />
        </div>
      ) : null}

      {/* Guidance cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={isDraft ? "Current stage" : `Current stage: ${STAGE_LABELS[application.currentStage]}`}
          />
          <CardBody>
            <p className="text-sm leading-relaxed text-slate-600">
              {stageGuidance(application.currentStage)}
            </p>
            {!isDraft && notSatisfied.length > 0 ? (
              <p className="mt-3 text-xs text-slate-600">
                Outstanding checklist items:{" "}
                <span className="font-semibold text-slate-900">
                  {outstandingNames.join(", ")}
                  {notSatisfied.length > outstandingNames.length
                    ? ` and ${notSatisfied.length - outstandingNames.length} more`
                    : ""}
                </span>
              </p>
            ) : null}
            {!isDraft ? (
              <div className="mt-5">
                <Link to="/app/documents">
                  <Button variant="accent">Review documents</Button>
                </Link>
              </div>
            ) : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="What happens next?" />
          <CardBody>
            <p className="text-sm leading-relaxed text-slate-600">
              {nextStage
                ? `Once all mandatory checklist items are marked SATISFIED, the application can move to the next stage: ${nextStage}. Stage transitions are performed by the processing team; you will be notified automatically.`
                : isDraft
                  ? "Submit the application to generate the checklist and enter Document Collection."
                  : "The application is with the bank for its own assessment. This is not a loan approval, and no further transitions are available."}
            </p>
            {!isDraft && notSatisfied.length > 0 ? (
              <p className="mt-5">
                <Badge tone="amber">{notSatisfied.length} items to action</Badge>
              </p>
            ) : null}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
