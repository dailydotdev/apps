import { useAuthContext } from '../contexts/AuthContext';
import { useNotificationContext } from '../contexts/NotificationsContext';
import { gqlClient } from '../graphql/common';
import { UNREAD_NOTIFICATIONS_COUNT_QUERY } from '../graphql/notifications';
import { useStableCallback } from './useStableCallback';

// The badge alone, without the rest of boot.
export const useRefreshUnreadCount = (): (() => Promise<void>) => {
  const { isLoggedIn } = useAuthContext();
  const { setUnreadCount } = useNotificationContext();

  return useStableCallback(async () => {
    if (!isLoggedIn) {
      return;
    }

    try {
      const { unreadNotificationsCount } = await gqlClient.request<{
        unreadNotificationsCount: number | null;
      }>(UNREAD_NOTIFICATIONS_COUNT_QUERY);
      setUnreadCount(unreadNotificationsCount ?? 0);
    } catch {
      // The badge keeps its count until the next refresh.
    }
  });
};
