import { getEarlyFeedScript, withEarlyFeed } from './earlyFeed';
// eslint-disable-next-line no-restricted-imports
import { graphqlUrl } from './config';
import { BOOT_LOCAL_KEY } from '../contexts/common';

const originalFetch = global.fetch;
const headers = { 'content-type': 'application/json' };
const getBody = (variables = {}) =>
  JSON.stringify({
    variables: { after: '', highlightsLimit: 5, ...variables },
  });

const mockFetch = () => {
  const fetchMock = jest.fn(async (): Promise<Response> => {
    const response = {
      json: async () => ({ data: { page: { edges: [] } } }),
    } as Response;
    response.clone = () => response;
    return response;
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
};

const saveBoot = (id: string, expiresInMinutes = 10) =>
  localStorage.setItem(
    BOOT_LOCAL_KEY,
    JSON.stringify({
      user: { id },
      accessTokenExpiresIn: new Date(
        Date.now() + expiresInMinutes * 60 * 1000,
      ).toISOString(),
    }),
  );

const requestFeed = (send: jest.Mock, body = getBody()) =>
  withEarlyFeed(send as unknown as typeof fetch)(graphqlUrl, {
    method: 'POST',
    headers,
    body,
  });

const visitHomeBefore = async (body?: string) => {
  saveBoot('u1');
  await requestFeed(jest.fn(), body);
};

const runEarlyFeed = () => {
  // eslint-disable-next-line no-eval
  window.eval(getEarlyFeedScript());
};

describe('early feed', () => {
  afterEach(() => {
    global.fetch = originalFetch;
    delete window.earlyFeed;
    delete window.earlyBoot;
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('should repeat the last request and serve it to the first one only', async () => {
    await visitHomeBefore();
    const early = mockFetch();
    runEarlyFeed();
    const send = jest.fn();

    expect(early).toHaveBeenCalledWith(
      graphqlUrl,
      expect.objectContaining({ body: getBody(), headers }),
    );
    expect(await requestFeed(send)).toBe(await early.mock.results[0].value);
    expect(send).not.toHaveBeenCalled();

    await requestFeed(send);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('should request the feed again when the request changed', async () => {
    await visitHomeBefore();
    mockFetch();
    runEarlyFeed();
    const send = jest.fn();

    await requestFeed(send, getBody({ first: 9 }));

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('should request the feed again when the early request fails', async () => {
    await visitHomeBefore();
    mockFetch().mockRejectedValue(new Error('offline'));
    runEarlyFeed();
    const send = jest.fn();

    await requestFeed(send);

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('should send a request that is no longer used only once', async () => {
    await visitHomeBefore();
    const early = mockFetch();

    runEarlyFeed();
    runEarlyFeed();

    expect(early).toHaveBeenCalledTimes(1);
  });

  it('should repeat the request again on the visit after it was used', async () => {
    await visitHomeBefore();
    const early = mockFetch();

    runEarlyFeed();
    await requestFeed(jest.fn());
    runEarlyFeed();

    expect(early).toHaveBeenCalledTimes(2);
  });

  it('should not send the request of another user', async () => {
    await visitHomeBefore();
    saveBoot('u2');
    const early = mockFetch();

    runEarlyFeed();

    expect(early).not.toHaveBeenCalled();
  });

  it('should wait for boot when the token is about to expire', async () => {
    await visitHomeBefore();
    saveBoot('u1', 1);
    const early = mockFetch();
    let resolveBoot: (response: Response) => void = () => undefined;
    const response = new Promise<Response>((resolve) => {
      resolveBoot = resolve;
    });
    window.earlyBoot = { url: '', response };

    runEarlyFeed();
    expect(early).not.toHaveBeenCalled();

    resolveBoot({} as Response);
    await response;
    expect(early).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another page', '/popular', getBody()],
    ['a later page of the feed', '/', getBody({ after: 'cursor' })],
  ])('should not save the request of %s', async (_, path, body) => {
    window.history.replaceState({}, '', path);
    await visitHomeBefore(body);
    const early = mockFetch();

    runEarlyFeed();

    expect(early).not.toHaveBeenCalled();
  });
});
