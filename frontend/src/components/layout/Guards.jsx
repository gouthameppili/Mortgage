/*
 * Haven Phase 7 — Route Guards & Access Restrictions
 */
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ROLES } from "../../constants/roles";
import { Spinner } from "../ui/Loading";
import Button from "../ui/Button";
import { ShieldAlert } from "lucide-react";

export function RequireRole({ role, children }) {
  const { user, restoring } = useAuth();
  const location = useLocation();

  if (restoring) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner className="size-8" label="Restoring session" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (role && user.role !== role) {
    return <ForbiddenPage />;
  }

  return children || <Outlet />;
}

export function PublicOnly({ children }) {
  const { user, restoring } = useAuth();

  if (restoring) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner className="size-8" label="Restoring session" />
      </div>
    );
  }

  if (user) {
    return <Navigate to={homeFor(user.role)} replace />;
  }
  return children;
}

export function homeFor(role) {
  switch (role) {
    case ROLES.APPLICANT:
      return "/app";
    case ROLES.OFFICER:
      return "/officer";
    case ROLES.PROCESSOR:
      return "/processor";
    default:
      return "/login";
  }
}

export function ForbiddenPage() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center animate-haven-fade">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-12 shadow-sm max-w-md w-full">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 mx-auto ring-1 ring-rose-200">
          <ShieldAlert className="size-7" strokeWidth={2} />
        </span>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-rose-600">
          403 — Forbidden
        </p>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900">
          This area belongs to another role
        </h1>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
          Your account does not have access to this screen. Role permissions are enforced by the
          backend; this page reflects that restriction.
        </p>
        <div className="mt-6">
          <Link to={homeFor(user?.role)}>
            <Button variant="secondary" className="w-full">Return to Workspace</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
