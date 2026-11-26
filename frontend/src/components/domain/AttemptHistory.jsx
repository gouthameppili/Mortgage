/*
 * Haven Phase 7 — AttemptHistory
 * Upload attempt log for a checklist item.
 */
import { formatDateTime } from "../../utils/format";
import { ValidationResultBadge } from "./StatusBadges";

export default function AttemptHistory({ documents }) {
  if (!documents || documents.length === 0) {
    return <p className="text-xs text-slate-400">No uploads yet for this item.</p>;
  }
  return (
    <ul className="space-y-2">
      {documents.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 transition-colors"
        >
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-800">{entry.fileName}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Uploaded {formatDateTime(entry.uploadedAt)}
            </p>
          </div>
          <ValidationResultBadge result={entry.validationResult} />
        </li>
      ))}
    </ul>
  );
}
