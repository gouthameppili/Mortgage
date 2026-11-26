/*
 * Haven Phase 7 — OfficerExceptionReviewPage
 * Exception Review: single-review focus, metadata panel on left,
 * manual decision form on right, with application picker if multiple exceptions exist.
 */
import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FileText } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardBody, CardHeader } from "../../components/ui/Card";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import { Select } from "../../components/ui/Fields";
import { SkeletonList } from "../../components/ui/Loading";
import OfficerReviewPanel from "../../components/domain/OfficerReviewPanel";
import { officerService } from "../../services/officerService";
import { useAsyncResource } from "../../utils/useAsyncResource";
import { useAuth } from "../../context/AuthContext";
import { formatDateTime, formatFileSize } from "../../utils/format";
import { CHECKLIST_TYPE_LABELS } from "../../constants/documentTypes";

export default function OfficerExceptionReviewPage() {
  const { applicationId: routeApplicationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const assigned = useAsyncResource(() => officerService.listAssignedApplications());

  const exceptionTargets = useMemo(() => {
    if (!assigned.data) return [];
    return assigned.data.items.filter((entry) => entry.needsAttention);
  }, [assigned.data]);

  const detailId = routeApplicationId || (exceptionTargets.length ? exceptionTargets[0].id : null);

  const detail = useAsyncResource(
    () => (detailId ? officerService.getAssignedApplicationDetail(detailId) : Promise.resolve(null)),
    [detailId]
  );

  if (assigned.loading || (detailId && !detail.data && !detail.error)) {
    return (
      <div className="space-y-6 animate-haven-fade">
        <PageHeader
          eyebrow="Manual document review"
          title="Exception review"
          subtitle="Inspect the exception and record a reasoned manual decision."
        />
        <SkeletonList rows={4} rowHeight="h-28" />
      </div>
    );
  }
  if (assigned.error)
    return <ErrorState error={assigned.error} onRetry={assigned.reload} title="Assigned applications could not be loaded" />;
  if (detail.error)
    return <ErrorState error={detail.error} onRetry={detail.reload} />;

  const application = detail.data;

  if (!application) {
    return (
      <div className="animate-haven-fade">
        <PageHeader
          eyebrow="Manual document review"
          title="Exception review"
          subtitle="Inspect the exception and record a reasoned manual decision."
        />
        {exceptionTargets.length === 0 ? (
          <EmptyState
            title="No exceptions to review"
            description="When an assigned application has a document that could not be validated automatically, the manual review appears here."
          />
        ) : (
          <Card>
            <CardHeader title="Choose an application to review" />
            <CardBody>
              <Select
                aria-label="Application to review"
                value=""
                onChange={(event) => navigate(`/officer/exceptions/${event.target.value}`)}
              >
                <option value="">Select an application…</option>
                {exceptionTargets.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.id} · {entry.applicantName}
                  </option>
                ))}
              </Select>
            </CardBody>
          </Card>
        )}
      </div>
    );
  }

  const exceptionItems = (application.checklist || []).filter(
    (entry) => entry.status === "EXCEPTION"
  );

  if (exceptionItems.length === 0) {
    return (
      <div className="animate-haven-fade">
        <PageHeader
          eyebrow="Manual document review"
          title="Exception review"
          subtitle="Inspect the exception and record a reasoned manual decision."
        />
        <EmptyState
          title="No unresolved exceptions in this application"
          description="All checklist items are resolved. Return to the workspace to pick another application."
        />
      </div>
    );
  }

  const exceptionItem = exceptionItems[0];
  const latestDocument =
    (application.documents || []).find((entry) => entry.id === exceptionItem.latestDocumentId) ||
    null;

  return (
    <div className="animate-haven-fade">
      <PageHeader
        eyebrow="Manual document review"
        title="Exception review"
        subtitle="Inspect the exception and record a reasoned manual decision."
        actions={
          <div className="flex items-center gap-3">
            {exceptionTargets.length > 1 ? (
              <Select
                aria-label="Application to review"
                value={application.id}
                onChange={(event) => navigate(`/officer/exceptions/${event.target.value}`)}
                className="py-1.5 text-xs h-9"
              >
                {exceptionTargets.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.id} · {entry.applicantName}
                  </option>
                ))}
              </Select>
            ) : null}
            <Badge tone="rose">Exception</Badge>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <Card>
          <CardHeader
            title={`Application ${application.id}`}
            actions={<Badge tone="teal">Assigned to you</Badge>}
          />
          <CardBody className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 rounded-xl bg-slate-50/70 p-4 border border-slate-100">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Applicant</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{application.applicantName}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Checklist item
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {CHECKLIST_TYPE_LABELS[exceptionItem.type]}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-rose-900">AI validation summary</p>
                <Badge tone="rose">Exception</Badge>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-rose-800">
                {latestDocument?.reason || exceptionItem.reason}
              </p>
              <p className="mt-1.5 text-[11px] text-rose-600">
                Manual review is required. No automated acceptance or rejection was made.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">Uploaded document</h3>
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-10 text-center">
                <FileText aria-hidden="true" className="size-10 text-slate-400" />
                <p className="mt-2.5 font-mono text-xs font-bold text-slate-800">
                  {latestDocument ? latestDocument.fileName : "No uploaded document"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {latestDocument
                    ? `PDF · ${formatFileSize(latestDocument.sizeBytes)} · Uploaded ${formatDateTime(latestDocument.uploadedAt)}`
                    : "The item is waiting for an applicant upload."}
                </p>
                <p className="mt-2 max-w-sm text-[11px] text-slate-400">
                  Binary previews are not part of the approved Phase 5 contract; document metadata is shown.
                </p>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Record manual decision" />
          <CardBody>
            <p className="text-xs leading-relaxed text-slate-500">
              Choose whether the document satisfies the checklist requirement. A written reason is
              mandatory.
            </p>
            <div className="mt-4">
              <OfficerReviewPanel
                applicationId={application.id}
                checklistItem={exceptionItem}
                latestDocument={latestDocument}
                officerName={user.name}
                onReview={async (request) => {
                  const updated = await officerService.reviewChecklistException(
                    application.id,
                    exceptionItem.id,
                    request
                  );
                  await Promise.all([detail.reload(), assigned.reload()]);
                  return updated;
                }}
              />
            </div>
            <Alert tone="info" className="mt-4">
              Reviewing never changes the application stage. Stage transitions are performed by the
              Processing Team.
            </Alert>
          </CardBody>
        </Card>
      </div>

      <p className="mt-6 text-xs text-slate-500">
        <Link to="/officer" className="font-semibold text-brand-700 hover:underline">
          ← Back to officer workspace
        </Link>
      </p>
    </div>
  );
}
