import { ApiError, gqlClient } from '@dailydotdev/shared/src/graphql/common';
import type { Post } from '@dailydotdev/shared/src/graphql/posts';
import { PostType } from '@dailydotdev/shared/src/graphql/posts';
import { getServerSideProps } from '../pages/posts/[id]/index';
import { PUBLIC_PAGE_CACHE_CONTROL } from '../lib/cacheControl';
import { shouldNoindexPost } from '../lib/seo';

jest.mock('@dailydotdev/shared/src/graphql/common', () => {
  const actual = jest.requireActual('@dailydotdev/shared/src/graphql/common');

  return {
    ...actual,
    gqlClient: {
      request: jest.fn(),
    },
  };
});

const mockRequest = gqlClient.request as jest.Mock;
const setHeader = jest.fn();
const res = { setHeader };

type TestPost = {
  id: string;
  type: PostType;
  title: string;
  slug: string;
  numUpvotes: number;
  createdAt: string;
  updatedAt: string;
  language: string;
  tags: string[];
  image?: string;
  noindex?: boolean;
  author?: {
    permalink?: string;
  };
};

const createPost = ({
  type,
  upvotes,
  noindex = false,
}: {
  type: PostType;
  upvotes: number;
  noindex?: boolean;
}): TestPost => ({
  id: 'post-id',
  type,
  title: `${type} title`,
  slug: `${type}-slug`,
  numUpvotes: upvotes,
  createdAt: new Date('2024-01-01').toISOString(),
  updatedAt: new Date('2024-01-02').toISOString(),
  language: 'en',
  tags: ['seo'],
  image: 'https://example.com/post.png',
  noindex,
  author: {
    permalink: 'https://example.com/@author',
  },
});

describe('post server-side props', () => {
  beforeEach(() => {
    mockRequest.mockReset();
    setHeader.mockReset();
  });

  it.each([
    [PostType.Brief, 4],
    [PostType.SocialTwitter, 4],
    [PostType.Brief, 99],
    [PostType.SocialTwitter, 42],
  ])(
    'should noindex %s posts regardless of upvotes',
    async (type: PostType, upvotes: number) => {
      mockRequest
        .mockResolvedValueOnce({ post: createPost({ type, upvotes }) })
        .mockResolvedValueOnce({ topComments: [] });

      const result = await getServerSideProps({
        params: { id: 'post-id' },
        res,
      } as never);

      expect(result).toMatchObject({
        props: {
          seo: {
            noindex: true,
          },
        },
      });
    },
  );

  it('should not noindex other post types based on engagement alone', async () => {
    mockRequest
      .mockResolvedValueOnce({
        post: createPost({ type: PostType.Article, upvotes: 0 }),
      })
      .mockResolvedValueOnce({ topComments: [] });

    const result = await getServerSideProps({
      params: { id: 'post-id' },
      res,
    } as never);

    expect(result).toMatchObject({
      props: {
        seo: {
          noindex: false,
        },
      },
    });
  });

  it('should noindex a post the API flags as noindex', async () => {
    mockRequest
      .mockResolvedValueOnce({
        post: createPost({
          type: PostType.Article,
          upvotes: 10,
          noindex: true,
        }),
      })
      .mockResolvedValueOnce({ topComments: [] });

    const result = await getServerSideProps({
      params: { id: 'post-id' },
      res,
    } as never);

    expect(result).toMatchObject({
      props: {
        seo: {
          noindex: true,
        },
      },
    });
  });

  it('should redirect an outdated slug to the current one', async () => {
    const post = createPost({ type: PostType.Article, upvotes: 10 });
    mockRequest.mockResolvedValueOnce({ post });

    const result = await getServerSideProps({
      params: { id: 'old-title-post-id' },
      res,
    } as never);

    expect(result).toEqual({
      redirect: { destination: `/posts/${post.slug}`, permanent: true },
    });
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  it.each(['id', 'slug'] as const)(
    'should render the post when requested by its current %s',
    async (key) => {
      const post = createPost({ type: PostType.Article, upvotes: 10 });
      mockRequest
        .mockResolvedValueOnce({ post })
        .mockResolvedValueOnce({ topComments: [] });

      const result = await getServerSideProps({
        params: { id: post[key] },
        res,
      } as never);

      expect(result).toHaveProperty('props');
      expect(setHeader).toHaveBeenCalledWith(
        'Cache-Control',
        PUBLIC_PAGE_CACHE_CONTROL,
      );
    },
  );

  it('should fetch top comments only when the post has comments', async () => {
    const post = createPost({ type: PostType.Article, upvotes: 10 });
    mockRequest.mockResolvedValueOnce({ post: { ...post, numComments: 0 } });

    await getServerSideProps({ params: { id: 'post-id' }, res } as never);

    expect(mockRequest).toHaveBeenCalledTimes(1);

    mockRequest
      .mockResolvedValueOnce({ post: { ...post, numComments: 3 } })
      .mockResolvedValueOnce({ topComments: [] });

    await getServerSideProps({ params: { id: 'post-id' }, res } as never);

    expect(mockRequest).toHaveBeenCalledTimes(3);
    expect(mockRequest).toHaveBeenLastCalledWith(expect.anything(), {
      postId: post.id,
      first: 5,
    });
  });

  it.each([
    ['the API flags the post as noindex', { noindex: true }],
    ['the post is private', { private: true }],
    ['the source is not public', { source: { public: false } }],
  ])('should noindex when %s', (_, overrides) => {
    expect(
      shouldNoindexPost({
        ...createPost({ type: PostType.Article, upvotes: 10 }),
        ...overrides,
      } as Post),
    ).toBe(true);
  });

  // The server-side fetch is unauthenticated, so posts in private squads always fail
  // with FORBIDDEN. This fallback used to ship no seo, leaving them indexable.
  it('should noindex the error fallback', async () => {
    mockRequest.mockRejectedValue({
      response: {
        errors: [{ extensions: { code: ApiError.Forbidden, postId: 'p-1' } }],
      },
    });

    const result = await getServerSideProps({
      params: { id: 'post-id' },
      res,
    } as never);

    expect(result).toMatchObject({
      props: {
        id: 'p-1',
        seo: { noindex: true, nofollow: true },
      },
    });
  });

  // Author reputation is the API's call now, so a post it did not flag stays
  // indexable no matter who wrote it.
  it('should keep a post the API did not flag indexable', () => {
    expect(
      shouldNoindexPost({
        ...createPost({ type: PostType.Article, upvotes: 10 }),
        author: {
          id: 'author-1',
          image: 'https://example.com/author.png',
          name: 'Author',
          permalink: 'https://example.com/@author',
          username: 'author',
        },
      } as Post),
    ).toBe(false);
  });
});
