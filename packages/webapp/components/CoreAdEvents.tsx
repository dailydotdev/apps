import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { usePixelsContext } from '@dailydotdev/shared/src/contexts/PixelsContext';
import { GdprConsentKey } from '@dailydotdev/shared/src/hooks/useCookieBanner';
import { useConsentCookie } from '@dailydotdev/shared/src/hooks/useCookieConsent';
import {
  saveAdAttribution,
  trackCoreNextVisit,
} from '@dailydotdev/shared/src/lib/coreAdEvents';

// Keeps the ad click ids of the landing visit for the signup that follows,
// and sends the next visit event of a new account
export const CoreAdEvents = (): null => {
  const { user, isAuthReady, isGdprCovered } = useAuthContext();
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

  useEffect(() => {
    if (isAuthReady) {
      trackCoreNextVisit(trackEvent, user);
    }
  }, [isAuthReady, user, trackEvent]);

  return null;
};
