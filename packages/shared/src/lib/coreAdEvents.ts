import type { PixelsContextData } from '../contexts/PixelsContext';
import { storageWrapper } from './storageWrapper';
import { getCookies, setCookie } from './cookie';

// The browser copies of the core ad events that daily-api sends from the
// server (src/common/coreAdEvents.ts). Both use the same event ids, so Meta
// and X count each conversion once. Paid campaigns for the core product
// optimize on the next visit: the first visit at least 2 hours after signup,
// which the server decides and flags on the boot response of that visit.

type TrackEvent = PixelsContextData['trackEvent'];

// Events defined with code in X Events Manager on pixel o6izs. "daily.dev
// next visit" was created 2026-12-02 for the core campaigns.
export const CORE_X_EVENTS = {
  signup: 'tw-o6izs-okoq6',
  nextVisit: 'tw-o6izs-rlk0i',
} as const;

export const getCoreSignupEventId = (userId: string): string =>
  `core-signup-${userId}`;
export const getCoreNextVisitEventId = (userId: string): string =>
  `core-next-visit-${userId}`;
export const getNextVisitTrackedKey = (userId: string): string =>
  `core_next_visit_tracked:${userId}`;

// Marks a key so an event fires once per browser; false when it already had
const markOnce = (key: string): boolean => {
  try {
    if (storageWrapper.getItem(key)) {
      return false;
    }

    storageWrapper.setItem(key, '1');
    return true;
  } catch {
    // Storage blocked: the server event still counts
    return false;
  }
};

interface CoreAdUser {
  id: string;
  email?: string;
}

export const trackCoreSignup = (
  trackEvent: TrackEvent,
  { id, email }: CoreAdUser,
): void => {
  trackEvent(
    'CompleteRegistration',
    { content_name: 'core' },
    {
      eventId: getCoreSignupEventId(id),
      xEventId: CORE_X_EVENTS.signup,
      email,
    },
  );
};

/**
 * Called when the boot response flags the next visit. Sends it once per
 * browser, as the flag stays on the cached boot data until the next refetch.
 */
export const trackCoreNextVisit = (
  trackEvent: TrackEvent,
  user: CoreAdUser,
): void => {
  if (!markOnce(getNextVisitTrackedKey(user.id))) {
    return;
  }

  trackEvent(
    'NextVisit',
    { content_name: 'core' },
    {
      eventId: getCoreNextVisitEventId(user.id),
      xEventId: CORE_X_EVENTS.nextVisit,
      email: user.email,
      custom: true,
    },
  );
};

// daily-api reads it at signup, for the server events of users whose browser
// has no Meta cookie, such as those blocking the pixel
export const AD_ATTRIBUTION_COOKIE = 'ad_attribution';
const AD_ATTRIBUTION_MAX_AGE = 7 * 24 * 60 * 60;
const CLICK_ID_MAX_LENGTH = 500;

const firstString = (value: unknown): string | undefined => {
  if (Array.isArray(value)) {
    return firstString(value[0]);
  }

  return typeof value === 'string' && value.trim()
    ? value.trim().slice(0, CLICK_ID_MAX_LENGTH)
    : undefined;
};

const parseAdAttribution = (
  value?: string,
): { fbclid?: string; twclid?: string } | undefined => {
  try {
    const parsed = JSON.parse(value ?? 'null');
    return {
      fbclid: firstString(parsed?.fbclid),
      twclid: firstString(parsed?.twclid),
    };
  } catch {
    return undefined;
  }
};

/**
 * Keeps the ad click ids of a landing visit in a cookie on .daily.dev, so the
 * signup that follows, even after redirects that drop the query, can be
 * matched to the ad.
 */
export const saveAdAttribution = (
  query: Record<string, unknown>,
  now = Date.now(),
): void => {
  const fbclid = firstString(query.fbclid);
  const twclid = firstString(query.twclid);
  if (!fbclid && !twclid) {
    return;
  }

  try {
    // An ad click from one platform keeps the other platform's earlier one
    const saved = parseAdAttribution(
      getCookies([AD_ATTRIBUTION_COOKIE])?.[AD_ATTRIBUTION_COOKIE],
    );
    setCookie(
      AD_ATTRIBUTION_COOKIE,
      JSON.stringify({
        fbclid: fbclid ?? saved?.fbclid,
        twclid: twclid ?? saved?.twclid,
        savedAt: now,
      }),
      {
        domain: process.env.NEXT_PUBLIC_DOMAIN,
        path: '/',
        sameSite: 'lax',
        maxAge: AD_ATTRIBUTION_MAX_AGE,
      },
    );
  } catch {
    // Not in a browser
  }
};
