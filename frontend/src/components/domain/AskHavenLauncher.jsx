/*
 * Haven Phase 7 — AskHavenLauncher
 * Salesforce Agentforce-style floating agent launcher.
 * Integrates with CopilotPanel right-side drawer.
 */
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import CopilotPanel from "./CopilotPanel";
import { applicationService } from "../../services/applicationService";

export default function AskHavenLauncher({
  variant = "fab",
  applicationId = null,
  applicationLabel = null,
}) {
  const [open, setOpen] = useState(false);
  const [resolvedAppId, setResolvedAppId] = useState(
    () => applicationId || (typeof window !== "undefined" ? window.sessionStorage?.getItem("haven.activeAppId") : null)
  );
  const [resolvedLabel, setResolvedLabel] = useState(
    () => applicationLabel || (typeof window !== "undefined" ? window.sessionStorage?.getItem("haven.activeAppLabel") : null)
  );

  useEffect(() => {
    if (applicationId) {
      setResolvedAppId(applicationId);
      const label = applicationLabel || applicationId.slice(0, 8);
      setResolvedLabel(label);
      try {
        window.sessionStorage?.setItem("haven.activeAppId", applicationId);
        window.sessionStorage?.setItem("haven.activeAppLabel", label);
      } catch {}
      return;
    }
    let active = true;
    applicationService
      .listMyApplications()
      .then((res) => {
        if (!active) return;
        const items = res?.items || [];
        const primary = items.find((a) => a.status === "ACTIVE") || items[0];
        if (primary) {
          setResolvedAppId(primary.id);
          const label = primary.id.slice(0, 8);
          setResolvedLabel(label);
          try {
            window.sessionStorage?.setItem("haven.activeAppId", primary.id);
            window.sessionStorage?.setItem("haven.activeAppLabel", label);
          } catch {}
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applicationId, applicationLabel]);

  // Clean, premium Floating Action Button (original sleek styling)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ask Haven — Status Copilot"
        className="fixed bottom-6 right-6 z-40 inline-flex h-12 items-center gap-2.5 rounded-full border border-brand-400/30 bg-slate-900 dark:bg-brand-950 px-5 text-sm font-semibold text-white shadow-2xl shadow-slate-900/40 ring-1 ring-white/10 hover:bg-slate-800 dark:hover:bg-brand-900 hover:scale-105 active:scale-95 transition-all duration-200"
      >
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
        </span>
        <span className="flex size-6 items-center justify-center rounded-full bg-brand-600 text-white shadow-xs">
          <Sparkles aria-hidden="true" className="size-3.5" strokeWidth={2} />
        </span>
        <span>Ask Haven</span>
      </button>
      <CopilotPanel
        open={open}
        onClose={() => setOpen(false)}
        applicationId={resolvedAppId || applicationId}
        applicationLabel={resolvedLabel || applicationLabel}
      />
    </>
  );
}
