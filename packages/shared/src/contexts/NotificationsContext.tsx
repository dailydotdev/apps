import type { ReactElement, ReactNode } from 'react';
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export interface NotificationsContextData {
  unreadCount: number;
  isNotificationsReady?: boolean;
  setUnreadCount: (value: number) => void;
  clearUnreadCount: () => void;
  incrementUnreadCount: (value?: number) => void;
}

const NotificationsContext = React.createContext<NotificationsContextData>(
  null as unknown as NotificationsContextData,
);

export default NotificationsContext;

export interface NotificationsContextProviderProps {
  children: ReactNode;
  unreadCount?: number;
  isNotificationsReady?: boolean;
  onUpdateUnreadCount?: (unreadCount: number) => void;
}

export const NotificationsContextProvider = ({
  children,
  isNotificationsReady,
  onUpdateUnreadCount,
  unreadCount = 0,
}: NotificationsContextProviderProps): ReactElement => {
  const [currentUnreadCount, setCurrentUnreadCount] = useState(unreadCount);

  useEffect(() => {
    setCurrentUnreadCount(unreadCount);
  }, [unreadCount]);

  const setUnreadCount = useCallback(
    (value: number) => {
      setCurrentUnreadCount(value);
      onUpdateUnreadCount?.(value);
    },
    [onUpdateUnreadCount],
  );

  const clearUnreadCount = useCallback(
    () => setUnreadCount(0),
    [setUnreadCount],
  );

  const incrementUnreadCount = useCallback(
    (value = 1) => setUnreadCount(currentUnreadCount + value),
    [currentUnreadCount, setUnreadCount],
  );

  const data = useMemo<NotificationsContextData>(
    () => ({
      isNotificationsReady,
      unreadCount: currentUnreadCount,
      setUnreadCount,
      clearUnreadCount,
      incrementUnreadCount,
    }),
    [
      isNotificationsReady,
      currentUnreadCount,
      setUnreadCount,
      clearUnreadCount,
      incrementUnreadCount,
    ],
  );

  return (
    <NotificationsContext.Provider value={data}>
      {children}
    </NotificationsContext.Provider>
  );
};

export const useNotificationContext = (): NotificationsContextData =>
  useContext(NotificationsContext);
