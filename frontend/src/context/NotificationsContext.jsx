import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { notificationService } from "../services/notificationService";
import { useAuth } from "./AuthContext";

const NotificationsContext = createContext(null);

export function NotificationsProvider({ children }) {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  const refresh = useCallback(async () => {
    if (!user || user.role !== "APPLICANT") {
      setUnreadCount(0);
      return;
    }
    try {
      const list = await notificationService.listNotifications(1, 100);
      setUnreadCount(list.items.filter((entry) => !entry.isRead).length);
    } catch {
      setUnreadCount(0);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const markAsRead = useCallback(
    async (notificationId) => {
      await notificationService.markNotificationRead(notificationId);
      await refresh();
    },
    [refresh]
  );

  const value = useMemo(() => ({ unreadCount, refresh, markAsRead }), [unreadCount, refresh, markAsRead]);

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error("useNotifications must be used inside NotificationsProvider");
  }
  return context;
}
