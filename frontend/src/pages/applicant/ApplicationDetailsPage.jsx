/*
 * Haven Phase 7 — ApplicationDetailsPage
 * Detailed application view: Property information, Application summary,
 * and Recent application activity timeline.
 */
import { Link, useParams } from "react-router-dom";
import { Check, FileText, TriangleAlert } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardBody, CardHeader } from "../../components/ui/Card";
import ErrorState from "../../components/ui/ErrorState";
import { SkeletonList } from "../../components/ui/Loading";
import { ApplicationStatusBadge } from "../../components/domain/StatusBadges";
import { applicationService } from "../../services/applicationService";
import { documentService } from "../../services/documentService";
import { useAsyncResource } from "../../utils/useAsyncResource";
import { formatDateTime, formatPaise } from "../../utils/format";
import { STAGE_LABELS } from "../../constants/stages";
import { CHECKLIST_TYPE_LABELS, PROPERTY_TYPE_LABELS } from "../../constants/documentTypes";

function DetailCell({ label, value, valueClass = "" }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-1 text-sm font-semibold text-slate-900 ${valueClass}`}>{value}</p>
    </div>
  );
}

export default function ApplicationDetailsPage() {
  const { applicationId } = useParams();
  const detail = useAsyncResource(
    () => applicationService.getApplicationDetail(applicationId),
    [applicationId]
  );
  const history = useAsyncResource(
    () => applicationService.getStageHistory(applicationId),
    [applicationId]
  );
  const documents = useAsyncResource(
    () => documentService.listApplicationDocuments(applicationId),
    [applicationId]
  );

  if (detail.loading || history.loading || documents.loading) {
    return (
      <div className="space-y-5">
        <SkeletonList rows={2} rowHeight="h-28" />
        <SkeletonList rows={3} rowHeight="h-24" />
      </div>
    );
  }
  if (detail.error) return <ErrorState error={detail.error} onRetry={detail.reload} />;

  const application = detail.data;
  const historyItems = history.data?.items || [];
  const documentItems = documents.data?.items || [];
  const typeLabelsByItemId = new Map(
    application.checklist.map((entry) => [entry.id, CHECKLIST_TYPE_LABELS[entry.type]])
  );

  const events = [
    ...historyItems.map((entry) => ({
      id: entry.id,
      at: entry.changedAt,
      icon: { bg: "bg-emerald-50", text: "text-emerald-600", Icon: Check },
      title: entry.previousStage
        ? `Application moved to ${STAGE_LABELS[entry.newStage]}`
        : "Application submitted",
      sub: `${formatDateTime(entry.changedAt)} · ${entry.previousStage ? "Stage recorded" : "Checklist generated"}`,
    })),
    ...documentItems.map((document) => {
      const alert = document.validationResult === "REJECTED" || document.validationResult === "EXCEPTION";
      const label = typeLabelsByItemId.get(document.checklistItemId) || "Document";
      return {
        id: document.id,
        at: document.uploadedAt,
        icon: alert
          ? { bg: "bg-rose-50", text: "text-rose-600", Icon: TriangleAlert }
          : { bg: "bg-slate-100", text: "text-slate-500", Icon: FileText },
        title: alert ? `${label} requires attention` : `${label} uploaded`,
        sub: `${formatDateTime(document.uploadedAt)} · ${document.fileName}`,
      };
    }),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));

  return (
    <div className="animate-haven-fade">
      <PageHeader
        eyebrow="Application overview"
        title="Application details"
        subtitle="Review the information submitted with your mortgage application."
        actions={
          <div className="flex items-center gap-3">
            <Link
              to={`/app/applications/${application.id}`}
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              ← Back to tracker
            </Link>
            <ApplicationStatusBadge status={application.status} />
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader
            title="Property information"
            actions={
              <Link
                to={`/app/applications/${application.id}`}
                className="text-xs font-semibold text-brand-700 hover:underline"
              >
                View tracker
              </Link>
            }
          />
          <CardBody>
            <div className="grid gap-6 sm:grid-cols-2">
              <DetailCell
                label="Property type"
                value={PROPERTY_TYPE_LABELS[application.propertyType] || application.propertyType}
              />
              <DetailCell label="Property address" value={application.propertyAddress} />
              <DetailCell
                label="Estimated property value"
                value={formatPaise(application.estimatedPropertyValuePaise)}
                valueClass="text-base text-brand-700 font-mono"
              />
              <DetailCell
                label="Requested loan amount"
                value={formatPaise(application.requestedLoanAmountPaise)}
                valueClass="text-base text-brand-700 font-mono"
              />
              {application.valuationDate ? (
                <DetailCell
                  label="Valuation date"
                  value={formatDateTime(application.valuationDate)}
                />
              ) : null}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Application summary" />
          <CardBody className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Application ID</p>
              <p className="font-mono text-sm font-bold text-slate-900">{application.id}</p>
            </div>
            <div className="border-t border-slate-100 pt-3" />
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Submitted on</p>
              <p className="text-xs font-semibold text-slate-900">
                {application.currentStage ? (
                  formatDateTime(application.createdAt)
                ) : (
                  "Not submitted"
                )}
              </p>
            </div>
            <div className="border-t border-slate-100 pt-3" />
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Current stage</p>
              <p className="text-xs font-bold text-brand-700">
                {application.currentStage ? STAGE_LABELS[application.currentStage] : "—"}
              </p>
            </div>
            <div className="border-t border-slate-100 pt-3" />
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Application status</p>
              <ApplicationStatusBadge status={application.status} />
            </div>
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Recent application activity"
          actions={
            <Link
              to={`/app/applications/${application.id}`}
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              View tracker →
            </Link>
          }
        />
        <CardBody className="space-y-4">
          {events.length === 0 ? (
            <p className="text-sm text-slate-400">No activity yet — submit the application to begin.</p>
          ) : (
            events.map((event) => {
              const EventIcon = event.icon.Icon;
              return (
                <div key={event.id} className="flex items-start gap-3.5 pb-2">
                  <span
                    aria-hidden="true"
                    className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${event.icon.bg}`}
                  >
                    <EventIcon className={`size-4 ${event.icon.text}`} strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{event.title}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{event.sub}</p>
                  </div>
                </div>
              );
            })
          )}
        </CardBody>
      </Card>
    </div>
  );
}
