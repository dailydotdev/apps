import React from 'react';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { TestBootProvider } from '../../../__tests__/helpers/boot';
import { postWithCommunitySentiment } from '../../../__tests__/fixture/post';
import type { Post } from '../../graphql/posts';
import { PostType } from '../../graphql/posts';
import { Origin } from '../../lib/log';
import { SocialTwitterPostContentRaw } from './SocialTwitterPostContent';

const mockOpenImage = jest.fn();

jest.mock('../../hooks/useImageViewer', () => ({
  useImageViewer: () => mockOpenImage,
}));

const tweetPost: Post = {
  ...postWithCommunitySentiment,
  type: PostType.SocialTwitter,
  subType: 'thread',
  title: 'A tweet about testing',
  contentHtml: '<p>Thread body</p>',
};

const renderContent = (
  post: Post,
  options: { isPostPage?: boolean; onClose?: () => void } = {},
) =>
  render(
    <TestBootProvider client={new QueryClient()}>
      <SocialTwitterPostContentRaw
        post={post}
        origin={Origin.ArticlePage}
        isPostPage={options.isPostPage ?? true}
        onClose={options.onClose}
      />
    </TestBootProvider>,
  );

describe('SocialTwitterPostContent community sentiment', () => {
  it('renders on the tweet post page when the post has a take', () => {
    renderContent(tweetPost);

    expect(
      screen.getByRole('region', { name: 'What the community thinks' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Most agree it is worth reading.')).toBeVisible();
  });

  it('renders in the tweet preview modal when the post has a take', () => {
    renderContent(tweetPost, {
      isPostPage: false,
      onClose: jest.fn(),
    });

    expect(
      screen.getByRole('region', { name: 'What the community thinks' }),
    ).toBeInTheDocument();
  });

  it('stays hidden when the post has no take', () => {
    renderContent({ ...tweetPost, communitySentiment: undefined });

    expect(
      screen.queryByRole('region', { name: 'What the community thinks' }),
    ).not.toBeInTheDocument();
  });
});

it.each([
  ['thread', true],
  ['thread', false],
  ['post', true],
  ['post', false],
] as const)(
  'opens %s images in the viewer on the post page: %s',
  (subType, isPostPage) => {
    renderContent({ ...tweetPost, subType }, { isPostPage });

    fireEvent.click(screen.getByRole('button', { name: 'Open image' }));

    expect(mockOpenImage).toHaveBeenLastCalledWith(
      tweetPost.image,
      'Post cover image',
      expect.any(Element),
    );
  },
);

describe('SocialTwitterPostContent article', () => {
  it('renders the article body under the title', () => {
    renderContent({
      ...tweetPost,
      subType: 'article',
      contentHtml: '<p>Article body</p>',
    });

    expect(screen.getByTestId('post-modal-title')).toHaveTextContent(
      'A tweet about testing',
    );
    expect(screen.getByText('Article body')).toBeVisible();
  });

  it('keeps the tweet card when the article has no body', () => {
    renderContent({ ...tweetPost, subType: 'article', contentHtml: '' });

    expect(screen.queryByTestId('post-modal-title')).not.toBeInTheDocument();
    expect(screen.getByText('A tweet about testing')).toBeVisible();
  });
});

describe('SocialTwitterPostContent shared article', () => {
  const sharedArticle = {
    ...tweetPost,
    id: 'shared-article',
    subType: 'article',
    title: 'The Death of Issue Tracking',
    summary: 'Issue trackers were built for humans',
    commentsPermalink: 'https://app.daily.dev/posts/shared-article',
  } as Post['sharedPost'];

  it('shows the article card in place of the tweet for a repost', () => {
    renderContent({
      ...tweetPost,
      subType: 'repost',
      title: 'RT @author: https://t.co/link',
      contentHtml: '',
      sharedPost: sharedArticle,
    });

    const card = screen.getByTestId('embedded-article-preview');
    expect(card).toHaveAttribute('href', sharedArticle?.commentsPermalink);
    expect(card).toHaveTextContent('The Death of Issue Tracking');
    expect(card).toHaveTextContent('Issue trackers were built for humans');
    expect(
      screen.queryByText('RT @author: https://t.co/link'),
    ).not.toBeInTheDocument();
  });

  it('shows the article card under the quote', () => {
    renderContent({
      ...tweetPost,
      subType: 'quote',
      title: 'Worth reading',
      contentHtml: '',
      sharedPost: sharedArticle,
    });

    expect(screen.getByText('Worth reading')).toBeVisible();
    expect(screen.getByTestId('embedded-article-preview')).toHaveTextContent(
      'The Death of Issue Tracking',
    );
  });
});
