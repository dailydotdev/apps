import {
  AD_ATTRIBUTION_COOKIE,
  CORE_X_EVENTS,
  saveAdAttribution,
  trackCoreNextVisit,
} from './coreAdEvents';

const HOUR_MS = 60 * 60 * 1000;
const now = Date.now();
const userCreated = (hoursAgo: number) => ({
  id: 'u1',
  email: 'dev@daily.dev',
  createdAt: new Date(now - hoursAgo * HOUR_MS).toISOString(),
});

beforeEach(() => {
  localStorage.clear();
  document.cookie = `${AD_ATTRIBUTION_COOKIE}=; max-age=0; path=/`;
});

describe('trackCoreNextVisit', () => {
  it('reports the next visit once, 2 hours after signup', () => {
    const trackEvent = jest.fn();

    trackCoreNextVisit(trackEvent, userCreated(3), now);
    trackCoreNextVisit(trackEvent, userCreated(3), now);

    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith(
      'NextVisit',
      { content_name: 'core' },
      {
        eventId: 'core-next-visit-u1',
        xEventId: CORE_X_EVENTS.nextVisit,
        email: 'dev@daily.dev',
        custom: true,
      },
    );
  });

  it('skips the signup session and accounts past the dedup window', () => {
    const trackEvent = jest.fn();

    trackCoreNextVisit(trackEvent, userCreated(1), now);
    trackCoreNextVisit(trackEvent, userCreated(50), now);

    expect(trackEvent).not.toHaveBeenCalled();
  });
});

describe('saveAdAttribution', () => {
  it('keeps the ad click ids of the landing visit', () => {
    saveAdAttribution({ fbclid: 'IwAR1', utm_source: 'meta' }, 5);

    expect(document.cookie).toContain(
      `${AD_ATTRIBUTION_COOKIE}=${encodeURIComponent(
        JSON.stringify({ fbclid: 'IwAR1', savedAt: 5 }),
      )}`,
    );
  });

  it('keeps the saved ids on a visit without them', () => {
    saveAdAttribution({ twclid: 'tw1' }, 5);
    saveAdAttribution({ utm_source: 'meta' }, 6);

    expect(document.cookie).toContain('tw1');
  });
});
