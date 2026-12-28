import React from 'react';
import nock from 'nock';
import type { RenderResult } from '@testing-library/react';
import { render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { AuthContextProvider } from '@dailydotdev/shared/src/contexts/AuthContext';
import { getLogContextStatic } from '@dailydotdev/shared/src/contexts/LogContext';
import { mockGraphQL } from '@dailydotdev/shared/__tests__/helpers/graphql';
import { waitForNock } from '@dailydotdev/shared/__tests__/helpers/utilities';
import loggedUser from '@dailydotdev/shared/__tests__/fixture/loggedUser';
import type { LoggedUser } from '@dailydotdev/shared/src/lib/user';
import { ADD_BOOKMARKS_MUTATION } from '@dailydotdev/shared/src/graphql/posts';
import { TOAST_NOTIF_KEY } from '@dailydotdev/shared/src/hooks/useToastNotification';
import type { ToastNotification } from '@dailydotdev/shared/src/hooks/useToastNotification';
import { LogEvent, TargetType } from '@dailydotdev/shared/src/lib/log';
import { AFTER_AUTH_PARAM } from '@dailydotdev/shared/src/components/auth/common';
import PushBookmarkPage, {
  pushBookmarkFailedToast,
  pushBookmarkToast,
} from '../pages/notifications/bookmark/[id]';

const LogContext = getLogContextStatic();
const path = '/notifications/bookmark/p1';
const routerReplace = jest.fn();
const logEvent = jest.fn();
let client: QueryClient;

beforeEach(() => {
  nock.cleanAll();
  jest.clearAllMocks();
  client = new QueryClient();
  jest.mocked(useRouter).mockImplementation(
    () =>
      ({
        pathname: '/notifications/bookmark/[id]',
        asPath: path,
        query: { id: 'p1' },
        replace: routerReplace,
        push: jest.fn(),
        isReady: true,
      }) as unknown as NextRouter,
  );
});

const renderPage = (user?: LoggedUser): RenderResult =>
  render(
    <QueryClientProvider client={client}>
      <AuthContextProvider
        user={user}
        updateUser={jest.fn()}
        getRedirectUri={jest.fn()}
        tokenRefreshed
      >
        <LogContext.Provider
          value={{
            logEvent,
            logEventStart: jest.fn(),
            logEventEnd: jest.fn(),
            sendBeacon: jest.fn(),
          }}
        >
          <PushBookmarkPage />
        </LogContext.Provider>
      </AuthContextProvider>
    </QueryClientProvider>,
  );

const mockBookmark = (result: Parameters<typeof mockGraphQL>[0]['result']) =>
  mockGraphQL({
    request: {
      query: ADD_BOOKMARKS_MUTATION,
      variables: { data: { postIds: ['p1'] } },
    },
    result,
  });

const toast = () =>
  client.getQueryData<ToastNotification>(TOAST_NOTIF_KEY)?.message;

it('should bookmark the post, toast and show it', async () => {
  mockBookmark({ data: { addBookmarks: [{ list: null, postId: 'p1' }] } });

  renderPage(loggedUser);

  await waitForNock();
  await waitFor(() => expect(routerReplace).toHaveBeenCalledWith('/posts/p1'));
  expect(routerReplace).toHaveBeenCalledTimes(1);
  expect(toast()).toBe(pushBookmarkToast);
  expect(logEvent).toHaveBeenCalledWith({
    event_name: LogEvent.BookmarkPost,
    target_type: TargetType.Post,
    target_id: 'p1',
    extra: JSON.stringify({ origin: 'push' }),
  });
});

it('should still show the post when it could not be bookmarked', async () => {
  mockBookmark({ errors: [{ message: 'Unexpected error' }] });

  renderPage(loggedUser);

  await waitFor(() => expect(routerReplace).toHaveBeenCalledWith('/posts/p1'));
  expect(toast()).toBe(pushBookmarkFailedToast);
  expect(logEvent).not.toHaveBeenCalled();
});

it('should send a signed-out reader to login and back to this link', async () => {
  renderPage();

  await waitFor(() => expect(routerReplace).toHaveBeenCalledTimes(1));
  const [redirect] = routerReplace.mock.calls[0];
  expect(
    new URL(redirect, 'http://localhost').searchParams.get(AFTER_AUTH_PARAM),
  ).toBe(path);
  expect(toast()).toBeFalsy();
});
