import type { ComponentType, ReactElement, RefObject } from 'react';
import React, { useRef } from 'react';
import classNames from 'classnames';
import PostContentContainer from './PostContentContainer';
import usePostContent from '../../hooks/usePostContent';
import { BasePostContent } from './BasePostContent';
import {
  getSocialTwitterPostType,
  isVideoPost,
  PostType,
} from '../../graphql/posts';
import { useMemberRoleForSource } from '../../hooks/useMemberRoleForSource';
import SquadPostAuthor from './SquadPostAuthor';
import SharePostContent from './SharePostContent';
import MarkdownPostContent from './MarkdownPostContent';
import { SquadPostWidgets } from './SquadPostWidgets';
import type { PostContentProps, PostNavigationProps } from './common';
import ShareYouTubeContent from './ShareYouTubeContent';
import { useTrackPostView } from '../../hooks/post/useTrackPostView';
import { withPostById } from './withPostById';
import PostSourceInfo from './PostSourceInfo';
import { isSourceUserSource } from '../../graphql/sources';
import { ProfileImageSize } from '../ProfilePicture';
import { BoostNewPostStrip } from '../../features/boost/BoostNewPostStrip';
import { useActions, useViewSize, ViewSize } from '../../hooks';
import { ActionType } from '../../graphql/actions';
import { useShowBoostButton } from '../../features/boost/useShowBoostButton';
import type { Post } from '../../graphql/posts';
import {
  CommunitySentiment,
  mapCommunitySentimentPost,
} from './focus/CommunitySentiment';
import { SelectionSnapshotBar } from '../../features/snapshot/SelectionSnapshotBar';
import { Origin } from '../../lib/log';

// The three bodies share one call site, so they share one props shape; each
// takes the subset it needs.
interface SquadContentProps {
  post: Post;
  onReadArticle: () => Promise<void>;
  onCloseParent?: () => void;
  isCompactSpacing?: boolean;
  isPostPage?: boolean;
}

const ContentMap: Record<
  PostType.Freeform | PostType.Share | PostType.VideoYouTube,
  ComponentType<SquadContentProps>
> = {
  [PostType.Freeform]: MarkdownPostContent,
  [PostType.Share]: SharePostContent,
  [PostType.VideoYouTube]: ShareYouTubeContent,
};

const getSquadContentComponent = (type: PostType) => {
  if (type === PostType.Freeform) {
    return ContentMap[PostType.Freeform];
  }

  if (type === PostType.VideoYouTube) {
    return ContentMap[PostType.VideoYouTube];
  }

  return ContentMap[PostType.Share];
};

type SquadPostContentRawProps = Omit<PostContentProps, 'post'> & { post: Post };

export function SquadPostContentRaw({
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
  shouldTrackView,
}: SquadPostContentRawProps): ReactElement {
  const contentRef = useRef<HTMLDivElement>(null);
  const isBoostButtonVisible = useShowBoostButton({ post });
  const { checkHasCompleted, isActionsFetched } = useActions();
  const hasClosedBanner = checkHasCompleted(
    ActionType.ClosedNewPostBoostBanner,
  );
  const shouldShowBanner =
    isActionsFetched &&
    !hasClosedBanner &&
    isPostPage &&
    isBoostButtonVisible &&
    !post?.flags?.campaignId;
  const isLaptop = useViewSize(ViewSize.Laptop);
  const hasNavigation = !!onPreviousPost || !!onNextPost;
  const isCompactModalSpacing = !isPostPage;
  const engagementActions = usePostContent({ origin, post });
  const { onReadArticle, onCopyPostLink } = engagementActions;
  const { role } = useMemberRoleForSource({
    source: post?.source,
    user: post?.author,
  });
  const navigationProps: PostNavigationProps = {
    post,
    onPreviousPost,
    onNextPost,
    postPosition,
    onClose,
    inlineActions,
  };
  const isUserSource = isSourceUserSource(post?.source);
  const isMobile = useViewSize(ViewSize.MobileXL);
  // On mobile the author row has no room for the date, so it sits next to
  // the squad name instead.
  const showDateInSourceInfo = isMobile && !isUserSource;
  let sourceInfoClassName: string | undefined;
  if (!isUserSource) {
    if (shouldShowBanner && isLaptop) {
      sourceInfoClassName = isCompactModalSpacing ? 'mb-3' : 'mb-4';
    } else {
      sourceInfoClassName = isCompactModalSpacing ? 'mb-4' : 'mb-6';
    }
  }

  useTrackPostView({ post, shouldTrack: shouldTrackView });

  const socialTwitterType = getSocialTwitterPostType(post);
  const finalType = isVideoPost(post)
    ? PostType.VideoYouTube
    : socialTwitterType || post?.type;
  const Content = getSquadContentComponent(finalType);
  // A share wraps the post it reposted, and the sentiment and the share card
  // both describe that post rather than the repost.
  const underlyingPost =
    post.type === PostType.Share && post.sharedPost ? post.sharedPost : post;
  const communitySentimentData = underlyingPost.communitySentiment
    ? mapCommunitySentimentPost(underlyingPost.communitySentiment)
    : undefined;
  const showCommunitySentiment = !!communitySentimentData;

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
              isBannerVisible,
              onReadArticle,
              className: className?.fixedNavigation,
            }
          : undefined
      }
    >
      <div
        ref={contentRef}
        className={classNames(
          'relative flex min-w-0 flex-1 flex-col px-4 pt-6 tablet:px-6 tablet:pt-0 laptop:px-8 laptop:pt-6',
          className?.content,
        )}
      >
        {/* Scoped to the post column, so a quote can only come from the post
            itself and not from the comments or the rail beside it. */}
        <SelectionSnapshotBar
          containerRef={contentRef as RefObject<HTMLElement>}
          post={underlyingPost}
        />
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
          <div
            className={
              isUserSource
                ? 'flex flex-row-reverse items-center justify-between gap-4'
                : undefined
            }
          >
            <PostSourceInfo
              post={post}
              onClose={onClose}
              onReadArticle={onReadArticle}
              hideSubscribeAction={hideSubscribeAction}
              className={sourceInfoClassName}
              date={showDateInSourceInfo ? post.createdAt : undefined}
            />
            {shouldShowBanner && !isUserSource && isLaptop && (
              <BoostNewPostStrip post={post} />
            )}
            {(post?.author || isFallback) && (
              <SquadPostAuthor
                author={post?.author}
                role={role}
                date={showDateInSourceInfo ? undefined : post.createdAt}
                className={{
                  container: !isUserSource ? 'mt-3' : 'shrink truncate',
                }}
                isUserSource={isUserSource}
                size={ProfileImageSize.Large}
                showSkeletonWhenMissing={isFallback}
              />
            )}
          </div>
          {shouldShowBanner && isUserSource && isLaptop && (
            <BoostNewPostStrip post={post} className="mt-2" />
          )}
          <Content
            post={post}
            onReadArticle={onReadArticle}
            onCloseParent={
              onClose
                ? () => (onClose as (event?: unknown) => void)()
                : undefined
            }
            isCompactSpacing={isCompactModalSpacing}
            isPostPage={isPostPage}
          />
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

export const SquadPostContent = withPostById(SquadPostContentRaw);
