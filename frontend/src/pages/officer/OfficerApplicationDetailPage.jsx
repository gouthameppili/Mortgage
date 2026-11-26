/*
 * Haven Phase 7 — OfficerApplicationDetailPage
 * Officer inspection and review of single assigned application.
 */
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Ban, ShieldAlert } from "lucide-react";
import Card, { CardBody, CardHeader } from "../../components/ui/Card";
import Alert from "../../components/ui/Alert";
import ErrorState from "../../components/ui/ErrorState";
import { SkeletonList } from "../../components/ui/Loading";
import StageTracker from "../../components/domain/StageTracker";
import ChecklistItemCard from "../../components/domain/ChecklistItemCard";
import OfficerReviewPanel from "../../components/domain/OfficerReviewPanel";
import ReviewAuditPanel from "../../components/domain/ReviewAuditPanel";
import ApplicationDetailsCard from "../../components/domain/ApplicationDetailsCard";
import { ApplicationStatusBadge, StageBadge } from "../../components/domain/StatusBadges";
import { officerService } from "../../services/officerService";
import { useAuth } from "../../context/AuthContext";
import { useAsyncResource } from "../../utils/useAsyncResource";
import { formatDateTime, formatFileSize } from "../../utils/format";

export default function OfficerApplicationDetailPage() {
  const { applicationId } = useParams();
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsyncResource(
    () => officerService.getAssignedApplicationDetail(applicationId),
    [applicationId]
  );

  if (loading) {
    return (
      <div className="space-y-6 animate-haven-fade">
        <SkeletonList rows={2} rowHeight="h-28" />
        <SkeletonList rows={3} rowHeight="h-24" />
      </div>
    );
  }
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const application = data;
  const documentsByItem = new Map();
  for (const document of application.documents || []) {
    const list = documentsByItem.get(document.checklistItemId) || [];
    list.push(document);
    documentsByItem.set(document.checklistItemId, list);
  }

  function documentsFor(checklistItem) {
    return documentsByItem.get(checklistItem.id) || [];
  }

  function latestDocumentFor(checklistItem) {
    const docs = documentsFor(checklistItem);
    return docs.length ? docs[0] : null;
  }

  async function handleReview(checklistItemId, request) {
    const updated = await officerService.reviewChecklistException(
      applicationId,
      checklistItemId,
      request
    );
    await reload();
    return updated;
  }

  return (
    <div className="animate-haven-fade">
      <Link
        to="/officer"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" /> Back to officer workspace
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-400">
            Application {application.id}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {application.applicantName}
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-slate-500">
            {application.propertyAddress}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ApplicationStatusBadge status={application.status} />
          <StageBadge stage={application.currentStage} />
        </div>
      </div>

      <Alert tone="info" className="mb-6">
        You are viewing this application as the assigned mortgage officer. Stage transitions are
        performed by the Processing Team; you review exceptions only.
      </Alert>

      <Card className="mb-6">
        <CardHeader title="Progress" description="The five approved workflow stages." />
        <CardBody>
          <StageTracker currentStage={application.currentStage} />
        </CardBody>
      </Card>

      <div className="mb-6">
        <ApplicationDetailsCard application={application} />
      </div>

      <section aria-labelledby="checklist-heading" className="space-y-4">
        <h2
          id="checklist-heading"
          className="text-xs font-semibold uppercase tracking-widest text-brand-600"
        >
          Document checklist &amp; validation results
        </h2>
        {application.checklist.map((checklistItem) => {
          const docs = documentsFor(checklistItem);
          const latest = latestDocumentFor(checklistItem);
          const reviewable = checklistItem.status === "EXCEPTION";

          return (
            <ChecklistItemCard
              key={checklistItem.id}
              checklistItem={checklistItem}
              documents={docs}
              footer={
                <div className="mt-4 space-y-3">
                  {checklistItem.status === "ACTION_REQUIRED" && !checklistItem.reviewedBy ? (
                    <Alert tone="warning" title="Rejected by automated validation">
                      <p className="flex items-start gap-1.5 text-xs">
                        <Ban aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                        A clear rejected result cannot be manually overridden. The applicant must
                        upload a corrected document.
                      </p>
                    </Alert>
                  ) : null}

                  {reviewable ? (
                    <>
                      <Alert tone="warning" title="EXCEPTION — manual review required">
                        <span className="flex items-start gap-1.5 text-xs">
                          <ShieldAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                          <span>
                            This item could not be validated automatically. As the assigned officer,
                            review the latest upload below and record a decision with a mandatory
                            reason.
                          </span>
                        </span>
                      </Alert>
                      <Card className="border-amber-200 shadow-sm">
                        <CardHeader title="Record manual decision" />
                        <CardBody>
                          <OfficerReviewPanel
                            applicationId={application.id}
                            checklistItem={checklistItem}
                            latestDocument={latest}
                            officerName={user.name}
                            onReview={(request) => handleReview(checklistItem.id, request)}
                          />
                        </CardBody>
                      </Card>
                    </>
                  ) : null}

                  <ReviewAuditPanel
                    checklistItem={checklistItem}
                    officerName={application.reviewedByOfficerName}
                  />
                </div>
              }
            />
          );
        })}
      </section>

      <Card className="mt-6">
        <CardHeader
          title="All uploaded documents"
          description="Every attempt is kept; the latest validated attempt decides the checklist item status."
        />
        <CardBody className="p-0">
          {(application.documents || []).length === 0 ? (
            <p className="p-6 text-sm text-slate-400">No documents have been uploaded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {application.documents.map((document) => (
                <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:bg-slate-50/50">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-semibold text-slate-900">{document.fileName}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {document.checklistItemId} · Uploaded {formatDateTime(document.uploadedAt)} ·{" "}
                      {formatFileSize(document.sizeBytes)}
                    </p>
                    {document.reason ? (
                      <p className="mt-1 text-xs text-slate-600">{document.reason}</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
