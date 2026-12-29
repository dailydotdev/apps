import { syncWebPushSubscription } from '../graphql/notifications';
import { storageWrapper } from './storageWrapper';
import { moveWebPushToApp, webPushSyncStorageKey } from './webPush';

const optOut = jest.fn();

jest.mock('react-onesignal', () => ({
  __esModule: true,
  default: {
    init: jest.fn().mockResolvedValue(undefined),
    User: { PushSubscription: { optOut: () => optOut() } },
  },
}));
jest.mock('../graphql/notifications', () => ({
  syncWebPushSubscription: jest.fn(),
}));

const syncMock = syncWebPushSubscription as jest.Mock;

beforeEach(() => {
  process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID = 'app-id';
  localStorage.clear();
  optOut.mockReset().mockResolvedValue(undefined);
  syncMock.mockReset().mockResolvedValue({});
});

it('leaves a browser without push alone', async () => {
  await expect(moveWebPushToApp()).resolves.toBe(false);
  expect(optOut).not.toHaveBeenCalled();
});

it('turns push off here and reports it was on', async () => {
  storageWrapper.setItem(webPushSyncStorageKey, 'user:subscription');

  await expect(moveWebPushToApp()).resolves.toBe(true);
  expect(optOut).toHaveBeenCalledTimes(1);
  expect(syncMock).toHaveBeenCalledWith({
    origin: window.location.origin,
    optedIn: false,
  });
  expect(storageWrapper.getItem(webPushSyncStorageKey)).toBeNull();
});

it('still reports push on a second try and when OneSignal fails', async () => {
  storageWrapper.setItem(webPushSyncStorageKey, 'user:subscription');
  optOut.mockRejectedValue(new Error('blocked'));
  syncMock.mockRejectedValue(new Error('offline'));

  await expect(moveWebPushToApp()).resolves.toBe(true);
  await expect(moveWebPushToApp()).resolves.toBe(true);
});
