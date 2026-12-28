import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { usePixelsContext } from '@dailydotdev/shared/src/contexts/PixelsContext';
import { GdprConsentKey } from '@dailydotdev/shared/src/hooks/useCookieBanner';
import { useConsentCookie } from '@dailydotdev/shared/src/hooks/useCookieConsent';
import { useAdTrackingAllowed } from '@dailydotdev/shared/src/hooks/useAdTrackingAllowed';
import { BOOT_QUERY_KEY } from '@dailydotdev/shared/src/contexts/common';
import type { Boot } from '@dailydotdev/shared/src/lib/boot';
import { saveAdAttribution } from '@dailydotdev/shared/src/lib/coreAdEvents';
import { trackBootAdEvents } from '@dailydotdev/shared/src/lib/bootAdEvents';

// Keeps the ad click ids of the landing visit for the signup that follows,
// and sends the browser copies of server ad events that boot returns
export const CoreAdEvents = (): null => {
  const { user, isAuthReady, isGdprCovered, visit } = useAuthContext();
  const queryClient = useQueryClient();
  const { cookieExists: acceptedMarketing } = useConsentCookie(
    GdprConsentKey.Marketing,
  );
  const { trackEvent } = usePixelsContext();
  const { query, isReady } = useRouter();
  const isTrackingAllowed = useAdTrackingAllowed();
  const consent = isTrackingAllowed && (!isGdprCovered || acceptedMarketing);

  useEffect(() => {
    if (isReady && isAuthReady && consent) {
      saveAdAttribution(query);
    }
  }, [isReady, isAuthReady, consent, query]);

  // A new boot response comes with a new visit
  useEffect(() => {
    const boot = queryClient.getQueryData<Boot>(BOOT_QUERY_KEY);
    if (user && consent && boot?.adEvents?.length) {
      trackBootAdEvents(trackEvent, boot.adEvents, user.email);
    }
  }, [visit, user, consent, queryClient, trackEvent]);

  return null;
};
