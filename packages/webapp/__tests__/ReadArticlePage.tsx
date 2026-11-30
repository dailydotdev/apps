import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import nock from 'nock';
import { QueryClient } from '@tanstack/react-query';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import type { Post, PostData } from '@dailydotdev/shared/src/graphql/posts';
import {
  POST_BY_ID_QUERY,
  PostType,
} from '@dailydotdev/shared/src/graphql/posts';
import type { PostCommentsData } from '@dailydotdev/shared/src/graphql/comments';
import { POST_COMMENTS_QUERY } from '@dailydotdev/shared/src/graphql/comments';
import { SourceType } from '@dailydotdev/shared/src/graphql/sources';
import type { MockedGraphQLResponse } from '@dailydotdev/shared/__tests__/helpers/graphql';
import { mockGraphQL } from '@dailydotdev/shared/__tests__/helpers/graphql';
import { TestBootProvider } from '@dailydotdev/shared/__tests__/helpers/boot';
import { createTestSettings } from '@dailydotdev/shared/__tests__/fixture/settings';
import ReadPostPage from '../pages/articles/[id]';

jest.mock('next/router', () => ({
  useRouter: jest.fn(),
}));

let mockTopicSignupEvaluated = false;

jest.mock('@dailydotdev/shared/src/hooks/useConditionalFeature', () => ({
  __esModule: true,
  useConditionalFeature: (args: {
    feature?: { id?: string; defaultValue?: unknown };
    shouldEvaluate?: boolean;
  }) => {
    if (args?.feature?.id === 'post_topic_signup') {
      mockTopicSignupEvaluated ||= args?.shouldEvaluate !== false;
      return { value: true, isLoading: false };
    }
    return { value: args?.feature?.defaultValue, isLoading: false };
  },
}));

const postId = '0e4005b2d3cf191f8c44c2718a457a1e';

const post = {
  id: postId,
  title: 'Learn SQL',
  type: PostType.Article,
  permalink: 'http://localhost:4000/r/9CuRpr5NiEY5',
  image:
    'https://media.daily.dev/image/upload/f_auto,q_auto/v1/posts/22fc3ac5cc3fedf281b6e4b46e8c0ba2',
  createdAt: '2019-05-16T15:16:05.000Z',
  readTime: 8,
  summary: 'A short summary of the article.',
  tags: ['development', 'sql'],
  source: {
    __typename: 'Source',
    id: 's',
    handle: 's',
    permalink: 'permalink/s',
    name: 'Towards Data Science',
    type: SourceType.Machine,
    image: 'https://media.daily.dev/image/upload/t_logo,f_auto/v1/logos/tds',
    public: false,
  },
  numUpvotes: 0,
  numComments: 0,
  domain: 'medium.com',
} as Post;

const postMock: MockedGraphQLResponse<PostData> = {
  request: { query: POST_BY_ID_QUERY, variables: { id: postId } },
  result: { data: { post } },
};

const commentsMock: MockedGraphQLResponse<PostCommentsData> = {
  request: { query: POST_COMMENTS_QUERY, variables: { postId, after: '' } },
  result: { data: { postComments: { pageInfo: {}, edges: [] } } },
};

beforeEach(() => {
  nock.cleanAll();
  jest.clearAllMocks();
  mockTopicSignupEvaluated = false;
  jest.mocked(useRouter).mockImplementation(
    () =>
      ({
        isFallback: false,
        pathname: '/articles/[id]',
        isReady: true,
        query: { id: postId },
        events: { on: jest.fn(), off: jest.fn(), emit: jest.fn() },
        beforePopState: jest.fn(),
      }) as unknown as NextRouter,
  );
});

const renderPage = (overrides: Partial<Post> = {}) => {
  const page = { ...post, ...overrides };
  mockGraphQL({ ...postMock, result: { data: { post: page } } });
  mockGraphQL(commentsMock);
  return render(
    <TestBootProvider
      client={new QueryClient()}
      auth={{ user: undefined, isLoggedIn: false, isAuthReady: true }}
      settings={createTestSettings()}
    >
      <ReadPostPage id={postId} initialData={{ post: page }} />
    </TestBootProvider>,
  );
};

describe('ReadPostPage', () => {
  it('offers no snapshots', async () => {
    const paragraph =
      'This article explains how to debug SQL queries using execution plans and traces, with practical examples of slow joins and missing indexes.';
    renderPage({
      summary: post.summary!.repeat(12),
      contentHtml: `<p>${paragraph}</p>`,
    });

    const body = await screen.findByText(paragraph);
    expect(
      screen.queryByRole('button', { name: /^Snapshot/ }),
    ).not.toBeInTheDocument();

    const range = document.createRange();
    range.selectNodeContents(body);
    range.getBoundingClientRect = () =>
      ({ top: 400, bottom: 440, left: 100, width: 300 }) as DOMRect;
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    fireEvent.pointerUp(document);

    expect(
      screen.queryByRole('toolbar', { name: 'Share selected text' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Snapshot/ }),
    ).not.toBeInTheDocument();
    selection.removeAllRanges();
  });

  it('carries no signup surface', async () => {
    renderPage();
    expect(await screen.findByTestId('postContainer')).toBeInTheDocument();
    expect(screen.queryByText(/Get more posts about/)).not.toBeInTheDocument();
    // Evaluating post_topic_signup would enrol read traffic in a second
    // experiment.
    expect(mockTopicSignupEvaluated).toBe(false);
  });
});
