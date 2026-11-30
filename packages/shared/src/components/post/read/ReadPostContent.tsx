import type { ReactElement } from 'react';
import React from 'react';
import type { Post } from '../../../graphql/posts';
import { isVideoPost } from '../../../graphql/posts';
import { Origin } from '../../../lib/log';
import usePostContent from '../../../hooks/usePostContent';
import PostMetadata from '../../cards/common/PostMetadata';
import PostSourceInfo from '../PostSourceInfo';
import { PostHeaderActions } from '../PostHeaderActions';
import { ButtonSize } from '../../buttons/common';
import { PostTagList } from '../tags/PostTagList';
import { PostContainer } from '../common';
import { PostContentContainerRaw } from './common';
import YoutubeVideo from '../../video/YoutubeVideo';
import { LazyImage } from '../../LazyImage';
import { cloudinaryPostImageCoverPlaceholder } from '../../../lib/image';
import { TruncateText } from '../../utilities';
import Markdown from '../../Markdown';
import { PostAnsweredQuestions } from '../PostAnsweredQuestions';
import { GoBackHeaderMobile } from '../GoBackHeaderMobile';
import { PostWidgets } from '../PostWidgets';
import PostEngagements from '../PostEngagements';
import { anchorNofollowRel } from '../../../lib/strings';
import {
  useMobileAppHeader,
  useMobileAppHeaderIconOnlyRead,
} from '../../../features/getApp/hooks/useMobileAppHeader';

export interface ReadPostContentProps {
  post: Post;
  className?: string;
}

/**
 * Post template for paid and organic landing traffic.
 *
 * Forked from the classic PostContent layout. Signup surfaces (PostAuthBanner,
 * PostSignupWidget) are deliberately absent — the header login/signup buttons
 * remain the only account entry point. Fixes to PostContent's column
 * structure must be mirrored here.
 */
export function ReadPostContent({
  post,
  className,
}: ReadPostContentProps): ReactElement {
  const isVideoType = isVideoPost(post);
  const { onReadArticle, onCopyPostLink } = usePostContent({
    origin: Origin.ArticlePage,
    post,
  });
  const isMobileAppHeader = useMobileAppHeader();
  const isIconOnlyRead = useMobileAppHeaderIconOnlyRead();

  return (
    <PostContentContainerRaw className={className}>
      <PostContainer className="relative" data-testid="postContainer">
        <GoBackHeaderMobile className="-mx-4 bg-background-subtle tablet:-mx-6">
          <PostHeaderActions
            post={post}
            className={isMobileAppHeader ? undefined : 'ml-auto'}
            contextMenuId="read-post-header-actions"
            onReadArticle={onReadArticle}
            buttonSize={ButtonSize.Small}
            hideOptions={isMobileAppHeader}
            inlineActions={isIconOnlyRead}
            hideSubscribeAction={isMobileAppHeader}
          />
        </GoBackHeaderMobile>

        <div className="my-6">
          <div className="mb-3 flex items-center gap-2">
            <PostSourceInfo
              className="min-w-0 flex-1"
              post={post}
              onReadArticle={onReadArticle}
            />
          </div>
          <h1
            className="break-words font-bold typo-large-title"
            data-testid="post-modal-title"
          >
            <a
              href={post.permalink}
              title="Go to post"
              target="_blank"
              rel={anchorNofollowRel}
            >
              {post.title}
            </a>
          </h1>
        </div>

        {isVideoType && (
          <YoutubeVideo
            placeholderProps={{ post, onWatchVideo: () => undefined }}
            videoId={post.videoId ?? ''}
            className="mb-7"
          />
        )}

        {!!post.summary && (
          <div className="mb-6 overflow-hidden text-text-secondary">
            <p className="select-text break-words typo-markdown">
              {post.summary}
            </p>
          </div>
        )}

        <div className="mb-6">
          <div className="min-w-0 flex-1">
            <PostTagList post={post} />
            <PostMetadata
              createdAt={post.createdAt}
              readTime={post.readTime}
              isVideoType={isVideoType}
              // The production post page's own spacing, verbatim.
              className="mb-8 mt-4 !typo-callout"
              domain={
                !isVideoType &&
                !!post.domain?.length && (
                  <TruncateText>
                    From{' '}
                    <a
                      href={post.permalink}
                      title={post.domain}
                      target="_blank"
                      rel={anchorNofollowRel}
                      className="hover:underline"
                    >
                      {post.domain}
                    </a>
                  </TruncateText>
                )
              }
            />

            {!isVideoType && (
              <a
                href={post.permalink}
                target="_blank"
                rel={anchorNofollowRel}
                className="block cursor-pointer overflow-hidden rounded-16"
                style={{ maxWidth: '25.625rem' }}
              >
                <LazyImage
                  imgSrc={post.image}
                  imgAlt="Post cover image"
                  ratio="49%"
                  eager
                  fallbackSrc={cloudinaryPostImageCoverPlaceholder}
                  fetchPriority="high"
                />
              </a>
            )}
          </div>
        </div>

        {!!post.contentHtml && (
          <Markdown
            className="my-6"
            content={post.contentHtml}
            appendTooltipTo={() => globalThis?.document?.body}
          />
        )}

        {/* Same block the post page shows: the questions that likely brought
            an anonymous visitor here (the component self-hides for logged-in
            users and question-less posts). */}
        <PostAnsweredQuestions post={post} />

        {/* The production engagement block verbatim — counts, actions, share,
            sort control, composer and thread — so everything from here to the
            end of the discussion matches the live post page exactly. */}
        <PostEngagements
          post={post}
          onCopyLinkClick={onCopyPostLink}
          logOrigin={Origin.ArticlePage}
          hideInternalAd
        />
      </PostContainer>

      {/* The production widget column, minus the signup card and the table of
          contents. */}
      <PostWidgets
        post={post}
        origin={Origin.ArticlePage}
        onCopyPostLink={onCopyPostLink}
        className="!gap-2 pb-8 pt-4 tablet:border-l tablet:border-border-subtlest-tertiary"
        hideSignupWidget
        hideToc
        hideAdWidget
        hidePluginsWidget
      />
    </PostContentContainerRaw>
  );
}
