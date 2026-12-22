import { useContext, useMemo } from 'react';
import type {
  InfiniteData,
  QueryClient,
  QueryKey,
} from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useLogContext } from '../contexts/LogContext';
import {
  feedLogExtra,
  optimisticPostUpdateInFeed,
  usePostLogEvent,
} from '../lib/feed';
import type { Post } from '../graphql/posts';
import { PostType, withPostRead } from '../graphql/posts';
import { getFeedApiItemPost } from '../graphql/feed';
import type { Origin } from '../lib/log';
import type { SearchLogExtra } from '../lib/searchLog';
import { ActiveFeedContext } from '../contexts';
import {
  findIndexOfPostInData,
  updateCachedPagePost,
  updateFeedAndAdsCache,
} from '../lib/query';
import { FeedLayoutMobileFeedPages, useFeedLayout } from './useFeedLayout';
import type { FeedData, FeedItemData } from '../graphql/feed';
import { useReadingStreak } from './streaks';
import { isBoostedPostAd } from './useFeed';

interface PostClickOptionalProps {
  skipPostUpdate?: boolean;
  parent_id?: string;
  is_ad?: boolean;
}

export type FeedPostClick = ({
  post,
  row,
  column,
  index,
  optional,
}: {
  post: Post;
  row?: number;
  column?: number;
  index?: number;
  optional?: PostClickOptionalProps;
}) => Promise<void>;

const getFeedQueryKeys = (client: QueryClient): QueryKey[] => {
  return client
    .getQueryCache()
    .findAll()
    .reduce<QueryKey[]>((queryKeys, query) => {
      const key = query.queryKey;
      // filter only query keys for supported feed layout list feeds
      if (
        Array.isArray(key) &&
        key.length > 0 &&
        FeedLayoutMobileFeedPages.has(key[0])
      ) {
        queryKeys.push(key);
      }
      return queryKeys;
    }, []);
};

interface PostItem {
  post?: Post;
  page: number;
  index: number;
}

const findPost = (
  data: InfiniteData<FeedData | FeedItemData>,
  id: string,
): PostItem => {
  const { pageIndex, index } = findIndexOfPostInData(data, id);
  const post =
    pageIndex > -1 && index > -1
      ? getFeedApiItemPost(data.pages[pageIndex].page.edges[index].node)
      : undefined;

  return {
    post: post ?? undefined,
    page: pageIndex,
    index,
  };
};
interface UseOnPostClickProps {
  eventName?: string;
  columns?: number;
  feedName?: string;
  ranking?: string;
  origin?: Origin;
  searchLogExtra?: SearchLogExtra;
}

export default function useOnPostClick({
  eventName = 'go to link',
  columns,
  feedName,
  ranking,
  origin,
  searchLogExtra,
}: UseOnPostClickProps): FeedPostClick {
  const client = useQueryClient();
  const { logEvent } = useLogContext();
  const { checkReadingStreak } = useReadingStreak();
  const { queryKey: feedQueryKey, getItems } = useContext(ActiveFeedContext);
  const { shouldUseListFeedLayout } = useFeedLayout({
    feedRelated: false,
  });
  const postLogEvent = usePostLogEvent();

  return useMemo(
    () =>
      async ({ post, row, column, index, optional }): Promise<void> => {
        logEvent(
          postLogEvent(eventName, post, {
            columns,
            column,
            row,
            index,
            is_ad: optional?.is_ad,
            extra: {
              ...feedLogExtra(
                feedName ?? '',
                ranking,
                searchLogExtra,
                origin,
                undefined,
                optional?.parent_id,
              ).extra,
              feedback: post.type === PostType.Article ? true : undefined,
            },
          }),
        );

        if (optional?.skipPostUpdate) {
          return;
        }

        if (!post.read) {
          checkReadingStreak();
        }

        if (eventName === 'go to link') {
          const mutationHandler = withPostRead;

          if (feedQueryKey) {
            const items = getItems();
            const postIndex = items.findIndex(
              (item) =>
                (item.type === 'post' && item.post.id === post.id) ||
                (item.type === 'ad' && item.ad.data?.post?.id === post.id),
            );

            if (postIndex === -1) {
              return;
            }

            const item = items[postIndex];
            if (item.type === 'post') {
              // For regular posts, use the existing optimistic update
              const updateFeedPost = updateCachedPagePost(feedQueryKey, client);
              const updateFeedPostCache = optimisticPostUpdateInFeed(
                items,
                updateFeedPost,
                mutationHandler,
              );
              await updateFeedPostCache({ index: postIndex });
            } else if (isBoostedPostAd(item)) {
              // For Post Ads, update both feed and ads cache
              updateFeedAndAdsCache(
                post.id,
                feedQueryKey,
                client,
                mutationHandler(item.ad.data?.post),
              );
            }
          } else if (!feedName && shouldUseListFeedLayout) {
            const trySetPostRead = (queryKey: QueryKey, id: string) => {
              const updateFeedPost = updateCachedPagePost(
                queryKey as unknown[],
                client,
              );

              const data =
                client.getQueryData<InfiniteData<FeedData>>(queryKey);
              // A feed in the cache that never loaded (or failed) has no
              // pages to look the post up in.
              if (!data?.pages) {
                return;
              }

              const {
                post: foundPost,
                page,
                index: foundIndex,
              } = findPost(data, id);
              if (foundPost) {
                updateFeedPost(page, foundIndex, {
                  ...foundPost,
                  ...mutationHandler(foundPost),
                });
              }
            };

            getFeedQueryKeys(client).forEach((key) => {
              trySetPostRead(key, post.id);
            });
          }
        }
      },
    [
      client,
      columns,
      eventName,
      feedName,
      feedQueryKey,
      checkReadingStreak,
      shouldUseListFeedLayout,
      getItems,
      ranking,
      origin,
      searchLogExtra,
      logEvent,
      postLogEvent,
    ],
  );
}
