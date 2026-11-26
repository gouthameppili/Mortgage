/*
 * Haven Phase 7 — NotificationItem
 * Refined notification row with semantic icon bubble, clean meta,
 * body copy, and mark-read button.
 */
import { Bell, Check, FileText, TriangleAlert } from "lucide-react";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { formatDateTime } from "../../utils/format";

export default function NotificationItem({ notification, onMarkRead, markPending = false }) {
  const isNew = !notification.isRead;
  const Icon = isNew ? TriangleAlert : notification.type === "STAGE_CHANGED" ? Bell : Check;

  const iconBubble = isNew
    ? { bg: "bg-amber-50", text: "text-amber-600" }
    : notification.type === "STAGE_CHANGED"
      ? { bg: "bg-brand-50", text: "text-brand-600" }
      : { bg: "bg-emerald-50", text: "text-emerald-600" };

  return (
    <li className="flex flex-wrap items-start justify-between gap-4 px-6 py-5 transition-colors hover:bg-slate-50/50">
      <div className="flex min-w-0 items-start gap-3.5">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg ${iconBubble.bg}`}
        >
          <Icon className={`size-4.5 ${iconBubble.text}`} strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{notification.title}</p>
          <p className="mt-0.5 text-xs font-medium text-slate-400">
            {formatDateTime(notification.createdAt).split(",")[0]} ·{" "}
            <span className="font-mono">{notification.applicationId}</span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">{notification.message}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        <Badge tone={isNew ? "amber" : "slate"}>{isNew ? "New" : "Read"}</Badge>
        {isNew ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onMarkRead(notification.id)}
            loading={markPending}
          >
            Mark as read
          </Button>
        ) : (
          <FileText aria-hidden="true" className="hidden size-4 text-slate-300" />
        )}
      </div>
    </li>
  );
}
