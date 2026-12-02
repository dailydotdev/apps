import {
  AD_ATTRIBUTION_COOKIE,
  CORE_X_EVENTS,
  saveAdAttribution,
  trackCoreNextVisit,
} from './coreAdEvents';

const user = { id: 'u1', email: 'dev@daily.dev' };

beforeEach(() => {
  localStorage.clear();
  document.cookie = `${AD_ATTRIBUTION_COOKIE}=; max-age=0; path=/`;
});

describe('trackCoreNextVisit', () => {
  it('reports the next visit once per browser', () => {
    const trackEvent = jest.fn();

    trackCoreNextVisit(trackEvent, user);
    trackCoreNextVisit(trackEvent, user);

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

  it('keeps the other platform click id on a new ad click', () => {
    saveAdAttribution({ fbclid: 'IwAR1' }, 5);
    saveAdAttribution({ twclid: 'tw1' }, 6);

    expect(document.cookie).toContain(
      encodeURIComponent(
        JSON.stringify({ fbclid: 'IwAR1', twclid: 'tw1', savedAt: 6 }),
      ),
    );
  });
});
