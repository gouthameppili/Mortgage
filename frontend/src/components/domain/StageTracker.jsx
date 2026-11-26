/*
 * Haven Phase 7 — StageTracker
 * Five-stage responsive progress indicator.
 * Completed: brand filled circle with checkmark.
 * Current: slate-900 circle with brand ring.
 * Upcoming: slate-100 circle with slate-300 ring.
 * Connector bar: brand for completed, slate-100 for upcoming.
 */
import { Check } from "lucide-react";
import { APPLICATION_STAGES, STAGE_LABELS, stageIndex } from "../../constants/stages";

export default function StageTracker({ currentStage, note }) {
  const currentIndex = currentStage ? stageIndex(currentStage) : -1;

  return (
    <div>
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-5 sm:gap-0">
        {APPLICATION_STAGES.map((stage, index) => {
          const completed = currentIndex >= 0 && index < currentIndex;
          const current = index === currentIndex;

          return (
            <li key={stage} className="flex sm:flex-1 sm:flex-col sm:items-center">
              <div className="flex w-full items-center gap-3 sm:w-auto sm:flex-col sm:gap-2 sm:text-center">
                <span
                  aria-hidden="true"
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all ${
                    completed
                      ? "bg-brand-600 text-white"
                      : current
                        ? "bg-slate-900 text-white ring-2 ring-brand-500 ring-offset-2"
                        : "bg-slate-100 text-slate-400 ring-1 ring-slate-200"
                  }`}
                >
                  {completed ? <Check className="size-4" strokeWidth={2.5} /> : index + 1}
                </span>
                <span
                  aria-current={current ? "step" : undefined}
                  className={`text-xs leading-snug sm:max-w-[8.5rem] ${
                    current
                      ? "font-semibold text-slate-900"
                      : completed
                        ? "font-medium text-slate-700"
                        : "font-medium text-slate-400"
                  }`}
                >
                  {STAGE_LABELS[stage]}
                </span>
              </div>
              {index < APPLICATION_STAGES.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={`hidden sm:mt-2 sm:block sm:h-[3px] sm:w-full sm:rounded-full ${
                    completed ? "bg-brand-500" : "bg-slate-100"
                  }`}
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      {note ? <p className="mt-4 text-xs text-slate-400 italic">{note}</p> : null}
    </div>
  );
}
