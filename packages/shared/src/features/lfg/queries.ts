import type { QueryClient } from '@tanstack/react-query';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import type { LoggedUser } from '../../lib/user';
import {
  generateQueryKey,
  getNextPageParam,
  RequestKey,
  StaleTime,
} from '../../lib/query';
import {
  getLfgAcceptedReachOuts,
  getLfgBoard,
  getLfgBoardFacets,
  getLfgConversation,
  getLfgHelper,
  getLfgPerson,
  getLfgPost,
  getLfgReachOut,
  getLfgReachOutInbox,
  getLfgReachOutsLeft,
  getLfgStreak,
  getMyLfgPost,
  getMyLfgPosts,
  getLfgReachOutWaitingCount,
  getUserLfgPost,
} from './graphql';
import type { LfgBoardFilters, LfgKind, LfgPost, LfgReachOut } from './types';
import { LfgReachOutStatus } from './types';

type QueryUser = Pick<LoggedUser, 'id'> | undefined;

const lfgKey = (user: QueryUser, ...additional: unknown[]) =>
  generateQueryKey(RequestKey.Lfg, user, ...additional);

export const lfgBoardQueryKey = (user: QueryUser, filters?: LfgBoardFilters) =>
  filters ? lfgKey(user, 'board', filters) : lfgKey(user, 'board');

export const lfgPostQueryKey = (user: QueryUser, id: string) =>
  lfgKey(user, 'post', id);

export const myLfgPostQueryKey = (user: QueryUser) => lfgKey(user, 'my_post');

export const lfgReachOutsLeftQueryKey = (user: QueryUser) =>
  lfgKey(user, 'reach_outs_left');

export const lfgInboxQueryKey = (user: QueryUser, filtered?: boolean) =>
  filtered === undefined
    ? lfgKey(user, 'inbox')
    : lfgKey(user, 'inbox', { filtered });

export const lfgReachOutQueryKey = (user: QueryUser, id: string) =>
  lfgKey(user, 'reach_out', id);

export const lfgHelperQueryKey = (user: QueryUser) => lfgKey(user, 'helper');

export const lfgWaitingCountQueryKey = (user: QueryUser) =>
  lfgKey(user, 'waiting_count');

export const lfgBoardQueryOptions = (
  user: QueryUser,
  filters: LfgBoardFilters,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  infiniteQueryOptions({
    queryKey: lfgBoardQueryKey(user, filters),
    queryFn: ({ pageParam }) =>
      getLfgBoard({ filters, after: pageParam || undefined }),
    initialPageParam: '',
    getNextPageParam: (page) => getNextPageParam(page?.pageInfo),
    staleTime: StaleTime.OneMinute,
    enabled: !!user?.id && enabled,
  });

export const lfgBoardFacetsQueryOptions = (
  user: QueryUser,
  kind: LfgKind | undefined,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  queryOptions({
    queryKey: lfgKey(user, 'facets', kind ?? null),
    queryFn: () => getLfgBoardFacets(kind),
    staleTime: StaleTime.Default,
    enabled: !!user?.id && enabled,
  });

export const lfgPostQueryOptions = (user: QueryUser, id: string) =>
  queryOptions<LfgPost | null>({
    queryKey: lfgPostQueryKey(user, id),
    queryFn: () => getLfgPost(id),
    staleTime: StaleTime.OneMinute,
    enabled: !!user?.id && !!id,
  });

export const myLfgPostQueryOptions = (
  user: QueryUser,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  queryOptions<LfgPost | null>({
    queryKey: myLfgPostQueryKey(user),
    queryFn: getMyLfgPost,
    staleTime: StaleTime.Default,
    enabled: !!user?.id && enabled,
  });

export const lfgWaitingCountQueryOptions = (
  user: QueryUser,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  queryOptions<number>({
    queryKey: lfgWaitingCountQueryKey(user),
    queryFn: getLfgReachOutWaitingCount,
    staleTime: StaleTime.Default,
    enabled: !!user?.id && enabled,
  });

// The open post can be among the newest, so one more than the board lists.
const LFG_PAST_POSTS_FETCHED = 6;

export const myLfgPostsQueryOptions = (user: QueryUser) =>
  queryOptions({
    queryKey: lfgKey(user, 'my_posts'),
    queryFn: () => getMyLfgPosts(LFG_PAST_POSTS_FETCHED),
    staleTime: StaleTime.Default,
    enabled: !!user?.id,
  });

export const userLfgPostQueryKey = (user: QueryUser, userId: string) =>
  lfgKey(user, 'user_post', userId);

export const userLfgPostQueryOptions = (
  user: QueryUser,
  userId: string,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  queryOptions({
    queryKey: userLfgPostQueryKey(user, userId),
    queryFn: () => getUserLfgPost(userId),
    staleTime: StaleTime.Default,
    enabled: !!user?.id && !!userId && enabled,
  });

export const lfgAcceptedReachOutsQueryOptions = (
  user: QueryUser,
  postId: string,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  queryOptions({
    queryKey: lfgKey(user, 'accepted', postId),
    queryFn: () => getLfgAcceptedReachOuts(postId),
    staleTime: StaleTime.OneMinute,
    enabled: !!user?.id && !!postId && enabled,
  });

export const lfgPersonQueryKey = (user: QueryUser, userId: string) =>
  lfgKey(user, 'person', userId);

// What a reach-out carries of the viewer, which the Stand out nudges fill in.
export const lfgPersonQueryOptions = (user: QueryUser, userId: string) =>
  queryOptions({
    queryKey: lfgPersonQueryKey(user, userId),
    queryFn: () => getLfgPerson(userId),
    staleTime: StaleTime.Default,
    enabled: !!user?.id && !!userId,
  });

export const lfgStreakQueryOptions = (user: QueryUser, userId: string) =>
  queryOptions({
    queryKey: lfgKey(user, 'streak', userId),
    queryFn: () => getLfgStreak(userId),
    staleTime: StaleTime.OneHour,
    enabled: !!user?.id && !!userId,
  });

export const lfgReachOutsLeftQueryOptions = (
  user: QueryUser,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  queryOptions<number>({
    queryKey: lfgReachOutsLeftQueryKey(user),
    queryFn: getLfgReachOutsLeft,
    staleTime: StaleTime.OneMinute,
    enabled: !!user?.id && enabled,
  });

export const lfgInboxQueryOptions = (
  user: QueryUser,
  filtered: boolean,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  queryOptions({
    queryKey: lfgInboxQueryKey(user, filtered),
    queryFn: () => getLfgReachOutInbox(filtered),
    staleTime: StaleTime.OneMinute,
    enabled: !!user?.id && enabled,
  });

export const lfgReachOutQueryOptions = (user: QueryUser, id: string) =>
  queryOptions({
    queryKey: lfgReachOutQueryKey(user, id),
    queryFn: () => getLfgReachOut(id),
    staleTime: StaleTime.OneMinute,
    enabled: !!user?.id && !!id,
  });

export const lfgHelperQueryOptions = (
  user: QueryUser,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  queryOptions({
    queryKey: lfgHelperQueryKey(user),
    queryFn: getLfgHelper,
    staleTime: StaleTime.Default,
    enabled: !!user?.id && enabled,
  });

export const lfgConversationQueryOptions = (
  user: QueryUser,
  peerId: string,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  queryOptions({
    queryKey: lfgKey(user, 'conversation', peerId),
    queryFn: () => getLfgConversation(peerId),
    staleTime: StaleTime.Default,
    enabled: !!user?.id && !!peerId && enabled,
  });

// Every list that holds the viewer's own posts.
export const invalidateLfgPostLists = (
  client: QueryClient,
  user: QueryUser,
): void => {
  client.invalidateQueries({ queryKey: lfgBoardQueryKey(user) });
  client.invalidateQueries({ queryKey: myLfgPostQueryKey(user) });
  client.invalidateQueries({ queryKey: lfgKey(user, 'my_posts') });
  client.invalidateQueries({ queryKey: lfgKey(user, 'user_post') });
};

// The post's own page, the board rows and the viewer's open post all show
// the same post, so a change to it lands in every copy.
export const updateLfgPostCaches = (
  client: QueryClient,
  user: QueryUser,
  post: LfgPost,
): void => {
  client.setQueryData(lfgPostQueryKey(user, post.id), post);
  // A mutation's result lacks hasReachOuts, which only the post query asks
  // for.
  client.invalidateQueries({ queryKey: lfgPostQueryKey(user, post.id) });
  invalidateLfgPostLists(client, user);
};

// The board and its facets leave out posts the viewer reported.
export const invalidateLfgBoardQueries = (
  client: QueryClient,
  user: QueryUser,
): void => {
  client.invalidateQueries({ queryKey: lfgBoardQueryKey(user) });
  client.invalidateQueries({ queryKey: lfgKey(user, 'facets') });
};

// The post's counts and, once a reach-out turned into a chat, the
// conversations.
const invalidateLfgReachOutPostQueries = (
  client: QueryClient,
  user: QueryUser,
): void => {
  client.invalidateQueries({ queryKey: lfgBoardQueryKey(user) });
  client.invalidateQueries({ queryKey: myLfgPostQueryKey(user) });
  client.invalidateQueries({ queryKey: lfgKey(user, 'post') });
  client.invalidateQueries({ queryKey: lfgKey(user, 'accepted') });
  client.invalidateQueries({ queryKey: lfgKey(user, 'conversation') });
};

// After a post closing answers all its reach-outs: the inbox and its count,
// the reach-outs and what they change on the post.
export const invalidateLfgReachOutQueries = (
  client: QueryClient,
  user: QueryUser,
): void => {
  client.invalidateQueries({ queryKey: lfgInboxQueryKey(user) });
  client.invalidateQueries({ queryKey: lfgWaitingCountQueryKey(user) });
  client.invalidateQueries({ queryKey: lfgKey(user, 'reach_out') });
  invalidateLfgReachOutPostQueries(client, user);
};

const setLfgReachOutStatus = (
  client: QueryClient,
  user: QueryUser,
  reachOut: LfgReachOut,
  status: LfgReachOutStatus,
): void => {
  const key = lfgReachOutQueryKey(user, reachOut.id);
  const isChanged =
    client.getQueryData<LfgReachOut | null>(key)?.status !== status;
  const isWaiting = status === LfgReachOutStatus.Pending;
  const updated = { ...reachOut, status };

  client.setQueryData<LfgReachOut | null>(key, updated);
  client.setQueryData<LfgReachOut[]>(
    lfgInboxQueryKey(user, !!reachOut.filtered),
    (inbox) => {
      const others = inbox?.filter(({ id }) => id !== reachOut.id);

      return isWaiting && others
        ? [...others, updated].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          )
        : others;
    },
  );

  // The filtered folder stays out of the count.
  if (isChanged && !reachOut.filtered) {
    client.setQueryData<number>(lfgWaitingCountQueryKey(user), (count) =>
      count === undefined ? count : Math.max(0, count + (isWaiting ? 1 : -1)),
    );
  }
};

// After a reach-out is accepted, declined or restored. Set locally rather than
// refetched: the API reads from a replica, so a refetch right away can bring
// the old status back.
export const updateLfgReachOutStatus = (
  client: QueryClient,
  user: QueryUser,
  reachOut: LfgReachOut,
  status: LfgReachOutStatus,
): void => {
  setLfgReachOutStatus(client, user, reachOut, status);
  invalidateLfgReachOutPostQueries(client, user);
};

// Reporting a reach-out also declines everything else its sender has waiting.
export const declineLfgReachOutsFromSender = (
  client: QueryClient,
  user: QueryUser,
  reachOut: LfgReachOut,
): void => {
  const waiting = [false, true].flatMap(
    (filtered) =>
      client.getQueryData<LfgReachOut[]>(lfgInboxQueryKey(user, filtered)) ??
      [],
  );

  [
    reachOut,
    ...waiting.filter(
      ({ id, sender }) =>
        id !== reachOut.id && sender.id === reachOut.sender.id,
    ),
  ].forEach((item) =>
    setLfgReachOutStatus(client, user, item, LfgReachOutStatus.Declined),
  );
  invalidateLfgReachOutPostQueries(client, user);
};
