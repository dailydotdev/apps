import React from 'react';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TestBootProvider } from '../../../__tests__/helpers/boot';
import loggedUser from '../../../__tests__/fixture/loggedUser';
import post from '../../../__tests__/fixture/post';
import { mockGraphQL } from '../../../__tests__/helpers/graphql';
import { ActionType, COMPLETE_ACTION_MUTATION } from '../../graphql/actions';
import type { Post } from '../../graphql/posts';
import { UserVote } from '../../graphql/posts';
import { VOTE_MUTATION } from '../../graphql/users';
import { UserVoteEntity } from '../../hooks/vote/types';
import { Origin } from '../../lib/log';
import { FilmActions } from './FilmActions';

const onUpdatePost = jest.fn();

const renderComponent = (props: Partial<Post>) =>
  render(
    <TestBootProvider
      client={new QueryClient()}
      auth={{ user: loggedUser, isLoggedIn: true }}
    >
      <FilmActions
        post={{ ...post, ...props }}
        origin={Origin.HappeningNow}
        logExtra={{}}
        onUpdatePost={onUpdatePost}
        onComments={jest.fn()}
      />
    </TestBootProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
});

it('should only show numbers above zero', () => {
  renderComponent({ numUpvotes: 0, numComments: 3 });

  expect(screen.queryByText('0')).not.toBeInTheDocument();
  expect(screen.getByText('3')).toBeInTheDocument();
});

it('should upvote right away', async () => {
  let isSent = false;
  mockGraphQL({
    request: {
      query: VOTE_MUTATION,
      variables: {
        id: post.id,
        vote: UserVote.Up,
        entity: UserVoteEntity.Post,
      },
    },
    result: () => {
      isSent = true;
      return { data: { _: true } };
    },
  });
  mockGraphQL({
    request: {
      query: COMPLETE_ACTION_MUTATION,
      variables: { type: ActionType.VotePost },
    },
    result: { data: { _: true } },
  });
  renderComponent({ numUpvotes: 1, userState: undefined });

  fireEvent.click(screen.getByRole('button', { name: /^Upvote/ }));

  await waitFor(() => expect(isSent).toBe(true));
  expect(onUpdatePost).toHaveBeenCalledTimes(1);
  const [[id, update]] = onUpdatePost.mock.calls;
  expect(id).toBe(post.id);
  expect(update({ ...post, numUpvotes: 1 })).toMatchObject({
    numUpvotes: 2,
    userState: { vote: UserVote.Up },
  });
});
