import type { ReactElement } from 'react';
import React, { useEffect, useRef } from 'react';
import classNames from 'classnames';
import PostContentContainer from './PostContentContainer';
import usePostContent from '../../hooks/usePostContent';
import { BasePostContent } from './BasePostContent';
import type { Post } from '../../graphql/posts';
import { isSocialTwitterPost } from '../../graphql/posts';
import { SquadPostWidgets } from './SquadPostWidgets';
import { useAuthContext } from '../../contexts/AuthContext';
import type { PostContentProps, PostNavigationProps } from './common';
import { useViewPost } from '../../hooks/post';
import { withPostById } from './withPostById';
import PostSourceInfo from './PostSourceInfo';
import { BoostNewPostStrip } from '../../features/boost/BoostNewPostStrip';
import { useActions, useViewSize, ViewSize } from '../../hooks';
import { ActionType } from '../../graphql/actions';
import { useShowBoostButton } from '../../features/boost/useShowBoostButton';
import { useSmartTitle } from '../../hooks/post/useSmartTitle';
import PostMetadata from '../cards/common/PostMetadata';
import { isPlaceholderImage } from '../../lib/image';
import { PostImage } from './PostImage';
import Markdown from '../Markdown';
import { PostClickbaitShield } from './common/PostClickbaitShield';
import { EmbeddedTweetPreview } from '../cards/socialTwitter/EmbeddedTweetPreview';
import {
  EmbeddedArticlePreview,
  isSharedXArticle,
} from '../cards/socialTwitter/EmbeddedArticlePreview';
import {
  getSocialTextDirectionProps,
  getSocialTwitterMetadataLabel,
} from '../cards/socialTwitter/socialTwitterHelpers';
import { Separator } from '../cards/common/common';
import {
  CommunitySentiment,
  mapCommunitySentimentPost,
} from './focus/CommunitySentiment';
import { Origin } from '../../lib/log';
import { ParagraphSnapshotButtons } from '../../features/snapshot/ParagraphSnapshotButtons';

type SocialTwitterPostContentRawProps = Omit<PostContentProps, 'post'> & {
  post: Post;
};

export function SocialTwitterPostContentRaw({
  post,
  isFallback,
  shouldOnboardAuthor,
  origin,
  position,
  postPosition,
  inlineActions,
  hideSubscribeAction,
  className,
  customNavigation,
  onPreviousPost,
  onNextPost,
  onClose,
  isBannerVisible,
  isPostPage,
  shouldTrackView = true,
}: SocialTwitterPostContentRawProps): ReactElement {
  const isBoostButtonVisible = useShowBoostButton({ post });
  const { user, isTokenValid } = useAuthContext();
  const { checkHasCompleted, isActionsFetched } = useActions();
  const hasClosedBanner = checkHasCompleted(
    ActionType.ClosedNewPostBoostBanner,
  );
  const shouldShowBanner =
    isActionsFetched &&
    !hasClosedBanner &&
    isPostPage &&
    isBoostButtonVisible &&
    !post.flags?.campaignId;
  const isLaptop = useViewSize(ViewSize.Laptop);
  const onSendViewPost = useViewPost();
  const hasNavigation = !!onPreviousPost || !!onNextPost;
  const isCompactModalSpacing = !isPostPage;
  const engagementActions = usePostContent({ origin, post });
  const { onReadArticle, onCopyPostLink } = engagementActions;
  const navigationProps: PostNavigationProps = {
    post,
    onPreviousPost,
    onNextPost,
    postPosition,
    onClose,
    inlineActions,
  };
  let sourceInfoClassName = 'mb-6';
  if (shouldShowBanner && isLaptop) {
    sourceInfoClassName = isCompactModalSpacing ? 'mb-3' : 'mb-4';
  } else if (isCompactModalSpacing) {
    sourceInfoClassName = 'mb-4';
  }

  useEffect(() => {
    if (!shouldTrackView || !post?.id || !user?.id || !isTokenValid) {
      return;
    }

    onSendViewPost(post.id);
  }, [post.id, onSendViewPost, user?.id, shouldTrackView, isTokenValid]);

  const { title } = useSmartTitle(post);
  const articleBodyRef = useRef<HTMLDivElement>(null);
  const isThread = post.subType === 'thread';
  const articleBodyHtml =
    post.subType === 'article' ? post.contentHtml?.trim() : undefined;
  const isArticleWithBody = !!articleBodyHtml;
  const shouldRenderPrimaryTweetPreview =
    isSocialTwitterPost(post) && !isThread && !isArticleWithBody;
  const hasSharedArticle = isSharedXArticle(post);
  const isSharedArticleRepost = hasSharedArticle && post.subType === 'repost';
  const shouldHideRepostHeadlineAndTags =
    post.subType === 'repost' &&
    !post.contentHtml?.trim() &&
    !post.content?.trim();
  const metadataLabel = getSocialTwitterMetadataLabel();
  const socialTextDirectionProps = getSocialTextDirectionProps(post.language);
  const communitySentimentData = post.communitySentiment
    ? mapCommunitySentimentPost(post.communitySentiment)
    : undefined;
  const showCommunitySentiment = !!communitySentimentData;
  const titleClassName = classNames(
    'whitespace-pre-line break-words text-text-primary',
    isArticleWithBody ? 'text-[2rem] font-bold leading-[1.3]' : 'typo-markdown',
  );

  return (
    <PostContentContainer
      className={classNames(
        'relative flex-1 flex-col laptop:flex-row laptop:pb-0',
        className?.container,
      )}
      hasNavigation={hasNavigation}
      isNavigationOutside
      navigationProps={
        position === 'fixed'
          ? {
              ...navigationProps,
              isBannerVisible: !!isBannerVisible,
              onReadArticle,
              className: className?.fixedNavigation,
            }
          : undefined
      }
    >
      <div
        className={classNames(
          'relative flex min-w-0 flex-1 flex-col px-4 pt-6 tablet:px-6 tablet:pt-0 laptop:px-8 laptop:pt-6',
          className?.content,
        )}
      >
        <BasePostContent
          className={{
            ...className,
            onboarding: classNames('mb-6', className?.onboarding),
            header: 'mb-6',
            navigation: {
              actions: 'ml-auto laptop:hidden',
              container: 'mb-6 pt-6',
            },
          }}
          isPostPage={isPostPage}
          isFallback={isFallback}
          customNavigation={customNavigation}
          shouldOnboardAuthor={shouldOnboardAuthor}
          navigationProps={navigationProps}
          engagementProps={engagementActions}
          origin={origin}
          boostOrigin={shouldShowBanner ? Origin.NewPostBoostStrip : undefined}
          post={post}
        >
          {shouldShowBanner && !isLaptop && (
            <BoostNewPostStrip post={post} className="-mt-2 mb-4" />
          )}
          <PostSourceInfo
            post={post}
            onClose={onClose}
            onReadArticle={onReadArticle}
            hideSubscribeAction={hideSubscribeAction}
            className={sourceInfoClassName}
          />
          {shouldShowBanner && isLaptop && <BoostNewPostStrip post={post} />}
          <PostMetadata
            createdAt={post.createdAt}
            readTime={post.readTime}
            className={classNames('mt-4 !typo-callout', 'mb-4')}
          >
            {!!post.createdAt && <Separator className="mx-0" />}
            {metadataLabel}
          </PostMetadata>
          {!shouldHideRepostHeadlineAndTags &&
            !shouldRenderPrimaryTweetPreview && (
              <div className="mb-6 mt-0">
                {post.titleHtml ? (
                  <h1
                    {...socialTextDirectionProps}
                    className={titleClassName}
                    data-testid="post-modal-title"
                    dangerouslySetInnerHTML={{ __html: post.titleHtml }}
                  />
                ) : (
                  <h1
                    {...socialTextDirectionProps}
                    className={titleClassName}
                    data-testid="post-modal-title"
                  >
                    {title}
                  </h1>
                )}
                {post.clickbaitTitleDetected && (
                  <PostClickbaitShield post={post} />
                )}
              </div>
            )}
          {!shouldHideRepostHeadlineAndTags &&
            !shouldRenderPrimaryTweetPreview &&
            !!post.image &&
            !isPlaceholderImage(post.image) && (
              <PostImage
                src={post.image}
                className="mb-10"
                loading="eager"
                fetchPriority="high"
              />
            )}
          {isThread && !!post.contentHtml && (
            <Markdown content={post.contentHtml} className="mb-5 break-words" />
          )}
          {!!articleBodyHtml && (
            <div
              {...socialTextDirectionProps}
              ref={articleBodyRef}
              className="mb-5"
            >
              <Markdown content={articleBodyHtml} className="break-words" />
              <ParagraphSnapshotButtons
                containerRef={articleBodyRef}
                post={post}
              />
            </div>
          )}
          {shouldRenderPrimaryTweetPreview && isSharedArticleRepost && (
            <EmbeddedArticlePreview post={post} className="mb-5" />
          )}
          {shouldRenderPrimaryTweetPreview && !isSharedArticleRepost && (
            <EmbeddedTweetPreview
              post={post}
              className="mb-5 w-full"
              textClampClass=""
              bodyClassName="typo-markdown"
              showImage
              interactiveImage
            >
              {hasSharedArticle && (
                <EmbeddedArticlePreview post={post} className="mt-3" />
              )}
            </EmbeddedTweetPreview>
          )}
          {showCommunitySentiment && (
            <CommunitySentiment
              data={communitySentimentData}
              className={isCompactModalSpacing ? 'mb-4' : 'mb-6'}
            />
          )}
        </BasePostContent>
      </div>
      <SquadPostWidgets
        onCopyPostLink={onCopyPostLink}
        onReadArticle={onReadArticle}
        post={post}
        className="mb-6 !gap-2 border-l border-border-subtlest-tertiary pt-4 laptop:mb-0"
        onClose={onClose}
        origin={origin}
      />
    </PostContentContainer>
  );
}

export const SocialTwitterPostContent = withPostById(
  SocialTwitterPostContentRaw,
);
