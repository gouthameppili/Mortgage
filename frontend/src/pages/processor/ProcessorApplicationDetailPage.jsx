/*
 * Haven Phase 7 — ProcessorApplicationDetailPage
 * Processing Team application view: Stage transition controls,
 * read-only checklist summary, application details, and stage history timeline.
 */
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardBody, CardHeader } from "../../components/ui/Card";
import ErrorState from "../../components/ui/ErrorState";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import { SkeletonList } from "../../components/ui/Loading";
import StageTracker from "../../components/domain/StageTracker";
import StageHistoryTimeline from "../../components/domain/StageHistoryTimeline";
import TransitionPanel from "../../components/domain/TransitionPanel";
import ApplicationDetailsCard from "../../components/domain/ApplicationDetailsCard";
import { ChecklistStatusBadge, ValidationResultBadge, StageBadge } from "../../components/domain/StatusBadges";
import { processorService } from "../../services/processorService";
import { applicationService } from "../../services/applicationService";
import { useAsyncResource } from "../../utils/useAsyncResource";
import { CHECKLIST_TYPE_LABELS } from "../../constants/documentTypes";
import { BANK_ASSESSMENT_NOTE } from "../../constants/stages";

export default function ProcessorApplicationDetailPage() {
  const { applicationId } = useParams();
  const detail = useAsyncResource(
    () => processorService.getApplicationDetail(applicationId),
    [applicationId]
  );
  const history = useAsyncResource(
    () => applicationService.getStageHistory(applicationId),
    [applicationId]
  );
  const [lastTransition, setLastTransition] = useState(null);

  async function handleTransition(body) {
    const response = await processorService.transitionStage(applicationId, body);
    setLastTransition(response);
    await Promise.all([detail.reload(), history.reload()]);
    return response;
  }

  if (detail.loading) {
    return (
      <div className="space-y-6 animate-haven-fade">
        <SkeletonList rows={2} rowHeight="h-28" />
        <SkeletonList rows={3} rowHeight="h-24" />
      </div>
    );
  }
  if (detail.error) return <ErrorState error={detail.error} onRetry={detail.reload} />;

  const application = detail.data;

  return (
    <div className="animate-haven-fade">
      <Link
        to="/processor"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" /> Back to processing queue
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-400">
            Application {application.id}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {application.applicantName}
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-slate-500">{application.propertyAddress}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="purple">Processing Team</Badge>
          <StageBadge stage={application.currentStage} />
        </div>
      </div>

      {application.currentStage === "READY_FOR_BANK_ASSESSMENT" ? (
        <Alert tone="info" title="Ready for Bank Assessment" className="mb-6">
          {BANK_ASSESSMENT_NOTE}
        </Alert>
      ) : null}

      <Card className="mb-6">
        <CardHeader title="Current stage" description="The five approved workflow stages." />
        <CardBody>
          <StageTracker currentStage={application.currentStage} />
        </CardBody>
      </Card>

      <div className="mb-6">
        <TransitionPanel application={application} onTransition={handleTransition} />
      </div>

      <Card className="mb-6">
        <CardHeader
          title="Document checklist summary"
          description="Read-only view. Documents are uploaded by the applicant and reviewed by the assigned officer."
        />
        <CardBody className="p-0">
          {application.checklist.length === 0 ? (
            <p className="px-6 py-5 text-sm text-slate-400">
              No checklist items — the application has not been submitted yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {application.checklist.map((checklistItem) => (
                <li
                  key={checklistItem.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {CHECKLIST_TYPE_LABELS[checklistItem.type]}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">{checklistItem.description}</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {checklistItem.latestValidationResult ? (
                      <ValidationResultBadge result={checklistItem.latestValidationResult} />
                    ) : null}
                    <ChecklistStatusBadge status={checklistItem.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <div className="mb-6">
        <ApplicationDetailsCard application={application} />
      </div>

      <Card>
        <CardHeader title="Stage history" description="Newest first." />
        <CardBody>
          {history.loading ? (
            <p className="text-sm text-slate-400">Loading history…</p>
          ) : history.error ? (
            <ErrorState error={history.error} onRetry={history.reload} title="Stage history could not be loaded" />
          ) : (
            <StageHistoryTimeline items={history.data?.items} />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
