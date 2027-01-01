import type { ReactElement, ReactNode } from 'react';
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Client } from 'graphql-ws';
import { requestIdleCallback } from '../lib/idleCallback';
import ProgressiveEnhancementContext from './ProgressiveEnhancementContext';
import AuthContext from './AuthContext';
import { useRefreshUnreadCount } from '../hooks/useRefreshUnreadCount';
import { isIOSNative } from '../lib/func';

// A token this close to its end may not last until the server reads it.
const TOKEN_MARGIN = 10 * 1000;

export interface SubscriptionContextData {
  subscriptionClient: Client;
  connected: boolean;
}

const SubscriptionContext = React.createContext<SubscriptionContextData>({
  subscriptionClient: null,
  connected: false,
});
export default SubscriptionContext;

export type SubscriptionContextProviderProps = {
  children?: ReactNode;
};

export const SubscriptionContextProvider = ({
  children,
}: SubscriptionContextProviderProps): ReactElement => {
  const { windowLoaded } = useContext(ProgressiveEnhancementContext);
  const { tokenRefreshed, accessToken, refetchBoot, isAndroidApp } =
    useContext(AuthContext);
  const refreshUnreadCount = useRefreshUnreadCount();
  const authRef = useRef({ accessToken, refetchBoot });

  useEffect(() => {
    authRef.current = { accessToken, refetchBoot };
  }, [accessToken, refetchBoot]);

  const [connected, setConnected] = useState(false);
  const [subscriptionClient, setSubscriptionClient] = useState<Client>(null);

  useEffect(() => {
    if (windowLoaded && tokenRefreshed && !subscriptionClient) {
      requestIdleCallback(() => {
        import(
          /* webpackChunkName: "subscriptions" */ '../graphql/subscriptions'
        ).then(({ createSubscriptionClient }) => {
          const client = createSubscriptionClient({
            getToken: () => authRef.current.accessToken?.token,
            refreshToken: async () => {
              const { accessToken: current, refetchBoot: refetch } =
                authRef.current;
              if (
                !current ||
                new Date(current.expiresIn).getTime() >
                  Date.now() + TOKEN_MARGIN
              ) {
                return;
              }
              const boot = await refetch?.({ cancelRefetch: false });
              if (boot?.data?.accessToken) {
                authRef.current.accessToken = boot.data.accessToken;
              }
            },
          });
          let isReconnect = false;
          setSubscriptionClient(client);
          client.on('connected', () => {
            setConnected(true);
            // What arrived in between was not delivered.
            if (isReconnect) {
              refreshUnreadCount();
            }
            isReconnect = true;
          });
        });
      });
    }
  }, [windowLoaded, tokenRefreshed, subscriptionClient, refreshUnreadCount]);

  // The API sends no push to a connected member, so the apps let go of the
  // connection when they leave the screen. It comes back with the page.
  useEffect(() => {
    if (!subscriptionClient || !(isAndroidApp || isIOSNative())) {
      return undefined;
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        subscriptionClient.terminate();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [subscriptionClient, isAndroidApp]);

  const contextData = useMemo<SubscriptionContextData>(
    () => ({
      connected,
      subscriptionClient,
    }),
    [connected, subscriptionClient],
  );

  return (
    <SubscriptionContext.Provider value={contextData}>
      {children}
    </SubscriptionContext.Provider>
  );
};
