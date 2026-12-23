import { useEffect } from 'react';
import { useAuthContext } from '../../../contexts/AuthContext';
import { clearSavedScreen } from '../savedScreen';
import { closeDmTransports, isDmAvailable } from '../transport';

type UseMessagesEnabled = {
  isEnabled: boolean;
  // Signed in on a build without chat configured: pages redirect, an
  // anonymous visitor gets the sign-in wall instead.
  isGatedOut: boolean;
};

export const useMessagesEnabled = (): UseMessagesEnabled => {
  const { user, isAuthReady, isAuthReadyOrCached } = useAuthContext();
  // A session still valid from the last visit is enough to open messages, so
  // the saved inbox doesn't wait for boot.
  const isEnabled = isAuthReadyOrCached && !!user && isDmAvailable;

  // Every surface that can open a chat session renders this hook, so logging
  // out here ends the session instead of leaving the socket up.
  useEffect(() => {
    if (isAuthReady && !user) {
      closeDmTransports();
      clearSavedScreen();
    }
  }, [isAuthReady, user]);

  return {
    isEnabled,
    isGatedOut: isAuthReady && !!user && !isDmAvailable,
  };
};
