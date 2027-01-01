import type { ClientOptions } from 'graphql-ws';
import { createClient } from 'graphql-ws';
import { createSubscriptionClient } from './subscriptions';

jest.mock('graphql-ws', () => ({ createClient: jest.fn() }));

const setVisibility = (state: DocumentVisibilityState) => {
  jest.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
};

const refreshToken = jest.fn().mockResolvedValue(undefined);
let token = 'first';

const getOptions = (): Required<ClientOptions> => {
  createSubscriptionClient({ getToken: () => token, refreshToken });
  return jest.mocked(createClient).mock
    .lastCall?.[0] as Required<ClientOptions>;
};

beforeEach(() => {
  jest.useFakeTimers();
  refreshToken.mockClear();
  setVisibility('visible');
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('should connect with the token of the moment', () => {
  const connectionParams = getOptions().connectionParams as () => unknown;
  expect(connectionParams()).toEqual({ token: 'first' });
  token = 'second';
  expect(connectionParams()).toEqual({ token: 'second' });
});

it('should keep trying after a failed attempt', () => {
  const { shouldRetry, retryAttempts } = getOptions();
  expect(shouldRetry(new Event('error'))).toBe(true);
  expect(retryAttempts).toBe(Infinity);
});

it('should wait at most 33 seconds between attempts', async () => {
  const onRetry = jest.fn();
  getOptions().retryWait(20).then(onRetry);
  await jest.advanceTimersByTimeAsync(30_000);
  expect(onRetry).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(3_000);
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(refreshToken).toHaveBeenCalledTimes(1);
});

it('should reconnect only once the page is in view, and then at once', async () => {
  setVisibility('hidden');
  const onRetry = jest.fn();
  getOptions().retryWait(0).then(onRetry);
  await jest.advanceTimersByTimeAsync(60_000);
  expect(onRetry).not.toHaveBeenCalled();
  expect(refreshToken).not.toHaveBeenCalled();

  setVisibility('visible');
  await jest.advanceTimersByTimeAsync(0);
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(refreshToken).toHaveBeenCalledTimes(1);
});
