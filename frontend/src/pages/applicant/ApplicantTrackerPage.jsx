import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Flag, Plus } from "lucide-react";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import { SkeletonList } from "../../components/ui/Loading";
import { applicationService } from "../../services/applicationService";

export default function ApplicantTrackerPage() {
  const [targetId, setTargetId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    applicationService
      .listMyApplications()
      .then((res) => {
        if (!active) return;
        const apps = res?.items || [];
        const primary = apps.find((a) => a.status === "ACTIVE") || apps[0];
        if (primary) {
          setTargetId(primary.id);
        } else {
          setTargetId("none");
        }
      })
      .catch((err) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="p-8">
        <SkeletonList count={3} />
      </div>
    );
  }

  if (error) {
    return <ErrorState error={error} onRetry={() => window.location.reload()} />;
  }

  if (targetId && targetId !== "none") {
    return <Navigate to={`/app/applications/${targetId}`} replace />;
  }

  return (
    <div className="animate-haven-fade p-6">
      <EmptyState
        icon={Flag}
        title="No active application to track"
        description="Submit a new mortgage application to follow its 6-stage journey, upload documents, and track approval progress here."
        action={
          <Link to="/app/applications/new">
            <Button icon={Plus} variant="accent">
              Start new application
            </Button>
          </Link>
        }
      />
    </div>
  );
}

