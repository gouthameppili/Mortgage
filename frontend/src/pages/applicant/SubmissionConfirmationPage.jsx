/*
 * Haven Phase 7 — SubmissionConfirmationPage
 * Premium confirmation view after application submission.
 */
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import Card, { CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import { SkeletonList } from "../../components/ui/Loading";
import StageTracker from "../../components/domain/StageTracker";
import { applicationService } from "../../services/applicationService";
import { useAsyncResource } from "../../utils/useAsyncResource";

export default function SubmissionConfirmationPage() {
  const { applicationId } = useParams();
  const { data, loading, error, reload } = useAsyncResource(
    () => applicationService.getApplicationDetail(applicationId),
    [applicationId]
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <SkeletonList rows={3} rowHeight="h-28" />
      </div>
    );
  }
  if (error) return <ErrorState error={error} onRetry={reload} />;

  return (
    <div className="mx-auto max-w-2xl animate-haven-fade">
      <Card>
        <CardBody className="p-8 text-center sm:p-10">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
            <CheckCircle2 aria-hidden="true" className="size-8" strokeWidth={2} />
          </span>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-widest text-brand-600">
            APPLICATION SUBMITTED
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Application {data.id} submitted
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 leading-relaxed">
            Your application is now ACTIVE and has entered Document Collection. The five mandatory
            document checklist items were generated and a mortgage officer was assigned
            automatically.
          </p>

          <div className="mx-auto mt-8 max-w-xl text-left rounded-xl border border-slate-100 bg-slate-50/50 p-6">
            <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Current progress
            </p>
            <StageTracker currentStage={data.currentStage} />
          </div>

          <dl className="mx-auto mt-6 grid max-w-xl gap-4 text-left text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-white p-4">
              <dt className="text-xs font-medium text-slate-400">Checklist generated</dt>
              <dd className="mt-1 font-semibold text-slate-800">5 mandatory items, all PENDING</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-white p-4">
              <dt className="text-xs font-medium text-slate-400">Outstanding documents</dt>
              <dd className="mt-1 font-semibold text-brand-700 font-mono">
                {data.outstandingMandatoryCount}
              </dd>
            </div>
          </dl>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to={`/app/applications/${data.id}`}>
              <Button variant="accent">Open application tracker</Button>
            </Link>
            <Link to="/app">
              <Button variant="secondary" icon={ArrowLeft}>
                Back to my applications
              </Button>
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
