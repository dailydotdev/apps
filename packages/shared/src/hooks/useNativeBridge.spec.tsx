import { act, renderHook } from '@testing-library/react';
import type { NativeHandlers } from '../lib/nativeBridge';
import { setReadingOpen } from '../components/shell/readingStore';
import { refreshPage, refreshShell } from '../components/shell/shellRefresh';
import { FEED_REFRESH_AFTER, useNativeBridge } from './useNativeBridge';

const mockRouter = { pathname: '/', asPath: '/' };
let mockIsAndroidApp = true;
const mockRefreshUnreadCount = jest.fn().mockResolvedValue(undefined);

jest.mock('next/router', () => ({ useRouter: () => mockRouter }));
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual('@tanstack/react-query'),
  useQueryClient: () => 'client',
}));
jest.mock('../contexts/AuthContext', () => ({
  useAuthContext: () => ({ isAndroidApp: mockIsAndroidApp }),
}));
jest.mock('./streaks/useReadingStreak', () => ({
  useReadingStreak: () => ({}),
}));
jest.mock('./useRefreshUnreadCount', () => ({
  useRefreshUnreadCount: () => mockRefreshUnreadCount,
}));
jest.mock('../components/shell/shellRefresh', () => ({
  refreshPage: jest.fn().mockResolvedValue(undefined),
  refreshShell: jest.fn().mockResolvedValue(undefined),
}));

const setVisibility = (state: DocumentVisibilityState) => {
  jest.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
};

const leaveFor = (elapsed: number) => {
  const now = Date.now();
  const dateNow = jest.spyOn(Date, 'now').mockReturnValue(now);
  act(() => setVisibility('hidden'));
  dateNow.mockReturnValue(now + elapsed);
  act(() => setVisibility('visible'));
  dateNow.mockRestore();
};

beforeEach(() => {
  jest.clearAllMocks();
  window.scrollTo = jest.fn();
  mockIsAndroidApp = true;
  mockRouter.pathname = '/';
  setReadingOpen(false);
  document.body.innerHTML = '';
});

it('should refresh the page and the unread count on a pull', async () => {
  renderHook(() => useNativeBridge());
  const { dailyNative } = globalThis as { dailyNative?: NativeHandlers };
  await expect(dailyNative?.refresh()).resolves.toBe(true);
  expect(refreshPage).toHaveBeenCalledTimes(1);
  expect(mockRefreshUnreadCount).toHaveBeenCalledTimes(1);
});

it('should refresh the feed from the top after a long time away', () => {
  renderHook(() => useNativeBridge());
  leaveFor(FEED_REFRESH_AFTER);
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
  expect(refreshShell).toHaveBeenCalledTimes(1);
});

it('should keep the place in the feed after a short time away', () => {
  renderHook(() => useNativeBridge());
  leaveFor(FEED_REFRESH_AFTER - 1);
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(refreshShell).not.toHaveBeenCalled();
});

it.each([
  [
    'on a post',
    () => {
      mockRouter.pathname = '/posts/[id]';
    },
  ],
  ['with an article open', () => setReadingOpen(true)],
  [
    'in a browser',
    () => {
      mockIsAndroidApp = false;
    },
  ],
])('should leave the page alone %s', (_, arrange) => {
  arrange();
  renderHook(() => useNativeBridge());
  leaveFor(FEED_REFRESH_AFTER);
  expect(refreshShell).not.toHaveBeenCalled();
});
