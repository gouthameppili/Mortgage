/*
 * Haven Phase 7 — NotFoundPage
 * Refined 404 screen in Haven banking style.
 */
import { Link } from "react-router-dom";
import Button from "../components/ui/Button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center animate-haven-fade">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-12 shadow-sm max-w-md w-full">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 font-mono text-xl font-bold mx-auto ring-1 ring-brand-200">
          404
        </span>
        <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900">
          This page does not exist
        </h1>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
          The address may have changed or the screen is not part of this portal workspace.
        </p>
        <div className="mt-6">
          <Link to="/">
            <Button variant="accent" className="w-full">Return to Haven Home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
