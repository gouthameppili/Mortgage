/*
 * Haven Phase 7 — My Applications Page
 * Premium table layout: application ID, property info, stage badge,
 * outstanding items pill, last updated, and action link.
 */
import { Link } from "react-router-dom";
import { Files, Plus } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Button from "../../components/ui/Button";
import Table from "../../components/ui/Table";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import { SkeletonList } from "../../components/ui/Loading";
import OutstandingPill from "../../components/domain/OutstandingPill";
import { ApplicationStatusBadge, StageBadge } from "../../components/domain/StatusBadges";
import { applicationService } from "../../services/applicationService";
import { useAsyncResource } from "../../utils/useAsyncResource";
import { formatDate } from "../../utils/format";
import { PROPERTY_TYPE_LABELS } from "../../constants/documentTypes";

export default function MyApplicationsPage() {
  const { data, loading, error, reload } = useAsyncResource(() =>
    applicationService.listMyApplications()
  );

  return (
    <div className="animate-haven-fade">
      <PageHeader
        eyebrow="Your mortgage journey"
        title="My Applications"
        subtitle="Track every mortgage application you have created, with its current stage and outstanding documents."
        actions={
          <Link to="/app/applications/new">
            <Button icon={Plus} variant="accent">
              New application
            </Button>
          </Link>
        }
      />

      {loading ? (
        <SkeletonList rows={4} rowHeight="h-20" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={Files}
          title="No applications yet"
          description="Create your first mortgage application to see its live stage, document checklist and status here."
          action={
            <Link to="/app/applications/new">
              <Button icon={Plus} variant="accent">
                New application
              </Button>
            </Link>
          }
        />
      ) : (
        <Table
          caption="Your mortgage applications"
          head={[
            { label: "Application" },
            { label: "Property" },
            { label: "Current stage" },
            { label: "Documents" },
            { label: "Last updated", className: "hidden md:table-cell" },
            { label: "Action", className: "text-right pr-6" },
          ]}
        >
          {data.items.map((application) => (
            <tr key={application.id} className="transition-colors hover:bg-slate-50/70">
              <td className="px-5 py-4 align-top">
                <p className="font-mono text-sm font-semibold text-slate-900">
                  <Link
                    to={`/app/applications/${application.id}`}
                    className="hover:text-brand-600 hover:underline"
                  >
                    {application.id}
                  </Link>
                </p>
                <div className="mt-1.5">
                  <ApplicationStatusBadge status={application.status} />
                </div>
              </td>
              <td className="max-w-[16rem] px-5 py-4 align-top">
                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                  {application.propertyAddress}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {PROPERTY_TYPE_LABELS[application.propertyType] || application.propertyType}
                </p>
              </td>
              <td className="px-5 py-4 align-top whitespace-nowrap">
                <StageBadge stage={application.currentStage} />
              </td>
              <td className="px-5 py-4 align-top whitespace-nowrap">
                <OutstandingPill count={application.outstandingMandatoryCount} />
                {application.needsAttention ? (
                  <p className="mt-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    Needs attention
                  </p>
                ) : null}
              </td>
              <td className="hidden px-5 py-4 align-top text-xs text-slate-400 md:table-cell">
                {formatDate(application.updatedAt)}
              </td>
              <td className="px-5 py-4 align-top text-right pr-6">
                <Link
                  to={`/app/applications/${application.id}`}
                  className="text-xs font-semibold text-brand-700 hover:text-brand-800 hover:underline"
                >
                  View details →
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
