/*
 * Haven Phase 7 — ProcessorWorklistPage
 * Processing Queue: 3 KPI cards, searchable active applications table,
 * permitted next-step transition CTAs or Blocked indicators.
 */
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ListChecks, Search } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardBody, KpiCard } from "../../components/ui/Card";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import { SkeletonList } from "../../components/ui/Loading";
import { Input } from "../../components/ui/Fields";
import { StageBadge } from "../../components/domain/StatusBadges";
import { processorService } from "../../services/processorService";
import { useAsyncResource } from "../../utils/useAsyncResource";

function nextActionFor(application) {
  switch (application.currentStage) {
    case "DOCUMENT_COLLECTION":
      return application.outstandingMandatoryCount === 0
        ? { label: "Move to Document Verification", permitted: true, cta: "Advance" }
        : { label: "Await checklist completion", permitted: false, cta: null };
    case "DOCUMENT_VERIFICATION":
      return { label: "Book valuation", permitted: true, cta: "Advance" };
    case "VALUATION_BOOKED":
      return { label: "Record valuation completed", permitted: true, cta: "Update" };
    case "READY_FOR_BANK_ASSESSMENT":
      return { label: "With the bank for assessment", permitted: false, cta: null };
    default:
      return { label: "—", permitted: false, cta: null };
  }
}

function computeRows(data) {
  if (!data) return { items: [], metrics: { active: 0, readyForVerification: 0, valuationUpdates: 0 } };
  const items = data.items || [];
  return {
    items,
    metrics: {
      active: items.length,
      readyForVerification: items.filter(
        (entry) =>
          entry.currentStage === "DOCUMENT_COLLECTION" && entry.outstandingMandatoryCount === 0
      ).length,
      valuationUpdates: items.filter((entry) => entry.currentStage === "VALUATION_BOOKED").length,
    },
  };
}

export default function ProcessorWorklistPage() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  const { data, loading, error, reload } = useAsyncResource(() =>
    processorService.listActiveApplications()
  );

  const rows = useMemo(() => computeRows(data), [data]);
  const metrics = rows.metrics;

  const filteredItems = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows.items;
    return rows.items.filter((app) => (
      (app.id && app.id.toLowerCase().includes(needle)) ||
      (app.applicantName && app.applicantName.toLowerCase().includes(needle)) ||
      (app.applicantEmail && app.applicantEmail.toLowerCase().includes(needle))
    ));
  }, [rows.items, query]);

  return (
    <div className="animate-haven-fade">
      <PageHeader
        eyebrow="Bank operations"
        title="Processing queue"
        subtitle="Manage eligible stage transitions across active mortgage applications."
        actions={<Badge tone="purple">Processing Team</Badge>}
      />

      {loading ? (
        <SkeletonList rows={4} rowHeight="h-24" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} title="The processing queue could not be loaded" />
      ) : rows.items.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No active applications"
          description="Applications appear here once applicants submit them."
        />
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-3">
            <KpiCard
              label="Active applications"
              value={metrics.active}
              footnote="Across all current stages"
            />
            <KpiCard
              label="Ready for verification"
              value={metrics.readyForVerification}
              accent="emerald"
              footnote="All mandatory documents satisfied"
            />
            <KpiCard
              label="Valuation updates"
              value={metrics.valuationUpdates}
              accent={metrics.valuationUpdates > 0 ? "indigo" : "slate"}
              footnote="Awaiting booking or completion update"
            />
          </div>

          <Card className="mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-100 px-6 pb-4 pt-6">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                <h2 className="text-[15px] font-semibold text-slate-900">
                  Applications requiring processing
                </h2>
                <p className="text-xs font-medium text-slate-400">
                  Active applications · no processor assignment in MVP
                </p>
              </div>
            </div>

            {/* Application Search bar — matches Officer workspace styling */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-3 bg-slate-50/50">
              <div className="relative min-w-[14rem] flex-1 sm:max-w-xs">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  type="search"
                  aria-label="Search applications by ID, applicant name, or email"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by ID, applicant name, or email..."
                  className="py-1.5 pl-9 text-xs"
                />
              </div>
              {query.trim() ? (
                <p className="text-xs text-slate-500">
                  Showing {filteredItems.length} of {rows.items.length} application{rows.items.length === 1 ? "" : "s"}
                </p>
              ) : null}
            </div>

            <CardBody className="p-0">
              {filteredItems.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={Search}
                    title="No matching applications"
                    description={`No active applications match "${query.trim()}". Check the application ID, applicant name, or email address.`}
                  />
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {filteredItems.map((application) => {
                    const action = nextActionFor(application);
                    return (
                      <li
                        key={application.id}
                        className="grid grid-cols-1 items-center gap-3 px-6 py-4.5 sm:grid-cols-[minmax(8rem,1fr)_minmax(8rem,1.1fr)_minmax(11rem,1.3fr)_minmax(8rem,1fr)_minmax(11rem,1.3fr)_auto] hover:bg-slate-50/60 transition-colors"
                      >
                        <p className="font-mono text-sm font-semibold text-slate-900">
                          <Link
                            to={`/processor/applications/${application.id}`}
                            className="hover:text-purple-700 hover:underline"
                          >
                            {application.id}
                          </Link>
                        </p>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-800">{application.applicantName}</p>
                          {application.applicantEmail ? (
                            <p className="truncate text-xs text-slate-400">{application.applicantEmail}</p>
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <StageBadge stage={application.currentStage} />
                        </div>
                        <div>
                          <Badge tone={application.outstandingMandatoryCount === 0 ? "emerald" : "amber"}>
                            {5 - application.outstandingMandatoryCount} / 5 satisfied
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-700 font-medium">{action.label}</p>
                        <div className="sm:text-right flex items-center justify-end gap-2">
                          {action.permitted ? (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => navigate(`/processor/applications/${application.id}`)}
                            >
                              {action.cta} →
                            </Button>
                          ) : (
                            <>
                              <Badge tone="slate">Blocked</Badge>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => navigate(`/processor/applications/${application.id}`)}
                              >
                                Inspect
                              </Button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card className="mt-6 border-slate-200">
            <CardBody className="p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Transition controls
              </h2>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                The backend validates every stage transition. Processing users cannot bypass
                checklist requirements, make underwriting decisions, approve loans or disburse
                funds.
              </p>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}
