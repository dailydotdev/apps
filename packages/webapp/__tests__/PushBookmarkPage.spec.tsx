import React from 'react';
import nock from 'nock';
import type { RenderResult } from '@testing-library/react';
import { render, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { TestBootProvider } from '@dailydotdev/shared/__tests__/helpers/boot';
import {
  completeActionMock,
  mockGraphQL,
} from '@dailydotdev/shared/__tests__/helpers/graphql';
import { ActionType } from '@dailydotdev/shared/src/graphql/actions';
import loggedUser from '@dailydotdev/shared/__tests__/fixture/loggedUser';
import type { LoggedUser } from '@dailydotdev/shared/src/lib/user';
import type { Post } from '@dailydotdev/shared/src/graphql/posts';
import {
  ADD_BOOKMARKS_MUTATION,
  POST_BY_ID_QUERY,
} from '@dailydotdev/shared/src/graphql/posts';
import { ApiError } from '@dailydotdev/shared/src/graphql/common';
import { getPostByIdKey } from '@dailydotdev/shared/src/lib/query';
import defaultPost from '@dailydotdev/shared/__tests__/fixture/post';
import { TOAST_NOTIF_KEY } from '@dailydotdev/shared/src/hooks/useToastNotification';
import type { ToastNotification } from '@dailydotdev/shared/src/hooks/useToastNotification';
import { LogEvent } from '@dailydotdev/shared/src/lib/log';
import { AFTER_AUTH_PARAM } from '@dailydotdev/shared/src/components/auth/common';
import PushBookmarkPage, {
  pushAlreadyBookmarkedToast,
  pushBookmarkFailedToast,
} from '../pages/notifications/bookmark/[id]';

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
    <TestBootProvider
      client={client}
      auth={{ user, tokenRefreshed: true }}
      log={{ logEvent }}
    >
      <PushBookmarkPage />
    </TestBootProvider>,
  );

const mockPost = (post: Partial<Post> = {}) =>
  mockGraphQL({
    request: { query: POST_BY_ID_QUERY, variables: { id: 'p1' } },
    result: { data: { post: { ...defaultPost, id: 'p1', ...post } } },
  });

const mockBookmark = (result: Parameters<typeof mockGraphQL>[0]['result']) => {
  const onRequest = jest.fn();
  mockGraphQL({
    request: {
      query: ADD_BOOKMARKS_MUTATION,
      variables: { data: { postIds: ['p1'] } },
    },
    result: () => {
      onRequest();
      return result as never;
    },
  });
  return onRequest;
};

const toast = () =>
  client.getQueryData<ToastNotification>(TOAST_NOTIF_KEY)?.message;

it('should bookmark the post, toast and show it as bookmarked', async () => {
  mockPost({ bookmarked: false });
  mockBookmark({ data: { addBookmarks: [{ list: null, postId: 'p1' }] } });
  mockGraphQL(completeActionMock({ action: ActionType.BookmarkPost }));

  renderPage(loggedUser);

  await waitFor(() => expect(routerReplace).toHaveBeenCalledWith('/posts/p1'));
  expect(routerReplace).toHaveBeenCalledTimes(1);
  expect(toast()).toBe('Bookmarked! Saved to Quick saves');
  expect(
    client.getQueryData<{ post: Post }>(getPostByIdKey('p1'))?.post.bookmarked,
  ).toBe(true);
  expect(logEvent).toHaveBeenCalledTimes(1);
  const [event] = logEvent.mock.calls[0];
  expect(event).toMatchObject({
    event_name: LogEvent.BookmarkPost,
    target_id: 'p1',
  });
  expect(JSON.parse(event.extra)).toMatchObject({ origin: 'push' });
});

// Adding it again would move it to the last used folder of a Plus member
it('should leave a post that is already bookmarked where it is', async () => {
  mockPost({ bookmarked: true });
  const onBookmark = mockBookmark({ data: { addBookmarks: [] } });

  renderPage(loggedUser);

  await waitFor(() => expect(routerReplace).toHaveBeenCalledWith('/posts/p1'));
  expect(toast()).toBe(pushAlreadyBookmarkedToast);
  expect(onBookmark).not.toHaveBeenCalled();
  expect(logEvent).not.toHaveBeenCalled();
});

it('should still show the post when it could not be bookmarked', async () => {
  mockPost({ bookmarked: false });
  mockBookmark({ errors: [{ message: 'Unexpected error' }] });

  renderPage(loggedUser);

  await waitFor(() => expect(routerReplace).toHaveBeenCalledWith('/posts/p1'));
  expect(toast()).toBe(pushBookmarkFailedToast);
});

it('should not claim to bookmark a post that is gone', async () => {
  mockGraphQL({
    request: { query: POST_BY_ID_QUERY, variables: { id: 'p1' } },
    result: {
      errors: [
        { message: 'Not found', extensions: { code: ApiError.NotFound } },
      ],
    } as never,
  });
  const onBookmark = mockBookmark({ data: { addBookmarks: [] } });

  renderPage(loggedUser);

  await waitFor(() => expect(routerReplace).toHaveBeenCalledWith('/posts/p1'));
  expect(toast()).toBe(pushBookmarkFailedToast);
  expect(onBookmark).not.toHaveBeenCalled();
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
