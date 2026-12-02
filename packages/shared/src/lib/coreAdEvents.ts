import type { PixelsContextData } from '../contexts/PixelsContext';
import { storageWrapper } from './storageWrapper';
import { setCookie } from './cookie';

// The browser copies of the core ad events that daily-api sends from the
// server (src/common/coreAdEvents.ts). Both use the same event ids, so Meta
// and X count each conversion once. Paid campaigns for the core product
// optimize on the next visit: the first visit at least 2 hours after signup.

type TrackEvent = PixelsContextData['trackEvent'];

// Events defined with code in X Events Manager on pixel o6izs. "daily.dev
// next visit" was created 2026-12-02 for the core campaigns.
export const CORE_X_EVENTS = {
  signup: 'tw-o6izs-okoq6',
  nextVisit: 'tw-o6izs-rlk0i',
} as const;

const HOUR_MS = 60 * 60 * 1000;
// Matches NEXT_VISIT_MIN_MS in daily-api
export const NEXT_VISIT_MIN_HOURS = 2;
// The server sends the event up to 72 hours after signup, from any app. Meta
// dedupes a browser event against the server one within 48 hours, so the
// browser stays out after 48 hours: its copy is then never more than 46 hours
// after the server's.
export const NEXT_VISIT_BROWSER_MAX_HOURS = 48;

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
  createdAt?: string;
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
 * Called on every page load of a logged-in user. Sends the next visit once,
 * when the account is between 2 and 48 hours old.
 */
export const trackCoreNextVisit = (
  trackEvent: TrackEvent,
  user: CoreAdUser | undefined,
  now = Date.now(),
): void => {
  const createdAt = user?.createdAt ? new Date(user.createdAt).getTime() : 0;
  const age = now - createdAt;
  if (
    !user ||
    !createdAt ||
    age < NEXT_VISIT_MIN_HOURS * HOUR_MS ||
    age >= NEXT_VISIT_BROWSER_MAX_HOURS * HOUR_MS ||
    !markOnce(getNextVisitTrackedKey(user.id))
  ) {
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
    setCookie(
      AD_ATTRIBUTION_COOKIE,
      JSON.stringify({ fbclid, twclid, savedAt: now }),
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
