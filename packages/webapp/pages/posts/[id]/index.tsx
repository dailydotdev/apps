import type { CSSProperties, ReactElement } from 'react';
import React, { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import { POST_CONTENT_MAP } from '@dailydotdev/shared/src/components/post/postContentMap';
import type {
  GetStaticPathsResult,
  GetStaticPropsContext,
  GetStaticPropsResult,
} from 'next';
import type { ParsedUrlQuery } from 'querystring';
import type { Post, PostData } from '@dailydotdev/shared/src/graphql/posts';
import {
  POST_BY_ID_STATIC_FIELDS_QUERY,
  PostType,
} from '@dailydotdev/shared/src/graphql/posts';
import type {
  Comment,
  TopCommentsData,
} from '@dailydotdev/shared/src/graphql/comments';
import { TOP_COMMENTS_QUERY } from '@dailydotdev/shared/src/graphql/comments';
import type { NextSeoProps } from 'next-seo/lib/types';
import Head from 'next/head';
import type { ClientError } from 'graphql-request';
import { ReadingDrawer } from '@dailydotdev/shared/src/components/shell/ReadingDrawer';
import {
  isReadingOpen,
  peekReadingOpen,
} from '@dailydotdev/shared/src/components/shell/readingStore';
import { SCROLL_OFFSET } from '@dailydotdev/shared/src/components/post/PostContent';
import { useScrollTopOffset } from '@dailydotdev/shared/src/hooks/useScrollTopOffset';
import {
  LogEvent,
  Origin,
  TargetId,
  TargetType,
} from '@dailydotdev/shared/src/lib/log';
import { useConditionalFeature } from '@dailydotdev/shared/src/hooks/useConditionalFeature';
import { featurePostSignupStrip } from '@dailydotdev/shared/src/lib/featureManagement';
import {
  useEventListener,
  useJoinReferral,
  usePostById,
  useShareLinkClick,
  useViewSize,
  ViewSize,
} from '@dailydotdev/shared/src/hooks';
import { usePrivateSourceJoin } from '@dailydotdev/shared/src/hooks/source/usePrivateSourceJoin';
import { useQueryClient } from '@tanstack/react-query';
import { getPostByIdKey } from '@dailydotdev/shared/src/lib/query';
import type { ApiErrorResult } from '@dailydotdev/shared/src/graphql/common';
import {
  ApiError,
  getApiError,
  gqlClient,
} from '@dailydotdev/shared/src/graphql/common';
import PostLoadingSkeleton from '@dailydotdev/shared/src/components/post/PostLoadingSkeleton';
import classNames from 'classnames';
import { useOnboardingActions } from '@dailydotdev/shared/src/hooks/auth/useOnboardingActions';
import { useFeatureTheme } from '@dailydotdev/shared/src/hooks/utils/useFeatureTheme';
import { isSourceUserSource } from '@dailydotdev/shared/src/graphql/sources';
import { usePostReferrerContext } from '@dailydotdev/shared/src/contexts/PostReferrerContext';
import { ActivePostContextProvider } from '@dailydotdev/shared/src/contexts/ActivePostContext';
import { LogExtraContextProvider } from '@dailydotdev/shared/src/contexts/LogExtraContext';
import { useLogContext } from '@dailydotdev/shared/src/contexts/LogContext';
import useDebounceFn from '@dailydotdev/shared/src/hooks/useDebounceFn';
import { useEngagementAdsContext } from '@dailydotdev/shared/src/contexts/EngagementAdsContext';
import { getEngagementLogExtra } from '@dailydotdev/shared/src/lib/engagementAds';
import { isSourceAdFree } from '@dailydotdev/shared/src/lib/ads';
import { CompanionDemoWidget } from '@dailydotdev/shared/src/components/post/CompanionDemoWidget';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { AuthTriggers } from '@dailydotdev/shared/src/lib/auth';
import { usePhoneBrowser } from '@dailydotdev/shared/src/features/getApp/hooks/usePhoneBrowser';
import { useCommentsTeaser } from '@dailydotdev/shared/src/features/commentsTeaser/useCommentsTeaser';
import { useRevealOnEngagement } from '@dailydotdev/shared/src/features/commentsTeaser/useRevealOnEngagement';
import { getCommentsTeaserTitle } from '@dailydotdev/shared/src/features/commentsTeaser/commentsTeaser';
import { PostHybridContent } from '@dailydotdev/shared/src/components/post/hybrid/PostHybridContent';
import { usePostPageHybrid } from '@dailydotdev/shared/src/hooks/post/usePostPageHybrid';
import {
  postPageClassicClassName,
  postPageHybridPrePaintScript,
  postPageHybridPrePaintStyle,
  usePostPageHybridPaint,
} from '../../../hooks/usePostPageHybridPaint';
import { getShareImageUrl, noindexSeoProps } from '../../../next-seo';
import { getPageSeoTitles } from '../../../components/layouts/utils';
import { getLayout } from '../../../components/layouts/MainLayout';
import FooterNavBarLayout from '../../../components/layouts/FooterNavBarLayout';
import {
  getSeoDescription,
  PostSEOSchema,
} from '../../../components/PostSEOSchema';
import type { DynamicSeoProps } from '../../../components/common';
import useSharedByToast from '../../../hooks/useSharedByToast';
import {
  getPostCanonicalUrl,
  getPostMarkdownUrl,
  shouldNoindexPost,
} from '../../../lib/seo';

const Unauthorized = dynamic(
  () =>
    import(
      /* webpackChunkName: "unauthorized" */ '@dailydotdev/shared/src/components/errors/Unauthorized'
    ),
);
const Custom404 = dynamic(
  () => import(/* webpackChunkName: "404" */ '../../404'),
);

const PostAuthBanner = dynamic(() =>
  import(
    /* webpackChunkName: "postAuthBanner" */ '@dailydotdev/shared/src/components/auth/PostAuthBanner'
  ).then((module) => module.PostAuthBanner),
);

const CommentsTeaserFooter = dynamic(() =>
  import(
    /* webpackChunkName: "commentsTeaserFooter" */ '@dailydotdev/shared/src/features/commentsTeaser/CommentsTeaserFooter'
  ).then((mod) => mod.CommentsTeaserFooter),
);

const PostAppPrompt = dynamic(() =>
  import(
    /* webpackChunkName: "postAppPrompt" */ '@dailydotdev/shared/src/features/commentsTeaser/PostAppPrompt'
  ).then((mod) => mod.PostAppPrompt),
);

const PinnedSignupStrip = dynamic(() =>
  import(
    /* webpackChunkName: "pinnedSignupStrip" */ '@dailydotdev/shared/src/components/auth/PinnedSignupStrip'
  ).then((module) => module.PinnedSignupStrip),
);

export interface Props extends DynamicSeoProps {
  id: string;
  initialData?: PostData;
  topComments?: Comment[];
  error?: ApiError;
}

export interface PostParams extends ParsedUrlQuery {
  id: string;
}

export const seoTitle = (post: Post): string | undefined => {
  if (post?.title) {
    return post.title;
  }

  if (post?.sharedPost?.title) {
    return post.sharedPost.title;
  }

  const sourceName = isSourceUserSource(post?.source)
    ? `by ${post?.author?.username}`
    : `at ${post?.source?.name}`;
  return `Shared post ${sourceName}`;
};

export const PostPage = ({
  id,
  initialData,
  topComments,
  error,
}: Props): ReactElement => {
  useJoinReferral();
  const { logEvent } = useLogContext();
  const { getCreativeForTags } = useEngagementAdsContext();
  const [position, setPosition] =
    useState<CSSProperties['position']>('relative');
  const router = useRouter();
  const isFallback = false;
  const { shouldShowAuthBanner } = useOnboardingActions();
  const isLaptop = useViewSize(ViewSize.Laptop);
  const { post, isError, isLoading } = usePostById({
    id,
    options: {
      initialData,
      retry: false,
    },
  });
  useShareLinkClick({ postId: post?.id });
  const queryClient = useQueryClient();
  const postError = (isError
    ? queryClient.getQueryState(getPostByIdKey(id))?.error
    : undefined) as unknown as ApiErrorResult;
  const postPageHybrid = usePostPageHybrid(post);
  const { showHybrid } = postPageHybrid;
  usePostPageHybridPaint(postPageHybrid);
  const showLaptopAuthBanner = shouldShowAuthBanner && isLaptop;
  const { value: isSignupStripOn, isLoading: isSignupStripLoading } =
    useConditionalFeature({
      feature: featurePostSignupStrip,
      shouldEvaluate: showLaptopAuthBanner,
    });
  // The comment teaser brings its own ask: the pinned footer on tablet and
  // laptop (instead of the banner or strip), the phone footer's new title
  // and X's app card on phones.
  const { showLogin } = useAuthContext();
  const { isCommentsTeaser, isPending: isCommentsTeaserPending } =
    useCommentsTeaser();
  const isPhoneBrowser = usePhoneBrowser();
  const isTablet = useViewSize(ViewSize.Tablet);
  const showTeaserFooter = isCommentsTeaser && isTablet && !!post;
  const isTeaserFooterRevealed = useRevealOnEngagement(showTeaserFooter);
  const showPostAuthBanner =
    showLaptopAuthBanner &&
    !isSignupStripLoading &&
    !isSignupStripOn &&
    !isCommentsTeaser &&
    !isCommentsTeaserPending;
  const showSignupStrip =
    showLaptopAuthBanner &&
    !isSignupStripLoading &&
    isSignupStripOn &&
    !isCommentsTeaser &&
    !isCommentsTeaserPending;
  const featureTheme = useFeatureTheme();
  const containerClass = classNames(
    postPageClassicClassName,
    'mb-16 min-h-page max-w-[69.25rem] tablet:mb-8 laptop:mb-0 laptop:pb-6 laptopL:pb-0',
    [PostType.Share, PostType.Freeform, PostType.SocialTwitter].includes(
      post?.type,
    ),
    featureTheme && 'bg-transparent',
  );
  useSharedByToast();

  useScrollTopOffset(() => globalThis.window, {
    onOverOffset: () => position !== 'fixed' && setPosition('fixed'),
    onUnderOffset: () => position !== 'relative' && setPosition('relative'),
    offset: SCROLL_OFFSET,
    scrollProperty: 'scrollY',
  });

  const onScroll = useCallback(() => {
    logEvent({
      event_name: LogEvent.PageScroll,
      target_type: TargetType.Post,
      target_id: id,
      extra: JSON.stringify({
        scrollTop: window.scrollY,
      }),
    });
  }, [logEvent, id]);
  const [debouncedOnScroll] = useDebounceFn(onScroll, 100);
  useEventListener(globalThis?.window, 'scroll', debouncedOnScroll);

  const privateSourceJoin = usePrivateSourceJoin({ postId: id });

  const { usePostReferrer } = usePostReferrerContext() as {
    usePostReferrer: (props: { post?: Post }) => void;
  };

  usePostReferrer({ post });

  // Arriving from a feed card's Read, the drawer opens over the loading
  // page with the card's copy of the post, and stays the same drawer once
  // the page has its own.
  const arrivingPost = useMemo(() => peekReadingOpen(id), [id]);
  const drawerPost = post ?? arrivingPost;
  const logExtra = () => {
    const creative = isSourceAdFree(drawerPost?.source)
      ? null
      : getCreativeForTags(drawerPost?.tags || []);
    return {
      referrer_target_id: drawerPost?.id,
      referrer_target_type: drawerPost?.id ? TargetType.Post : undefined,
      ...(creative && getEngagementLogExtra(creative)),
      ...(isReadingOpen() && { reading_drawer: true }),
    };
  };
  const readingDrawer = drawerPost && (
    <LogExtraContextProvider key="reading-drawer" selector={logExtra}>
      <ReadingDrawer post={drawerPost} />
    </LogExtraContextProvider>
  );

  if (isLoading || privateSourceJoin.isActive) {
    return (
      <>
        <PostSEOSchema post={post} topComments={topComments} />
        <PostLoadingSkeleton className={containerClass} />
        {readingDrawer}
      </>
    );
  }

  const Content = POST_CONTENT_MAP[post?.type];
  // A post deleted while the page is open still has to disappear, so NOT_FOUND
  // overrides the cached copy. Any other error leaves the post on screen.
  const isPostGone = !!getApiError(postError, ApiError.NotFound);

  if (!Content || isPostGone) {
    if (
      error === ApiError.Forbidden ||
      getApiError(postError, ApiError.Forbidden)
    ) {
      return <Unauthorized />;
    }
    return <Custom404 />;
  }

  return (
    <>
      <ActivePostContextProvider post={post}>
        <LogExtraContextProvider selector={logExtra}>
          <FooterNavBarLayout post={post}>
            <Head>
              {!!post?.image && (
                <link rel="preload" as="image" href={post.image} />
              )}
              <style
                dangerouslySetInnerHTML={{
                  __html: postPageHybridPrePaintStyle,
                }}
              />
              <script
                dangerouslySetInnerHTML={{
                  __html: postPageHybridPrePaintScript,
                }}
              />
            </Head>
            <PostSEOSchema post={post} topComments={topComments} />
            {showHybrid ? (
              <PostHybridContent
                post={post}
                origin={Origin.ArticlePage}
                shouldOnboardAuthor={!!router.query?.author}
                className="mb-16 min-h-page tablet:mb-8 laptop:mb-0 laptop:pb-6"
              />
            ) : (
              <Content
                position={position}
                isPostPage
                post={post}
                isFallback={isFallback}
                backToSquad={!!router?.query?.squad}
                shouldOnboardAuthor={!!router.query?.author}
                origin={Origin.ArticlePage}
                isBannerVisible={shouldShowAuthBanner && !isLaptop}
                className={{
                  container: containerClass,
                  fixedNavigation: { container: 'flex laptop:hidden' },
                  navigation: {
                    container: 'flex tablet:hidden',
                    actions: 'flex-1 justify-between',
                  },
                }}
              />
            )}
            {showSignupStrip && (
              <div
                className={classNames(
                  'm-auto w-full',
                  showHybrid
                    ? 'laptop:max-w-5xl laptop:px-4 laptopL:max-w-6xl'
                    : 'max-w-[69.25rem]',
                )}
              >
                <PinnedSignupStrip targetId={TargetId.PostStrip} />
              </div>
            )}
            {showPostAuthBanner && <PostAuthBanner />}
            {showTeaserFooter && isTeaserFooterRevealed && (
              <CommentsTeaserFooter
                title={getCommentsTeaserTitle(post.numComments)}
                onContinue={() =>
                  showLogin({ trigger: AuthTriggers.CommentsTeaser })
                }
              />
            )}
            {isCommentsTeaser && isPhoneBrowser && post && (
              <PostAppPrompt post={post} />
            )}
            <CompanionDemoWidget />
          </FooterNavBarLayout>
        </LogExtraContextProvider>
      </ActivePostContextProvider>
      {readingDrawer}
    </>
  );
};

const getPostPageLayout: typeof getLayout = (page, pageProps, layoutProps) => {
  const { id } = (pageProps ?? {}) as Partial<Props>;

  return getLayout(
    // A post opened from another post reuses this route, so the page
    // remounts per post.
    <React.Fragment key={id}>{page}</React.Fragment>,
    pageProps,
    layoutProps,
  );
};

PostPage.getLayout = getPostPageLayout;
PostPage.layoutProps = {};

export default PostPage;

export async function getStaticPaths(): Promise<GetStaticPathsResult> {
  return { paths: [], fallback: 'blocking' };
}

export async function getStaticProps({
  params,
}: GetStaticPropsContext<PostParams>): Promise<GetStaticPropsResult<Props>> {
  if (!params?.id) {
    return {
      notFound: true,
      revalidate: 60,
    };
  }

  const { id } = params;
  try {
    const initialData = await gqlClient.request<PostData>(
      POST_BY_ID_STATIC_FIELDS_QUERY,
      { id },
    );

    const post = initialData.post as Post;
    if (post?.slug && id !== post.id && id !== post.slug) {
      return {
        redirect: { destination: `/posts/${post.slug}`, permanent: true },
        revalidate: 60,
      };
    }

    const commentsData: TopCommentsData = post?.numComments
      ? await gqlClient
          .request<TopCommentsData>(TOP_COMMENTS_QUERY, {
            postId: post.id,
            first: 5,
          })
          .catch(() => ({ topComments: [] }))
      : { topComments: [] };
    const topComments = commentsData.topComments || [];
    const pageSeoTitles = getPageSeoTitles(seoTitle(post) ?? '');
    const noindex = shouldNoindexPost(post);
    const seo: NextSeoProps = {
      canonical: post?.slug ? getPostCanonicalUrl(post.slug) : undefined,
      title: pageSeoTitles.title,
      description: getSeoDescription(post),
      noindex,
      ...(post &&
        !noindex && {
          additionalLinkTags: [
            {
              rel: 'alternate',
              type: 'text/markdown',
              href: getPostMarkdownUrl({ post }),
            },
          ],
        }),
      openGraph: {
        ...pageSeoTitles.openGraph,
        images: [
          {
            url: getShareImageUrl('posts', post?.id ?? ''),
            width: 1200,
            height: 630,
            alt: post?.title || 'Post cover image',
          },
        ],
        article: {
          publishedTime: post?.createdAt,
          modifiedTime: post?.updatedAt,
          tags: post?.tags,
          authors: post?.author?.permalink ? [post.author.permalink] : [],
        },
        locale: post?.language || 'en',
      },
    };

    return {
      props: {
        id: initialData.post.id,
        initialData,
        topComments,
        seo,
      },
      revalidate: 60,
    };
  } catch (err) {
    const clientError = err as ClientError;
    const responseErrors = clientError?.response?.errors;
    const errorCode = responseErrors?.[0]?.extensions?.code;
    const errors = Object.values(ApiError);
    if (errors.includes(errorCode)) {
      // Return proper 404 for not found posts (better for SEO/crawl budget)
      if (errorCode === ApiError.NotFound) {
        return {
          notFound: true,
        };
      }

      const { postId } = responseErrors?.[0]?.extensions ?? {};

      // FORBIDDEN lands here for every post in a private squad, since the ISR
      // fetch is unauthenticated. Without seo these fell back to index,follow.
      return {
        props: {
          id: postId || id,
          error: errorCode,
          seo: { ...noindexSeoProps },
        },
        revalidate: 60,
      };
    }
    throw err;
  }
}
