/*
 * Haven Phase 7 — OfficerDashboardPage
 * Mortgage Officer Workspace: 3 KPI cards, attention filters,
 * searchable table of assigned applications, and officer responsibilities guidance.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, Search } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardBody, KpiCard } from "../../components/ui/Card";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import Badge from "../../components/ui/Badge";
import { SkeletonList } from "../../components/ui/Loading";
import { Input } from "../../components/ui/Fields";
import { ApplicationStatusBadge, StageBadge } from "../../components/domain/StatusBadges";
import { officerService } from "../../services/officerService";
import { useAsyncResource } from "../../utils/useAsyncResource";

function attentionPill(application) {
  if (application.exceptionCount > 0) {
    return (
      <Badge tone="rose">
        {application.exceptionCount} exception{application.exceptionCount === 1 ? "" : "s"}
      </Badge>
    );
  }
  const outstanding = application.outstandingMandatoryCount;
  if (application.needsAttention && outstanding > 0) {
    return <Badge tone="amber">{outstanding} item{outstanding === 1 ? "" : "s"}</Badge>;
  }
  return <Badge tone="emerald">Clear</Badge>;
}

export default function OfficerDashboardPage() {
  const { data, loading, error, reload } = useAsyncResource(() =>
    officerService.listAssignedApplications()
  );
  const [needsAttentionOnly, setNeedsAttentionOnly] = useState(false);
  const [query, setQuery] = useState("");

  const applicationIds = useMemo(
    () => (data ? data.items.map((entry) => entry.id) : []),
    [data]
  );

  const details = useAsyncResource(
    async () => {
      if (applicationIds.length === 0) return [];
      return Promise.all(
        applicationIds.map((id) => officerService.getAssignedApplicationDetail(id))
      );
    },
    [applicationIds.join(",")]
  );

  const rows = useMemo(() => {
    if (!data || !details.data || details.data.length !== applicationIds.length) return [];
    const byId = new Map(details.data.map((detailEntry) => [detailEntry.id, detailEntry]));
    return data.items.map((summary) => {
      const detail = byId.get(summary.id);
      const checklist = detail ? detail.checklist : [];
      return {
        ...summary,
        checklist,
        satisfiedCount: checklist.filter((entry) => entry.status === "SATISFIED").length,
        exceptionCount: checklist.filter((entry) => entry.status === "EXCEPTION").length,
      };
    });
  }, [data, details.data]);

  const metrics = useMemo(
    () => ({
      assigned: rows.length,
      needsAttention: rows.filter((entry) => entry.needsAttention).length,
      exceptions: rows.reduce((sum, entry) => sum + entry.exceptionCount, 0),
    }),
    [rows]
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((application) => {
      if (needsAttentionOnly && !application.needsAttention) return false;
      if (!needle) return true;
      return (
        application.id.toLowerCase().includes(needle) ||
        application.applicantName.toLowerCase().includes(needle) ||
        (application.applicantEmail && application.applicantEmail.toLowerCase().includes(needle))
      );
    });
  }, [rows, needsAttentionOnly, query]);

  if (loading || (data && data.items.length > 0 && !details.error && (!details.data || details.data.length !== applicationIds.length))) {
    return (
      <div className="space-y-6 animate-haven-fade">
        <PageHeader
          eyebrow="Mortgage operations"
          title="Officer workspace"
          subtitle="Review assigned applications and resolve document exceptions."
        />
        <SkeletonList rows={5} rowHeight="h-20" />
      </div>
    );
  }
  if (error) {
    return <ErrorState error={error} onRetry={reload} title="Assigned applications could not be loaded" />;
  }
  if (details.error) {
    return (
      <ErrorState
        error={details.error}
        onRetry={details.reload}
        title="Application details could not be loaded"
      />
    );
  }

  return (
    <div className="animate-haven-fade">
      <PageHeader
        eyebrow="Mortgage operations"
        title="Officer workspace"
        subtitle="Review assigned applications and resolve document exceptions."
        actions={<Badge tone="indigo">Officer View</Badge>}
      />

      {data.items.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No applications assigned to you"
          description="When the processing team assigns new applications to you, they appear here."
        />
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-3">
            <KpiCard
              label="Assigned applications"
              value={metrics.assigned}
              footnote="Currently assigned to you"
            />
            <KpiCard
              label="Needs attention"
              value={metrics.needsAttention}
              accent={metrics.needsAttention > 0 ? "amber" : "slate"}
              footnote="Action required or exception"
            />
            <KpiCard
              label="Exceptions to review"
              value={metrics.exceptions}
              accent={metrics.exceptions > 0 ? "rose" : "slate"}
              footnote="Manual review required"
            />
          </div>

          <Card className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-100 px-6 pb-4 pt-6">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                <h2 className="text-[15px] font-semibold text-slate-900">Assigned applications</h2>
                <p className="text-xs font-medium text-slate-400">Showing your assigned cases</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-6 py-3 bg-slate-50/50">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={needsAttentionOnly}
                  onChange={(event) => setNeedsAttentionOnly(event.target.checked)}
                  className="size-4 rounded accent-indigo-600"
                />
                Needs attention only
              </label>
              <div className="relative min-w-[14rem] flex-1 sm:max-w-xs">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  type="search"
                  aria-label="Search by application ID, applicant name, or email"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by ID, applicant name, or email..."
                  className="py-1.5 pl-9 text-xs"
                />
              </div>
            </div>
            <CardBody className="p-0">
              {filtered.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={ClipboardList}
                    title="No matching applications"
                    description={
                      needsAttentionOnly
                        ? "None of your assigned applications currently needs attention."
                        : "No application matches your search."
                    }
                  />
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {filtered.map((application) => (
                    <li
                      key={application.id}
                      className="grid grid-cols-1 items-center gap-3 px-6 py-4.5 sm:grid-cols-[minmax(8rem,1fr)_minmax(8rem,1.1fr)_minmax(11rem,1.3fr)_minmax(7rem,0.9fr)_minmax(7rem,0.9fr)_auto] hover:bg-slate-50/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-semibold text-slate-900">
                          <Link to={`/officer/applications/${application.id}`} className="hover:text-indigo-600 hover:underline">
                            {application.id}
                          </Link>
                        </p>
                        <div className="mt-1">
                          <ApplicationStatusBadge status={application.status} />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800">{application.applicantName}</p>
                        {application.applicantEmail ? (
                          <p className="truncate text-xs text-slate-400">{application.applicantEmail}</p>
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <StageBadge stage={application.currentStage} />
                      </div>
                      <p className="font-mono text-xs font-medium text-slate-600">
                        {application.satisfiedCount} / {application.checklist.length} satisfied
                      </p>
                      <div>{attentionPill(application)}</div>
                      <div className="sm:text-right">
                        <Link
                          to={`/officer/applications/${application.id}`}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                        >
                          Review →
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card className="mt-6 border-slate-200">
            <CardBody className="p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Officer responsibilities
              </h2>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Inspect document validation results and manually resolve EXCEPTION items with a
                written reason. Clear AI REJECTED outcomes are not eligible for officer override.
              </p>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}
