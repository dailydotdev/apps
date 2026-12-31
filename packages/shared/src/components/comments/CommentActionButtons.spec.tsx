import React from 'react';
import { useRouter } from 'next/router';
import type { RenderResult } from '@testing-library/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AuthContext from '../../contexts/AuthContext';
import type { LoggedUser } from '../../lib/user';
import { Roles } from '../../lib/user';
import type { Props } from './CommentActionButtons';
import CommentActionButtons from './CommentActionButtons';
import type { Comment } from '../../graphql/comments';
import type { MockedGraphQLResponse } from '../../../__tests__/helpers/graphql';
import {
  completeActionMock,
  mockGraphQL,
} from '../../../__tests__/helpers/graphql';
import loggedUser from '../../../__tests__/fixture/loggedUser';
import comment from '../../../__tests__/fixture/comment';
import post from '../../../__tests__/fixture/post';
import { Origin } from '../../lib/log';
import { VOTE_MUTATION } from '../../graphql/users';
import { UserVoteEntity } from '../../hooks';
import { UserVote } from '../../graphql/posts';
import { ActionType } from '../../graphql/actions';
import { PaymentContextProvider } from '../../contexts/payment';
import { getLogContextStatic } from '../../contexts/LogContext';
import { DmOrigin, getMessagesUrl } from '../../features/messages/urls';

const messagesEnabled = { isEnabled: false, isGatedOut: true };
const routerPush = jest.fn();

jest.mock('../../features/messages/hooks/useMessagesEnabled', () => ({
  useMessagesEnabled: () => messagesEnabled,
}));

const LogContext = getLogContextStatic();

const showLogin = jest.fn();
const onComment = jest.fn();
const onDelete = jest.fn();
const onEdit = jest.fn();
const onShowUpvotes = jest.fn();
const logEvent = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  messagesEnabled.isEnabled = false;
  (useRouter as jest.Mock).mockReturnValue({ query: {}, push: routerPush });
});

const renderComponent = (
  commentUpdate: Partial<Comment> = {},
  user: LoggedUser = null as unknown as LoggedUser,
  mocks: MockedGraphQLResponse[] = [],
): RenderResult => {
  const props: Props = {
    post,
    comment: {
      ...comment,
      ...commentUpdate,
    },
    origin: Origin.Feed,
    parentId: 'c1',
    onComment,
    onDelete,
    onEdit,
    onShare: jest.fn(),
    onShowUpvotes,
  };

  const client = new QueryClient();

  mocks.forEach(mockGraphQL);
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider
        value={{
          user,
          shouldShowLogin: false,
          showLogin,
          isLoggedIn: !!user,
          logout: jest.fn(),
          updateUser: jest.fn(),
          closeLogin: jest.fn(),
          getRedirectUri: jest.fn(),
          tokenRefreshed: true,
          isTokenValid: true,
          isAuthReady: true,
          isAuthReadyOrCached: true,
        }}
      >
        <LogContext.Provider
          value={{
            logEvent,
            logEventStart: jest.fn(),
            logEventEnd: jest.fn(),
            sendBeacon: jest.fn(),
          }}
        >
          <PaymentContextProvider>
            <CommentActionButtons {...props} />
          </PaymentContextProvider>
        </LogContext.Provider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
};

it('should show options button with edit option when user is the author', async () => {
  renderComponent({}, {
    id: 'u1',
    name: 'Ido Shamun',
    providers: ['github'],
    email: 'ido@acme.com',
    image: 'https://daily.dev/ido.png',
    createdAt: '',
  } as unknown as LoggedUser);
  const el = await screen.findByLabelText('Options');
  expect(el).toBeInTheDocument();
  fireEvent.keyDown(el, {
    key: ' ',
  });
  const editItem = await screen.findByText('Edit comment');
  expect(editItem).toBeInTheDocument();
});

it('should show options button with report option when user is not the author', async () => {
  renderComponent();
  const el = await screen.findByLabelText('Options');
  expect(el).toBeInTheDocument();
  fireEvent.keyDown(el, {
    key: ' ',
  });
  const reportItem = await screen.findByText('Report comment');
  expect(reportItem).toBeInTheDocument();
});

it('should omit author-specific options when the comment author is missing', async () => {
  renderComponent({ author: undefined }, loggedUser);
  const el = await screen.findByLabelText('Options');
  fireEvent.keyDown(el, {
    key: ' ',
  });

  expect(await screen.findByText('Report comment')).toBeInTheDocument();
  expect(screen.queryByText(/Block /)).not.toBeInTheDocument();
  expect(screen.queryByText('Gift daily.dev Plus')).not.toBeInTheDocument();
});

it('should show login on upvote click', async () => {
  renderComponent();
  const el = await screen.findByLabelText('Upvote');
  el.click();
  expect(showLogin).toBeCalledTimes(1);
});

it('should send upvote mutation', async () => {
  let mutationCalled = false;
  renderComponent({}, loggedUser, [
    {
      request: {
        query: VOTE_MUTATION,
        variables: {
          id: 'c1',
          entity: UserVoteEntity.Comment,
          vote: UserVote.Up,
        },
      },
      result: () => {
        mutationCalled = true;
        return { data: { _: true } };
      },
    },
    completeActionMock({ action: ActionType.VotePost }),
  ]);
  const el = await screen.findByLabelText('Upvote');
  el.click();
  await waitFor(() => expect(mutationCalled).toBeTruthy());

  expect(logEvent).toHaveBeenCalledTimes(1);
  expect(logEvent).toHaveBeenCalledWith({
    event_name: 'upvote comment',
    extra: JSON.stringify({ origin: 'feed', commentId: 'c1' }),
    feed_item_image:
      'https://media.daily.dev/image/upload/f_auto,q_auto/v1/posts/1f76bef532ec04b262c93b31de84abaa',
    feed_item_target_url:
      'https://api.daily.dev/r/e3fd75b62cadd02073a31ee3444975cc',
    feed_item_title: 'The Prosecutor’s Fallacy',
    post_author_id: 'u1',
    post_created_at: '2018-06-13T01:20:42.000Z',
    post_read_time: 8,
    post_source_id: 'tds',
    post_tags: ['webdev', 'javascript'],
    post_type: 'article',
    target_id: 'e3fd75b62cadd02073a31ee3444975cc',
    target_type: 'post',
  });
});

it('should send cancel upvote mutation', async () => {
  let mutationCalled = false;
  renderComponent(
    {
      userState: {
        vote: UserVote.Up,
        awarded: false,
      },
    },
    loggedUser,
    [
      {
        request: {
          query: VOTE_MUTATION,
          variables: {
            id: 'c1',
            entity: UserVoteEntity.Comment,
            vote: UserVote.None,
          },
        },
        result: () => {
          mutationCalled = true;
          return { data: { _: true } };
        },
      },
      completeActionMock({ action: ActionType.VotePost }),
    ],
  );
  const el = await screen.findByLabelText('Upvote');
  el.click();
  await waitFor(() => expect(mutationCalled).toBeTruthy());

  expect(logEvent).toHaveBeenCalledTimes(1);
  expect(logEvent).toHaveBeenCalledWith({
    event_name: 'remove comment upvote',
    extra: JSON.stringify({ origin: 'feed', commentId: 'c1' }),
    feed_item_image:
      'https://media.daily.dev/image/upload/f_auto,q_auto/v1/posts/1f76bef532ec04b262c93b31de84abaa',
    feed_item_target_url:
      'https://api.daily.dev/r/e3fd75b62cadd02073a31ee3444975cc',
    feed_item_title: 'The Prosecutor’s Fallacy',
    post_author_id: 'u1',
    post_created_at: '2018-06-13T01:20:42.000Z',
    post_read_time: 8,
    post_source_id: 'tds',
    post_tags: ['webdev', 'javascript'],
    post_type: 'article',
    target_id: 'e3fd75b62cadd02073a31ee3444975cc',
    target_type: 'post',
  });
});

it('should call onComment callback', async () => {
  renderComponent();
  const el = await screen.findByLabelText('Reply');
  el.click();
  expect(onComment).toBeCalledWith(comment, 'c1');
});

it('should call onDelete callback', async () => {
  renderComponent({}, loggedUser);
  const el = await screen.findByLabelText('Options');
  fireEvent.keyDown(el, {
    key: ' ',
  });
  const [, remove] = await screen.findAllByRole('menuitem');
  remove.click();
  expect(onDelete).toBeCalledWith(comment, 'c1');
});

it('should allow delete for moderators', async () => {
  const user: LoggedUser = {
    ...loggedUser,
    id: 'other user',
    roles: [Roles.Moderator],
  };
  renderComponent({}, user);
  const el = await screen.findByLabelText('Options');
  fireEvent.keyDown(el, {
    key: ' ',
  });
  const [remove] = await screen.findAllByRole('menuitem');
  remove.click();
  expect(onDelete).toBeCalledWith(comment, 'c1');
});

it('should call onEdit callback', async () => {
  renderComponent({}, loggedUser);
  const el = await screen.findByLabelText('Options');
  fireEvent.keyDown(el, {
    key: ' ',
  });
  const [edit] = await screen.findAllByRole('menuitem');
  edit.click();
  expect(onEdit).toBeCalledWith(comment);
});

it('should call onShowUpvotes callback', async () => {
  const numUpvotes = 1;
  renderComponent({ numUpvotes }, loggedUser);
  const el = await screen.findByLabelText(/, see who upvoted$/);
  el.click();
  expect(onShowUpvotes).toBeCalledWith(comment.id, numUpvotes);
});

it('should not show num upvotes when it is zero', async () => {
  renderComponent({ numUpvotes: 0 });
  await screen.findByLabelText('Upvote');
  expect(screen.queryByLabelText(/see who upvoted$/)).not.toBeInTheDocument();
});

it('should show num upvotes when it is greater than zero', async () => {
  renderComponent({ numUpvotes: 2 });
  const el = await screen.findByText('2 upvotes');
  expect(el).toBeInTheDocument();
});

it('should show login on downvote click', async () => {
  renderComponent();
  const el = await screen.findByLabelText('Downvote');
  el.click();
  expect(showLogin).toBeCalledTimes(1);
});

it('should send downvote mutation', async () => {
  let mutationCalled = false;
  renderComponent({}, loggedUser, [
    {
      request: {
        query: VOTE_MUTATION,
        variables: {
          id: 'c1',
          entity: UserVoteEntity.Comment,
          vote: UserVote.Down,
        },
      },
      result: () => {
        mutationCalled = true;
        return { data: { _: true } };
      },
    },
  ]);
  const el = await screen.findByLabelText('Downvote');
  el.click();
  await waitFor(() => expect(mutationCalled).toBeTruthy());

  expect(logEvent).toHaveBeenCalledTimes(1);
  expect(logEvent).toHaveBeenCalledWith({
    event_name: 'downvote comment',
    extra: JSON.stringify({ origin: 'feed', commentId: 'c1' }),
    feed_item_image:
      'https://media.daily.dev/image/upload/f_auto,q_auto/v1/posts/1f76bef532ec04b262c93b31de84abaa',
    feed_item_target_url:
      'https://api.daily.dev/r/e3fd75b62cadd02073a31ee3444975cc',
    feed_item_title: 'The Prosecutor’s Fallacy',
    post_author_id: 'u1',
    post_created_at: '2018-06-13T01:20:42.000Z',
    post_read_time: 8,
    post_source_id: 'tds',
    post_tags: ['webdev', 'javascript'],
    post_type: 'article',
    target_id: 'e3fd75b62cadd02073a31ee3444975cc',
    target_type: 'post',
  });
});

it('should send cancel downvote mutation', async () => {
  let mutationCalled = false;
  renderComponent(
    {
      userState: {
        vote: UserVote.Down,
        awarded: false,
      },
    },
    loggedUser,
    [
      {
        request: {
          query: VOTE_MUTATION,
          variables: {
            id: 'c1',
            entity: UserVoteEntity.Comment,
            vote: UserVote.None,
          },
        },
        result: () => {
          mutationCalled = true;
          return { data: { _: true } };
        },
      },
    ],
  );
  const el = await screen.findByLabelText('Downvote');
  el.click();
  await waitFor(() => expect(mutationCalled).toBeTruthy());

  expect(logEvent).toHaveBeenCalledTimes(1);
  expect(logEvent).toHaveBeenCalledWith({
    event_name: 'remove comment downvote',
    extra: JSON.stringify({ origin: 'feed', commentId: 'c1' }),
    feed_item_image:
      'https://media.daily.dev/image/upload/f_auto,q_auto/v1/posts/1f76bef532ec04b262c93b31de84abaa',
    feed_item_target_url:
      'https://api.daily.dev/r/e3fd75b62cadd02073a31ee3444975cc',
    feed_item_title: 'The Prosecutor’s Fallacy',
    post_author_id: 'u1',
    post_created_at: '2018-06-13T01:20:42.000Z',
    post_read_time: 8,
    post_source_id: 'tds',
    post_tags: ['webdev', 'javascript'],
    post_type: 'article',
    target_id: 'e3fd75b62cadd02073a31ee3444975cc',
    target_type: 'post',
  });
});

it('should open a chat carrying the comment when replying privately', async () => {
  messagesEnabled.isEnabled = true;
  renderComponent({}, { ...loggedUser, id: 'u2' });
  const el = await screen.findByLabelText('Reply privately');
  fireEvent.click(el);
  expect(routerPush).toHaveBeenCalledWith(
    getMessagesUrl('u1', { commentId: 'c1', origin: DmOrigin.Comment }),
  );
  expect(logEvent).toHaveBeenCalledWith(
    expect.objectContaining({
      event_name: 'reply privately',
      target_id: post.id,
      extra: JSON.stringify({ origin: 'feed', commentId: 'c1' }),
    }),
  );
});

it('should not offer replying privately on your own comment or outside the flag', async () => {
  messagesEnabled.isEnabled = true;
  const { unmount } = renderComponent({}, loggedUser);
  await screen.findByLabelText('Options');
  expect(screen.queryByLabelText('Reply privately')).not.toBeInTheDocument();
  unmount();

  messagesEnabled.isEnabled = false;
  renderComponent({}, { ...loggedUser, id: 'u2' });
  await screen.findByLabelText('Options');
  expect(screen.queryByLabelText('Reply privately')).not.toBeInTheDocument();
});
