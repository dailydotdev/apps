import {
  BootApp,
  getBootData,
  getCachedSessionScript,
  getEarlyBootScript,
} from './boot';
import { BOOT_LOCAL_KEY } from '../contexts/common';
import { decrypt } from '../components/crypto';

jest.mock('../components/crypto', () => ({
  decrypt: jest.fn(),
}));

const cachedFeatures = { cached_flag: { defaultValue: true } };
const freshFeatures = { fresh_flag: { defaultValue: true } };

const mockBootResponses = (...responses: Record<string, unknown>[]) => {
  const fetchMock = jest.fn();
  responses.forEach((response) =>
    fetchMock.mockResolvedValueOnce({
      json: jest.fn().mockResolvedValue(response),
    }),
  );
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
};

const getRequestedFv = (fetchMock: jest.Mock, call = 0) =>
  new URL(fetchMock.mock.calls[call][0]).searchParams.get('fv');

describe('getBootData', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_EXPERIMENTATION_KEY = 'key';
    jest.mocked(decrypt).mockResolvedValue(JSON.stringify(freshFeatures));
  });

  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.NEXT_PUBLIC_EXPERIMENTATION_KEY;
    jest.clearAllMocks();
  });

  it('should send fv and reuse cached features when the response omits f', async () => {
    const fetchMock = mockBootResponses({
      exp: { fv: 'v1', e: ['e'], a: ['a'] },
    });

    const result = await getBootData({
      app: BootApp.Webapp,
      cachedExp: {
        fv: 'v1',
        e: [],
        a: [],
        features: cachedFeatures,
      },
    });

    expect(getRequestedFv(fetchMock)).toEqual('v1');
    expect(result.exp).toEqual({
      fv: 'v1',
      e: ['e'],
      a: ['a'],
      features: cachedFeatures,
    });
    expect(decrypt).not.toHaveBeenCalled();
  });

  it('should not send fv without cached features and decrypt f', async () => {
    const fetchMock = mockBootResponses({
      exp: { f: 'fresh-f', fv: 'v2', e: [], a: [] },
    });

    const result = await getBootData({
      app: BootApp.Webapp,
      cachedExp: { fv: 'v1', e: [], a: [] },
    });

    expect(getRequestedFv(fetchMock)).toBeNull();
    expect(decrypt).toHaveBeenCalledWith('fresh-f', 'key', 'AES-CBC', 128);
    expect(result.exp?.features).toEqual(freshFeatures);
  });

  it('should refetch without fv when f is missing and no cached features match', async () => {
    const fetchMock = mockBootResponses(
      { exp: { fv: 'v2', e: [], a: [] } },
      { exp: { f: 'fresh-f', fv: 'v2', e: [], a: [] } },
    );

    const result = await getBootData({
      app: BootApp.Webapp,
      cachedExp: {
        fv: 'v1',
        e: [],
        a: [],
        features: cachedFeatures,
      },
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getRequestedFv(fetchMock)).toEqual('v1');
    expect(getRequestedFv(fetchMock, 1)).toBeNull();
    expect(result.exp?.features).toEqual(freshFeatures);
  });

  it('should ask boot to defer the engagement creatives', async () => {
    const fetchMock = mockBootResponses({});

    await getBootData({ app: BootApp.Webapp });

    expect(
      new URL(fetchMock.mock.calls[0][0]).searchParams.get('engagement'),
    ).toEqual('lazy');
  });
});

describe('getEarlyBootScript', () => {
  const originalFetch = global.fetch;
  const cachedExp = {
    // Base64 characters are the ones the two encodings could disagree on
    fv: 'a+b/c=',
    e: [],
    a: [],
    features: cachedFeatures,
  };

  const runEarlyBoot = () => {
    // eslint-disable-next-line no-eval
    window.eval(getEarlyBootScript());
  };

  afterEach(() => {
    global.fetch = originalFetch;
    delete window.earlyBoot;
    localStorage.clear();
    document.cookie = 'euconsent-v2=; max-age=0';
    window.history.replaceState({}, '', '/');
  });

  it.each([
    ['a first visit', '/', undefined],
    ['cached features', '/', cachedExp],
    ['a recruiter page', '/recruiter/dashboard', cachedExp],
  ])('should send the request boot sends on %s', async (_, path, exp) => {
    window.history.replaceState({}, '', path);
    document.cookie = 'euconsent-v2=CPc.f_gAA';
    if (exp) {
      localStorage.setItem(BOOT_LOCAL_KEY, JSON.stringify({ exp }));
    }

    const fetchMock = mockBootResponses({ user: { id: 'u1' } });
    await getBootData({
      app: BootApp.Webapp,
      pathname: path,
      cachedExp: exp,
    });

    const earlyFetchMock = mockBootResponses({ user: { id: 'u1' } });
    runEarlyBoot();
    const result = await getBootData({
      app: BootApp.Webapp,
      pathname: path,
      cachedExp: exp,
    });

    expect(earlyFetchMock.mock.calls).toEqual(fetchMock.mock.calls);
    expect(result).toEqual({ user: { id: 'u1' } });
  });

  it('should serve only the first boot', async () => {
    const fetchMock = mockBootResponses({ first: true }, { second: true });
    runEarlyBoot();

    expect(await getBootData({ app: BootApp.Webapp })).toEqual({ first: true });
    expect(await getBootData({ app: BootApp.Webapp })).toEqual({
      second: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('should request boot again when the early request does not match', async () => {
    const fetchMock = mockBootResponses({ first: true }, { second: true });
    runEarlyBoot();

    expect(await getBootData({ app: BootApp.Webapp, cachedExp })).toEqual({
      second: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('getCachedSessionScript', () => {
  const run = (cached?: string) => {
    if (cached) {
      localStorage.setItem(BOOT_LOCAL_KEY, cached);
    }
    // eslint-disable-next-line no-eval
    (0, eval)(getCachedSessionScript());
    return document.documentElement.classList.contains('cached-session');
  };

  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('cached-session');
  });

  it('should mark the page for a cached signed-in user only', () => {
    expect(run()).toBe(false);
    expect(run('not json')).toBe(false);
    expect(run(JSON.stringify({ user: { id: 'anonymous' } }))).toBe(false);
    expect(
      run(JSON.stringify({ user: { id: 'u1', providers: ['google'] } })),
    ).toBe(true);
  });
});
