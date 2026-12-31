import React from 'react';
import { QueryClient } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { TestBootProvider } from '../../../__tests__/helpers/boot';
import post from '../../../__tests__/fixture/post';
import { mockGraphQL } from '../../../__tests__/helpers/graphql';
import { POST_BY_ID_QUERY, UserVote } from '../../graphql/posts';
import { getPostByIdKey, updatePostCache } from '../../lib/query';
import { PostSheet } from './PostSheet';

jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('./SheetPost', () => ({ SheetPost: () => null }));

const push = jest.fn();
const onUpdatePost = jest.fn();

const renderComponent = (client: QueryClient) =>
  render(
    <TestBootProvider client={client}>
      <PostSheet
        post={post}
        isOpen
        onClose={jest.fn()}
        onUpdatePost={onUpdatePost}
      />
    </TestBootProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(useRouter)
    .mockReturnValue({ push, query: {} } as unknown as NextRouter);
});

it('should take a vote in the sheet to the film', async () => {
  const client = new QueryClient();
  client.setQueryData(getPostByIdKey(post.id), { post });
  renderComponent(client);

  act(() => {
    updatePostCache(client, post.id, {
      numUpvotes: 8,
      userState: { vote: UserVote.Up },
    });
  });

  await waitFor(() => {
    const [id, update] = onUpdatePost.mock.lastCall;
    expect(id).toBe(post.id);
    expect(update(post)).toMatchObject({
      numUpvotes: 8,
      userState: { vote: UserVote.Up },
    });
  });
});

it('should go to the page of a post it cannot load', async () => {
  mockGraphQL({
    request: { query: POST_BY_ID_QUERY, variables: { id: post.id } },
    result: { errors: [{ message: 'Not found' }] } as never,
  });
  renderComponent(new QueryClient());

  await waitFor(() =>
    expect(push).toHaveBeenCalledWith(expect.stringContaining('/posts/')),
  );
});
