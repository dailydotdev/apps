import { AD_ATTRIBUTION_COOKIE, saveAdAttribution } from './coreAdEvents';

beforeEach(() => {
  document.cookie = `${AD_ATTRIBUTION_COOKIE}=; max-age=0; path=/`;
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
