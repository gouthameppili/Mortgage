/*
 * Haven Phase 7 — Applicant Dashboard
 * Premium layout: date eyebrow, time-of-day greeting, metric cards,
 * application journey stepper, checklist preview, next-step guidance,
 * and the Ask Haven bar.
 */
import { Link } from "react-router-dom";
import { Check, Home, ListChecks, Plus, TrendingUp } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Button from "../../components/ui/Button";
import Card, { CardBody, CardHeader, KpiCard } from "../../components/ui/Card";
import ErrorState from "../../components/ui/ErrorState";
import EmptyState from "../../components/ui/EmptyState";
import Badge from "../../components/ui/Badge";
import { SkeletonList, SkeletonCard } from "../../components/ui/Loading";
import { ChecklistStatusBadge, RowIcon } from "../../components/domain/StatusBadges";
import { applicationService } from "../../services/applicationService";
import { useAsyncResource } from "../../utils/useAsyncResource";
import { useAuth } from "../../context/AuthContext";
import { formatPaise } from "../../utils/format";
import { STAGE_LABELS, stageIndex } from "../../constants/stages";
import { CHECKLIST_TYPE_LABELS } from "../../constants/documentTypes";

export function getTimeBasedGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

function greetingFor(hour) {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

function dateEyebrow() {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
    .format(new Date())
    .toUpperCase();
}

function pickPrimaryApplication(applications) {
  const active = applications.filter((a) => a.status === "ACTIVE");
  if (active.length > 0)
    return active.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
  const drafts = applications.filter((a) => a.status === "DRAFT");
  if (drafts.length > 0)
    return drafts.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
  return null;
}

function nextStepFor(application, checklist) {
  if (!application) {
    return {
      pill: null,
      heading: "Start your mortgage journey",
      copy: "Create your first application and upload the mandatory documents to begin.",
      cta: { label: "Start a new application", to: "/app/applications/new" },
    };
  }
  if (application.status === "DRAFT") {
    return {
      pill: { tone: "amber", label: "Draft" },
      heading: "Submit your draft application",
      copy: "Your application is still a draft. Submit it to generate the mandatory document checklist and enter Document Collection.",
      cta: { label: "Open draft application", to: `/app/applications/${application.id}` },
    };
  }
  const actionRequired = checklist.find((e) => e.status === "ACTION_REQUIRED");
  if (actionRequired) {
    return {
      pill: { tone: "amber", label: "Action needed" },
      heading: `Upload a clearer ${CHECKLIST_TYPE_LABELS[actionRequired.type]?.toLowerCase()}`,
      copy: actionRequired.reason ||
        "The latest upload did not pass validation. Upload a corrected document to continue.",
      cta: { label: "Upload corrected document", to: "/app/documents" },
    };
  }
  const exception = checklist.find((e) => e.status === "EXCEPTION");
  if (exception) {
    return {
      pill: { tone: "rose", label: "Under review" },
      heading: "Officer review in progress",
      copy: "One document could not be validated automatically and is waiting for officer review. You'll be notified once it is resolved.",
      cta: {
        label: "View application tracker",
        to: `/app/applications/${application.id}`,
      },
    };
  }
  const pending = checklist.find((e) => e.status === "PENDING");
  if (pending) {
    return {
      pill: { tone: "amber", label: "Action needed" },
      heading: `Upload your ${CHECKLIST_TYPE_LABELS[pending.type]?.toLowerCase()}`,
      copy: "This mandatory checklist item has no upload yet. Complete it to keep your application moving.",
      cta: { label: "Upload document", to: "/app/documents" },
    };
  }
  return {
    pill: null,
    heading: "All documents satisfied",
    copy: "Every mandatory checklist item is satisfied. The processing team handles the next stage transitions; you'll be notified of any movement.",
    cta: {
      label: "View application tracker",
      to: `/app/applications/${application.id}`,
    },
  };
}

const STAGE_SHORT = ["Submitted", "Collection", "Verification", "Valuation", "Assessment"];

export default function ApplicantDashboardPage() {
  const { user } = useAuth();
  const applications = useAsyncResource(() => applicationService.listMyApplications());
  const primaryId = applications.data
    ? pickPrimaryApplication(applications.data.items)?.id
    : null;
  const detail = useAsyncResource(
    () =>
      primaryId
        ? applicationService.getApplicationDetail(primaryId)
        : Promise.resolve(null),
    [primaryId]
  );

  const isDetailPending = primaryId && !detail.data && !detail.error;
  if (applications.loading || (primaryId && detail.loading && !detail.data) || isDetailPending) {
    return (
      <div className="space-y-5">
        <div className="mb-8 h-16 w-64 animate-pulse rounded-lg bg-slate-100" />
        <div className="grid gap-5 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
        <SkeletonList rows={3} rowHeight="h-24" />
      </div>
    );
  }
  if (applications.error) {
    return (
      <ErrorState error={applications.error} onRetry={applications.reload} />
    );
  }

  const items = applications.data.items;
  const application = items.length > 0 ? pickPrimaryApplication(items) : null;
  const checklist = detail.data ? detail.data.checklist : [];
  const currentIndex =
    application?.currentStage ? stageIndex(application.currentStage) : -1;
  const percent =
    application && application.status !== "DRAFT" && currentIndex >= 0
      ? Math.round(((currentIndex + 1) / 5) * 100)
      : 0;
  const notSatisfied = checklist.filter((e) => e.status !== "SATISFIED").length;
  const nextStep = nextStepFor(application, checklist);
  const firstName = user?.name ? user.name.split(/\s+/)[0] : "there";

  return (
    <div className="animate-haven-fade">
      <PageHeader
        eyebrow={dateEyebrow()}
        title={`${greetingFor(new Date().getHours())}, ${firstName}`}
        subtitle="Here's the latest update on your mortgage journey."
        actions={
          <Link
            to="/app/applications/new"
            aria-label="Start a new application"
            className="inline-flex items-center justify-center gap-2 rounded-lg font-medium tracking-tight transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] bg-brand-700 text-white hover:bg-brand-800 focus-visible:outline-brand-700 shadow-sm dark:bg-brand-600 dark:hover:bg-brand-500 h-9 px-4 text-sm"
          >
            <Plus aria-hidden="true" className="size-4 shrink-0" />
            Start a new application
          </Link>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={Home}
          title="No applications yet"
          description="Create your first mortgage application to see its live stage, document checklist and status here."
          action={
            <Link to="/app/applications/new">
              <Button icon={Plus} variant="accent">
                Start a new application
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* ── Metric cards ─────────────────────────────────── */}
          <div className="grid gap-5 md:grid-cols-3">
            {/* Application progress card */}
            <section
              aria-label="Your application progress"
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Application progress
              </p>
              <p className="mt-3 text-lg font-bold text-slate-900">
                {application.status === "DRAFT"
                  ? "Draft"
                  : STAGE_LABELS[application.currentStage]}
              </p>
              <p className="mt-0.5 font-mono text-[12px] text-slate-400">
                {application.id}
              </p>
              {application.status !== "DRAFT" ? (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px] font-medium">
                    <span className="text-slate-400">Overall journey</span>
                    <span className="font-semibold text-brand-600">
                      {percent}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all duration-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              ) : null}
            </section>

            <KpiCard
              label="Requested loan amount"
              value={formatPaise(application.requestedLoanAmountPaise)}
              footnote="For your selected property"
              icon={{
                bubble: "bg-slate-100",
                node: <TrendingUp className="size-4 text-slate-400" />,
              }}
            />

            <KpiCard
              label="Documents to action"
              value={
                <>
                  <span>{notSatisfied}</span>
                  <span className="ml-1.5 align-baseline text-xl font-normal text-slate-400">
                    of {checklist.length || 5}
                  </span>
                </>
              }
              footnote="Complete these to keep moving"
              accent={notSatisfied > 0 ? "amber" : "emerald"}
              icon={{
                bubble: notSatisfied > 0 ? "bg-amber-50" : "bg-emerald-50",
                node: (
                  <ListChecks
                    className={`size-4 ${notSatisfied > 0 ? "text-amber-500" : "text-emerald-500"}`}
                  />
                ),
              }}
            />
          </div>

          {/* ── Journey + checklist / next step ──────────────── */}
          <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
            <div className="space-y-5">
              {/* Application journey stepper */}
              <Card>
                <CardHeader
                  title="Application journey"
                  actions={
                    <Link
                      to={`/app/applications/${application.id}`}
                      className="text-[12px] font-medium text-brand-700 hover:underline"
                    >
                      Full tracker →
                    </Link>
                  }
                />
                <CardBody>
                  <ol className="flex justify-between">
                    {STAGE_SHORT.map((label, index) => {
                      const done = currentIndex >= 0 && index < currentIndex;
                      const current = index === currentIndex;
                      return (
                        <li
                          key={label}
                          className="flex flex-1 flex-col items-center text-center"
                        >
                          <span
                            aria-hidden="true"
                            className={`flex size-8 items-center justify-center rounded-full text-[11px] font-bold transition-all ${done
                              ? "bg-brand-600 text-white"
                              : current
                                ? "bg-slate-900 text-white ring-2 ring-brand-500 ring-offset-2"
                                : "bg-slate-100 text-slate-400 ring-1 ring-slate-200"
                              }`}
                          >
                            {done ? (
                              <Check className="size-4" strokeWidth={2.5} />
                            ) : (
                              index + 1
                            )}
                          </span>
                          <span
                            className={`mt-2 text-[11px] leading-snug ${current
                              ? "font-semibold text-slate-900"
                              : done
                                ? "font-medium text-slate-700"
                                : "font-medium text-slate-400"
                              }`}
                          >
                            {label}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </CardBody>
              </Card>

              {/* Document checklist preview */}
              <Card>
                <CardHeader
                  title="Document checklist"
                  actions={
                    <Link
                      to="/app/documents"
                      className="text-[12px] font-medium text-brand-700 hover:underline"
                    >
                      Manage all →
                    </Link>
                  }
                />
                <CardBody className="space-y-4">
                  {checklist.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      The checklist is generated when the application is
                      submitted.
                    </p>
                  ) : (
                    checklist.slice(0, 3).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <RowIcon
                            tone={
                              entry.status === "SATISFIED"
                                ? "emerald"
                                : entry.status === "EXCEPTION"
                                  ? "rose"
                                  : entry.status === "ACTION_REQUIRED"
                                    ? "amber"
                                    : "slate"
                            }
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {CHECKLIST_TYPE_LABELS[entry.type]}
                            </p>
                            <p className="truncate text-[12px] text-slate-400">
                              {entry.status === "PENDING"
                                ? "Not uploaded yet"
                                : entry.status === "ACTION_REQUIRED"
                                  ? "Needs a clearer copy"
                                  : entry.status === "EXCEPTION"
                                    ? "Awaiting officer review"
                                    : "Validated"}
                            </p>
                          </div>
                        </div>
                        <ChecklistStatusBadge status={entry.status} />
                      </div>
                    ))
                  )}
                </CardBody>
              </Card>
            </div>

            {/* Next step + Ask Haven */}
            <div className="space-y-5">
              <Card>
                <CardHeader
                  title="Next step"
                  actions={
                    nextStep.pill ? (
                      <Badge tone={nextStep.pill.tone}>{nextStep.pill.label}</Badge>
                    ) : null
                  }
                />
                <CardBody>
                  <h3 className="text-[15px] font-semibold text-slate-900">
                    {nextStep.heading}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-slate-500">
                    {nextStep.copy}
                  </p>
                  <Link to={nextStep.cta.to} className="mt-5 block">
                    <Button variant="accent" size="md" className="w-full">
                      {nextStep.cta.label}
                    </Button>
                  </Link>
                </CardBody>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
