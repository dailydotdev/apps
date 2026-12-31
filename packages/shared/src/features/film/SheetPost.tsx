import type { MouseEvent, ReactElement } from 'react';
import React, { useEffect, useRef } from 'react';
import { IconSize } from '../../components/Icon';
import { MiniCloseIcon } from '../../components/icons/MiniClose';
import { PostCapsuleBar } from '../../components/post/PostCapsule';
import { PostHeaderActions } from '../../components/post/PostHeaderActions';
import { POST_CONTENT_MAP } from '../../components/post/postContentMap';
import { field } from '../../components/shell/constants';
import { openReadingFromFeed } from '../../components/shell/readingStore';
import { ShellSquare } from '../../components/shell/ShellSquare';
import {
  ActivePostContextProvider,
  useActivePostContext,
} from '../../contexts/ActivePostContext';
import { useEngagementAdsContext } from '../../contexts/EngagementAdsContext';
import { LogExtraContextProvider } from '../../contexts/LogExtraContext';
import { useLogContext } from '../../contexts/LogContext';
import { usePostReferrerContext } from '../../contexts/PostReferrerContext';
import type { Post } from '../../graphql/posts';
import { getReadArticleHref, PostType } from '../../graphql/posts';
import useDebounceFn from '../../hooks/useDebounceFn';
import { useReadArticle } from '../../hooks/usePostContent';
import { isSourceAdFree } from '../../lib/ads';
import { getEngagementLogExtra } from '../../lib/engagementAds';
import { LogEvent, Origin, TargetType } from '../../lib/log';

interface SheetPostProps {
  post: Post;
  onClose: () => void;
}

const ActionBar = ({ post }: Pick<SheetPostProps, 'post'>): ReactElement => {
  const { requestOpenComment } = useActivePostContext();

  return (
    <div className="pointer-events-none sticky bottom-0 z-2 mt-auto px-4">
      <PostCapsuleBar
        post={post}
        origin={Origin.ArticleModal}
        onCommentClick={(origin) => requestOpenComment?.(origin)}
        style={{ height: field.rest, borderRadius: field.radiusRest }}
      />
    </div>
  );
};

/** All of a post as a sheet shows it, with its actions always in reach. */
export const SheetPost = ({ post, onClose }: SheetPostProps): ReactElement => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const { logEvent } = useLogContext();
  const { getCreativeForTags } = useEngagementAdsContext();
  const { usePostReferrer } = usePostReferrerContext();
  const onReadArticle = useReadArticle({ post, origin: Origin.ArticleModal });
  const Content = POST_CONTENT_MAP[post.type];
  const hasActionBar = post.type !== PostType.Brief;
  usePostReferrer({ post });

  const [logScroll] = useDebounceFn<number>((scrollTop) => {
    logEvent({
      event_name: LogEvent.PageScroll,
      target_type: TargetType.Post,
      target_id: post.id,
      extra: JSON.stringify({ scrollTop }),
    });
  }, 100);

  useEffect(() => {
    const scroller = bodyRef.current?.parentElement;
    const onScroll = () => logScroll(scroller?.scrollTop);
    scroller?.addEventListener('scroll', onScroll, { passive: true });

    return () => scroller?.removeEventListener('scroll', onScroll);
  }, [logScroll]);

  // In an app that shows articles behind the post, Read goes there.
  const onClickCapture = (event: MouseEvent) => {
    const link = (event.target as Element).closest('a')?.href;
    const isArticle =
      !!link && [post.permalink, getReadArticleHref(post)].includes(link);

    if (isArticle && openReadingFromFeed(post, link)) {
      event.preventDefault();
    }
  };

  return (
    <ActivePostContextProvider post={post} hasActionBar={hasActionBar}>
      <LogExtraContextProvider
        selector={() => {
          const creative = isSourceAdFree(post.source)
            ? null
            : getCreativeForTags(post.tags || []);

          return {
            referrer_target_id: post.id,
            referrer_target_type: TargetType.Post,
            ...(creative && getEngagementLogExtra(creative)),
          };
        }}
      >
        <div
          ref={bodyRef}
          onClickCapture={onClickCapture}
          className="flex min-h-full flex-col"
        >
          <div className="sticky top-0 z-2 flex items-center bg-background-default px-4 py-1">
            <ShellSquare aria-label="Close" onClick={onClose}>
              <MiniCloseIcon size={IconSize.Small} />
            </ShellSquare>
            <PostHeaderActions
              post={post}
              onReadArticle={onReadArticle}
              contextMenuId="film-post-actions"
              className="ml-auto"
              inBlock
            />
          </div>
          <Content post={post} origin={Origin.ArticleModal} />
          {hasActionBar && <ActionBar post={post} />}
        </div>
      </LogExtraContextProvider>
    </ActivePostContextProvider>
  );
};
