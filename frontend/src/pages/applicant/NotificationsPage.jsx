/*
 * Haven Phase 7 — NotificationsPage
 * Notifications feed: Mark all as read button, clean Card wrapper, empty/error states.
 */
import { useState } from "react";
import { BellOff } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Button from "../../components/ui/Button";
import Card, { CardBody, CardHeader } from "../../components/ui/Card";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import { SkeletonList } from "../../components/ui/Loading";
import NotificationItem from "../../components/domain/NotificationItem";
import { notificationService } from "../../services/notificationService";
import { useAsyncResource } from "../../utils/useAsyncResource";
import { useNotifications } from "../../context/NotificationsContext";

export default function NotificationsPage() {
  const { refresh } = useNotifications();
  const [pendingId, setPendingId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const { data, loading, error, reload } = useAsyncResource(() =>
    notificationService.listNotifications()
  );

  async function handleMarkRead(notificationId) {
    setPendingId(notificationId);
    try {
      await notificationService.markNotificationRead(notificationId);
      await reload();
      await refresh();
    } finally {
      setPendingId(null);
    }
  }

  async function handleMarkAllRead() {
    if (!data) return;
    setMarkingAll(true);
    try {
      const unread = data.items.filter((entry) => !entry.isRead);
      for (const entry of unread) {
        await notificationService.markNotificationRead(entry.id);
      }
      await reload();
      await refresh();
    } finally {
      setMarkingAll(false);
    }
  }

  const unreadCount = data ? data.items.filter((entry) => !entry.isRead).length : 0;

  return (
    <div className="animate-haven-fade">
      <PageHeader
        eyebrow="Updates"
        title="Notifications"
        subtitle="Important updates about your mortgage application."
        actions={
          <Button
            variant="secondary"
            onClick={handleMarkAllRead}
            loading={markingAll}
            disabled={unreadCount === 0}
          >
            Mark all as read
          </Button>
        }
      />

      {loading ? (
        <SkeletonList rows={4} rowHeight="h-20" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} title="Notifications could not be loaded" />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title="No notifications yet"
          description="When the processing team moves your application to a new stage, an unread notification appears here."
        />
      ) : (
        <Card>
          <CardHeader title="Recent notifications" description="Applicant updates only" />
          <CardBody className="divide-y divide-slate-100 p-0">
            {data.items.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onMarkRead={handleMarkRead}
                markPending={pendingId === notification.id}
              />
            ))}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
