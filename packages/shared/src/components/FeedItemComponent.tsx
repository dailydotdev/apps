import type { ReactElement, Ref } from 'react';
import React, { memo, useCallback, useImperativeHandle, useRef } from 'react';
import dynamic from 'next/dynamic';
import type { AdSquadItem, FeedItem } from '../hooks/useFeed';
import { isBoostedPostAd, isBoostedSquadAd } from '../hooks/useFeed';
import { PlaceholderGrid } from './cards/placeholder/PlaceholderGrid';
import { PlaceholderList } from './cards/placeholder/PlaceholderList';
import type { Ad, Post, PostItem } from '../graphql/posts';
import { isSocialTwitterPost, PostType } from '../graphql/posts';
import type { LoggedUser } from '../lib/user';
import type { UseLogImpressionProps } from '../hooks/feed/useLogImpression';
import useLogImpression from '../hooks/feed/useLogImpression';
import { useFeedCardWindow } from '../hooks/feed/useFeedCardWindow';
import { useFeedCardReach } from '../hooks/feed/useFeedCardReach';
import type { FeedPostClick } from '../hooks/feed/useFeedOnPostClick';
import { LogEvent, Origin, TargetType } from '../lib/log';
import type { SearchLogExtra } from '../lib/searchLog';
import type { UseVotePost } from '../hooks';
import { useFeedLayout } from '../hooks';
import { FeedItemType } from './cards/common/common';
import { AdGrid } from './cards/ad/AdGrid';
import { AdList } from './cards/ad/AdList';
import type { AdCardProps } from './cards/ad/common/common';
import type { PostClick } from '../lib/click';
import { ArticleList } from './cards/article/ArticleList';
import { ArticleGrid } from './cards/article/ArticleGrid';
import { PostTypeToGridCard } from './cards/common/gridCards';
import type { FeaturedWideColSpan } from './cards/common/featuredWide';
import { PostTypeToWideCard } from './cards/common/wideCards';
import { PostTypeToListCard } from './cards/common/listCards';
import type { UseBookmarkPost } from '../hooks/useBookmarkPost';
import { AdActions } from '../lib/ads';
import { useFeedCardContext } from '../features/posts/FeedCardContext';
import { AdPixel } from './cards/ad/common/AdPixel';
import { AdMeasurement } from './cards/ad/common/AdMeasurement';
import { AdSlot } from './cards/ad/common/AdSlot';
import type { AdSlotRootProps } from './cards/ad/common/AdSlot';
import { AdViewability } from './cards/ad/common/AdViewability';
import type { ViewabilityData } from '../features/monetization/viewability';
import { viewabilityLogExtra } from '../features/monetization/viewability';
import { ActivePostContextProvider } from '../contexts/ActivePostContext';
import { LogExtraContextProvider } from '../contexts/LogExtraContext';
import { SquadAdList } from './cards/ad/squad/SquadAdList';
import { SquadAdGrid } from './cards/ad/squad/SquadAdGrid';
import {
  adLogEvent,
  feedHighlightsLogEvent,
  feedLogExtra,
  postLogEvent,
} from '../lib/feed';
import {
  findCreativeForTags,
  getEngagementLogExtra,
} from '../lib/engagementAds';
import { useEngagementAdsContext } from '../contexts/EngagementAdsContext';
import { useLogContext } from '../contexts/LogContext';
import { isSourceSquadOrMachine } from '../graphql/sources';
import { HighlightGrid } from './cards/highlight/HighlightGrid';
import { HighlightList } from './cards/highlight/HighlightList';
import { FeedSurveyGrid } from './cards/survey/FeedSurveyGrid';
import { FeedSurveyList } from './cards/survey/FeedSurveyList';
import { getHighlightIds, getHighlightIdsKey } from '../graphql/highlights';

const AgentFeedCard = dynamic(() =>
  import(
    /* webpackChunkName: "agentFeedCard" */ '../features/agentstore/components/AgentFeedCard'
  ).then((mod) => mod.AgentFeedCard),
);

// Only Debug mode lays it over the cards, so readers without it never
// download it.
const FeedExplainCard = dynamic(() =>
  import(
    /* webpackChunkName: "feedExplainCard" */ '../features/feedExplain/components/FeedExplainCard'
  ).then((mod) => mod.FeedExplainCard),
);

export type FeedItemComponentProps = {
  item: FeedItem;
  index: number;
  row: number;
  column: number;
  columns: number;
  openNewTab: boolean;
  menuOpened: boolean;
  user: LoggedUser | undefined;
  feedName: string;
  ranking?: string;
  onPostClick: PostClick;
  onReadArticleClick: FeedPostClick;
  onShare: (post: Post, row?: number, column?: number) => void;
  onMenuClick: (
    e: React.MouseEvent,
    index: number,
    row: number,
    column: number,
  ) => void;
  onCopyLinkClick: (
    e: React.MouseEvent,
    post: Post,
    index: number,
    row: number,
    column: number,
  ) => void;
  onCommentClick: (
    post: Post,
    index: number,
    row: number,
    column: number,
    isAd?: boolean,
  ) => unknown;
  virtualizedNumCards: number;
  disableAdRefresh?: boolean;
  /**
   * When set, render the post as a wide featured highlight card spanning
   * the given number of grid columns. Only used for article-like post
   * types with an active `hero`.
   */
  wideColSpan?: FeaturedWideColSpan;
  /** Set on search feeds so impressions can be joined to the query. */
  searchLogExtra?: SearchLogExtra;
  /** Debug mode: the card's explanation covers it. */
  isExplaining?: boolean;
  /** Long feeds: a post far from the viewport gives up its card. */
  isWindowed?: boolean;
  /** Rails: a card past the first page mounts once it is about to scroll in. */
  isDeferred?: boolean;
} & Pick<UseVotePost, 'toggleUpvote' | 'toggleDownvote'> &
  Pick<UseBookmarkPost, 'toggleBookmark'>;

export function getFeedItemKey(item: FeedItem, index: number): string {
  switch (item.type) {
    case 'post':
      return item.post.id;
    case 'highlight':
      return getHighlightIdsKey(item.highlights) || `highlight-${index}`;
    case 'survey':
      return `survey-${item.survey.id}`;
    case 'agent':
      return `agent-${item.agent.id}`;
    case 'ad':
      return `ad-${index}`;
    default:
      return `placeholder-${index}`;
  }
}

const getPostTypeForCard = (post?: Post): PostType => {
  if (!post) {
    return PostType.Article;
  }

  if (isSocialTwitterPost(post)) {
    return PostType.SocialTwitter;
  }

  return post.type;
};

type GetTagsProps = {
  isListFeedLayout: boolean;
  shouldUseListMode: boolean;
  postType: PostType;
};

const getTags = ({
  isListFeedLayout,
  shouldUseListMode,
  postType,
}: GetTagsProps) => {
  const useListCards = isListFeedLayout || shouldUseListMode;

  return {
    PostTag: useListCards
      ? (PostTypeToListCard[postType] ?? ArticleList)
      : (PostTypeToGridCard[postType] ?? ArticleGrid),
    AdTag: useListCards ? AdList : AdGrid,
    SquadAdTag: useListCards ? SquadAdList : SquadAdGrid,
    PlaceholderTag: useListCards ? PlaceholderList : PlaceholderGrid,
  };
};

export const withFeedLogExtraContext = (
  WrappedComponent: typeof FeedItemComponent,
): typeof FeedItemComponent => {
  const WithFeedLogExtraContext = (
    props: FeedItemComponentProps,
  ): ReactElement | null => {
    const { item } = props;
    const { creatives } = useEngagementAdsContext();

    if ([FeedItemType.Ad, FeedItemType.Post].includes(item?.type)) {
      return (
        <LogExtraContextProvider
          selector={() => {
            const extraData: Record<string, unknown> = {};

            if (item.type === FeedItemType.Ad && item.ad?.generationId) {
              extraData.gen_id = item.ad.generationId;
            }

            if (item.type === FeedItemType.Post || isBoostedPostAd(item)) {
              const post =
                item.type === FeedItemType.Post
                  ? item.post
                  : item.ad.data?.post;

              extraData.referrer_target_id = post?.id;
              extraData.referrer_target_type = post?.id
                ? TargetType.Post
                : undefined;

              if (
                item.type === FeedItemType.Post &&
                post?.tags &&
                creatives.length > 0
              ) {
                const creative = findCreativeForTags(creatives, post.tags);
                if (creative) {
                  Object.assign(extraData, getEngagementLogExtra(creative));
                }
              }
            }

            if (isBoostedSquadAd(item)) {
              const source = item.ad.data?.source;

              extraData.referrer_target_id = source?.id;
              extraData.referrer_target_type = source?.id
                ? TargetType.Source
                : undefined;
            }

            return extraData;
          }}
        >
          <WrappedComponent {...props} />
        </LogExtraContextProvider>
      );
    }

    return <WrappedComponent {...props} />;
  };

  WithFeedLogExtraContext.displayName = 'WithFeedLogExtraContext';

  return WithFeedLogExtraContext;
};

type InViewRef = (node?: Element | null) => void;

type FeedItemContentProps = FeedItemComponentProps & { inViewRef: InViewRef };

function FeedItemContent({
  item,
  index,
  row,
  column,
  columns,
  openNewTab,
  menuOpened,
  user,
  feedName,
  ranking,
  toggleUpvote,
  toggleDownvote,
  onPostClick,
  onShare,
  onCopyLinkClick,
  toggleBookmark,
  onMenuClick,
  onCommentClick,
  onReadArticleClick,
  virtualizedNumCards,
  wideColSpan,
  searchLogExtra,
  isExplaining = false,
  inViewRef,
}: FeedItemContentProps): ReactElement | null {
  const { logEvent } = useLogContext();
  const { shouldUseListFeedLayout, shouldUseListMode } = useFeedLayout();
  const { boostedBy } = useFeedCardContext();

  if (item.type === FeedItemType.Survey) {
    const SurveyTag =
      shouldUseListFeedLayout || shouldUseListMode
        ? FeedSurveyList
        : FeedSurveyGrid;

    return (
      <SurveyTag
        survey={item.survey}
        feedMeta={item.feedMeta}
        feedName={feedName}
        ranking={ranking}
        columns={virtualizedNumCards}
        column={column}
        row={row}
      />
    );
  }

  if (item.type === FeedItemType.Highlight) {
    const HighlightTag =
      shouldUseListFeedLayout || shouldUseListMode
        ? HighlightList
        : HighlightGrid;
    const highlightIds = getHighlightIds(item.highlights);

    return (
      <HighlightTag
        ref={inViewRef}
        highlights={item.highlights}
        onReadAllClick={() => {
          logEvent(
            feedHighlightsLogEvent(LogEvent.Click, {
              columns: virtualizedNumCards,
              column,
              row,
              feedName,
              ranking,
              action: 'read_all_click',
              count: item.highlights.length,
              highlightIds,
              feedMeta: item.feedMeta,
            }),
          );
        }}
        onHighlightClick={(highlight, position) => {
          logEvent(
            feedHighlightsLogEvent(LogEvent.Click, {
              columns: virtualizedNumCards,
              column,
              row,
              feedName,
              ranking,
              action: 'highlight_click',
              position,
              count: item.highlights.length,
              clickedHighlight: highlight,
              highlightIds,
              feedMeta: item.feedMeta,
            }),
          );
        }}
      />
    );
  }

  if (item.type === FeedItemType.Agent) {
    return (
      <AgentFeedCard
        agent={item.agent}
        position={index}
        isList={shouldUseListFeedLayout || shouldUseListMode}
      />
    );
  }

  const { PostTag, AdTag, SquadAdTag, PlaceholderTag } = getTags({
    isListFeedLayout: shouldUseListFeedLayout,
    shouldUseListMode,
    postType: getPostTypeForCard(
      isBoostedPostAd(item) ? item.ad.data?.post : (item as PostItem).post,
    ),
  });

  const onAdAction = (
    action: AdActions,
    ad: Ad,
    extra?: Record<string, unknown>,
  ) => {
    logEvent(
      adLogEvent(action, ad, {
        columns: virtualizedNumCards,
        column,
        row,
        extra: { ...feedLogExtra(feedName, ranking).extra, ...extra },
      }),
    );
  };

  const onAdViewable = (ad: Ad, data: ViewabilityData) =>
    onAdAction(AdActions.Viewable, ad, viewabilityLogExtra(data));

  if (item.type === FeedItemType.Ad && isBoostedSquadAd(item)) {
    return (
      <SquadAdTag
        item={item as AdSquadItem}
        onClickAd={() => onAdAction(AdActions.Click, item.ad)}
        onMount={() => onAdAction(AdActions.Impression, item.ad)}
        onViewable={(data) => onAdViewable(item.ad, data)}
      />
    );
  }

  if (item.type === FeedItemType.Post || isBoostedPostAd(item)) {
    const itemPost =
      item.type === FeedItemType.Post ? item.post : item.ad.data?.post;

    if (!itemPost) {
      return <PlaceholderTag />;
    }

    if (
      !!itemPost.pinnedAt &&
      itemPost.source?.currentMember?.flags?.collapsePinnedPosts
    ) {
      return null;
    }

    const postCardProps = {
      enableSourceHeader:
        feedName !== 'squad' && isSourceSquadOrMachine(itemPost.source),
      ref: inViewRef,
      post: { ...itemPost },
      'data-testid': 'postItem',
      onUpvoteClick: (post: Post, origin = Origin.Feed) => {
        toggleUpvote({
          payload: post,
          origin,
          opts: { columns, column, row },
        });
      },
      onDownvoteClick: (post: Post, origin = Origin.Feed) => {
        toggleDownvote({
          payload: post,
          origin,
          opts: { columns, column, row },
        });
      },
      onPostClick: (post: Post, event?: React.MouseEvent) =>
        onPostClick(post, index, row, column, false, event),
      onPostAuxClick: (post: Post) =>
        onPostClick(post, index, row, column, true),
      onReadArticleClick: () =>
        onReadArticleClick(itemPost, index, row, column),
      onShare: (post: Post) => onShare(post, row, column),
      onBookmarkClick: (post: Post, origin = Origin.Feed) => {
        toggleBookmark({
          post,
          origin,
          opts: { columns, column, row },
        });
      },
      openNewTab,
      enableMenu: !!user,
      onMenuClick: (event: React.MouseEvent) =>
        onMenuClick(event, index, row, column),
      onCopyLinkClick: (event: React.MouseEvent, post: Post) =>
        onCopyLinkClick(event, post, index, row, column),
      menuOpened,
      onCommentClick: (post: Post) =>
        onCommentClick(post, index, row, column, !!boostedBy),
      onTldrExpand: (post: Post) =>
        logEvent(
          postLogEvent(LogEvent.ExpandTldr, post, {
            columns,
            column,
            row,
            index,
            ...feedLogExtra(feedName, ranking, searchLogExtra),
            is_ad: !!boostedBy,
          }),
        ),
      eagerLoadImage: row === 0 && column === 0,
    };

    const isWidenedFeaturedPost =
      item.type === FeedItemType.Post && !!wideColSpan && wideColSpan > 1;
    const WideCard = isWidenedFeaturedPost
      ? PostTypeToWideCard[itemPost.type]
      : undefined;
    // Only posts of the explained For You feed carry `explain`, null included.
    const explainCard = isExplaining &&
      item.type === FeedItemType.Post &&
      itemPost.explain !== undefined && (
        <FeedExplainCard
          post={itemPost}
          explain={itemPost.explain}
          isList={shouldUseListFeedLayout || shouldUseListMode}
        />
      );

    const card = (slotProps: AdSlotRootProps = {}) => (
      <ActivePostContextProvider post={itemPost}>
        {WideCard ? (
          <WideCard {...postCardProps} wideColSpan={wideColSpan}>
            {explainCard}
          </WideCard>
        ) : (
          <PostTag {...postCardProps} domProps={slotProps}>
            {explainCard}
            {item.type === FeedItemType.Ad && (
              <>
                <AdPixel ad={item.ad} />
                <AdMeasurement ad={item.ad} />
                <AdViewability
                  ad={item.ad}
                  onViewable={(data) => onAdViewable(item.ad, data)}
                />
              </>
            )}
          </PostTag>
        )}
      </ActivePostContextProvider>
    );
    return item.type === FeedItemType.Ad ? (
      <AdSlot ad={item.ad}>{card}</AdSlot>
    ) : (
      card()
    );
  }

  switch (item.type) {
    case FeedItemType.Ad: {
      const AdComponent = AdTag as React.ForwardRefExoticComponent<
        AdCardProps & React.RefAttributes<Element>
      >;
      return (
        <AdComponent
          ref={inViewRef}
          ad={item.ad}
          index={item.index}
          feedIndex={index}
          onLinkClick={(ad: Ad) => onAdAction(AdActions.Click, ad)}
          onViewable={onAdViewable}
        />
      );
    }
    default:
      return <PlaceholderTag />;
  }
}

// The feed rebuilds every item whenever a page or an ad lands, so a card
// compares what its item holds rather than the item itself.
const isSameItem = (prev: FeedItem, next: FeedItem): boolean => {
  if (prev.type === FeedItemType.Post && next.type === FeedItemType.Post) {
    return (
      prev.post === next.post &&
      prev.page === next.page &&
      prev.index === next.index
    );
  }

  if (prev.type === FeedItemType.Ad && next.type === FeedItemType.Ad) {
    return prev.ad === next.ad && prev.index === next.index;
  }

  return prev === next;
};

const hasSameProps = <T extends { item: FeedItem }>(
  prev: T,
  next: T,
): boolean =>
  (Object.keys(next) as (keyof T)[]).every((key) =>
    key === 'item' ? isSameItem(prev.item, next.item) : prev[key] === next[key],
  );

type FeedItemImpressionProps = UseLogImpressionProps & {
  trackerRef: Ref<InViewRef>;
};

// Renders nothing, so a card scrolling in or out of view updates this instead
// of the whole card.
const FeedItemImpression = ({
  trackerRef,
  ...props
}: FeedItemImpressionProps): null => {
  const inViewRef = useLogImpression(props);
  useImperativeHandle(trackerRef, () => inViewRef, [inViewRef]);

  return null;
};

type FeedItemCardProps = Omit<
  FeedItemComponentProps,
  'isWindowed' | 'isDeferred'
> & {
  windowRef: InViewRef;
};

// The tracker leaves with the card: left behind, it keeps the card's element.
const FeedItemCard = memo(
  ({ windowRef, ...props }: FeedItemCardProps): ReactElement => {
    const {
      item,
      index,
      columns,
      column,
      row,
      feedName,
      ranking,
      wideColSpan,
      searchLogExtra,
      isExplaining,
    } = props;
    const trackerRef = useRef<InViewRef>(null);
    const inViewRef = useCallback<InViewRef>(
      (node) => {
        trackerRef.current?.(node);
        windowRef(node);
      },
      [windowRef],
    );

    return (
      <>
        {/* First, so it is there when the card attaches its ref. */}
        <FeedItemImpression
          trackerRef={trackerRef}
          item={item}
          index={index}
          columns={columns}
          column={column}
          row={row}
          feedName={feedName}
          ranking={ranking}
          highlightColSpan={wideColSpan}
          searchLogExtra={searchLogExtra}
          isExplaining={isExplaining}
        />
        <FeedItemContent {...props} inViewRef={inViewRef} />
      </>
    );
  },
  hasSameProps,
);

FeedItemCard.displayName = 'FeedItemCard';

const FeedItemComponent = ({
  isWindowed = false,
  isDeferred = false,
  ...props
}: FeedItemComponentProps): ReactElement | null => {
  // Ads stay: mounting one again would fire its impression pixels again.
  const { item } = props;
  const { heldHeight, windowRef } = useFeedCardWindow({
    post: item.type === FeedItemType.Post ? item.post : undefined,
    isEnabled: isWindowed,
  });
  const { isReached, reachRef } = useFeedCardReach(isDeferred);

  if (!isReached) {
    // A grid cell of its own, so the rail keeps its width and snap points.
    return <div ref={reachRef} aria-hidden className="snap-start" />;
  }

  if (heldHeight !== undefined) {
    // Never a scroll anchor: it is gone once its card is back, and the browser
    // would move the page to make up for it.
    return (
      <div
        ref={windowRef}
        aria-hidden
        data-testid="feedItemHolder"
        style={{ height: heldHeight, overflowAnchor: 'none' }}
      />
    );
  }

  return <FeedItemCard {...props} windowRef={windowRef} />;
};

export default memo(withFeedLogExtraContext(FeedItemComponent), hasSameProps);
