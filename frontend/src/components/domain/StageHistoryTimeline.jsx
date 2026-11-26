/*
 * Haven Phase 7 — StageHistoryTimeline
 * Refined vertical timeline showing previous → new stage transitions,
 * who changed it, and timestamps.
 */
import { STAGE_LABELS } from "../../constants/stages";
import { formatDateTime } from "../../utils/format";
import EmptyState from "../ui/EmptyState";
import { History, ArrowRight } from "lucide-react";

export default function StageHistoryTimeline({ items, emptyText }) {
  if (!items || items.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No stage history yet"
        description={emptyText || "Stage changes will appear here once the application moves."}
      />
    );
  }
  return (
    <ol className="relative space-y-5 border-l-2 border-slate-100 pl-6 ml-2">
      {items.map((entry) => (
        <li key={entry.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[1.95rem] top-1 size-3 rounded-full border-2 border-white bg-brand-600 ring-2 ring-brand-100"
          />
          <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900">
            {entry.previousStage ? (
              <>
                <span>{STAGE_LABELS[entry.previousStage]}</span>
                <ArrowRight className="size-3.5 text-slate-400 mx-0.5" />
                <span className="text-brand-700">{STAGE_LABELS[entry.newStage]}</span>
              </>
            ) : (
              <span className="text-brand-700">{STAGE_LABELS[entry.newStage]}</span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {formatDateTime(entry.changedAt)} · Recorded by{" "}
            <span className="font-medium text-slate-600">{entry.changedBy}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}
