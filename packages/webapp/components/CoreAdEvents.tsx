import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { usePixelsContext } from '@dailydotdev/shared/src/contexts/PixelsContext';
import { GdprConsentKey } from '@dailydotdev/shared/src/hooks/useCookieBanner';
import { useConsentCookie } from '@dailydotdev/shared/src/hooks/useCookieConsent';
import { BOOT_QUERY_KEY } from '@dailydotdev/shared/src/contexts/common';
import type { Boot } from '@dailydotdev/shared/src/lib/boot';
import {
  saveAdAttribution,
  trackCoreNextVisit,
} from '@dailydotdev/shared/src/lib/coreAdEvents';

// Keeps the ad click ids of the landing visit for the signup that follows,
// and sends the next visit event of a new account
export const CoreAdEvents = (): null => {
  const { user, isAuthReady, isGdprCovered, visit } = useAuthContext();
  const queryClient = useQueryClient();
  const { cookieExists: acceptedMarketing } = useConsentCookie(
    GdprConsentKey.Marketing,
  );
  const { trackEvent } = usePixelsContext();
  const { query, isReady } = useRouter();
  const consent = !isGdprCovered || acceptedMarketing;

  useEffect(() => {
    if (isReady && isAuthReady && consent) {
      saveAdAttribution(query);
    }
  }, [isReady, isAuthReady, consent, query]);

  // A new boot response comes with a new visit
  useEffect(() => {
    const boot = queryClient.getQueryData<Boot>(BOOT_QUERY_KEY);
    if (user && consent && boot?.coreNextVisit) {
      trackCoreNextVisit(trackEvent, user);
    }
  }, [visit, user, consent, queryClient, trackEvent]);

  return null;
};
