import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { RecommendedMentionsData } from '../../graphql/comments';
import { RECOMMEND_MENTIONS_QUERY } from '../../graphql/comments';
import type { UserShortProfile } from '../../lib/user';
import { LogEvent } from '../../lib/log';
import { useAuthContext } from '../../contexts/AuthContext';
import { useLogContext } from '../../contexts/LogContext';
import { useRequestProtocol } from '../useRequestProtocol';

export const matchesMentionQuery = (
  user: Pick<UserShortProfile, 'username' | 'name'>,
  query: string,
): boolean => {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  const name = user.name?.toLowerCase() ?? '';

  return (
    user.username.toLowerCase().startsWith(normalized) ||
    name.replace(/\s/g, '').startsWith(normalized) ||
    name.split(/\s+/).some((word) => word.startsWith(normalized))
  );
};

interface UseRecommendedMentionsProps {
  enabled: boolean;
  query?: string;
  postId?: string;
  sourceId?: string;
  // The comment being replied to, so its author and thread rank first
  commentId?: string;
}

interface UseRecommendedMentions {
  mentions: UserShortProfile[];
  logSelect: (mention: UserShortProfile, position: number) => void;
  logDismiss: () => void;
}

export const useRecommendedMentions = ({
  enabled,
  query,
  postId,
  sourceId,
  commentId,
}: UseRecommendedMentionsProps): UseRecommendedMentions => {
  const { user } = useAuthContext();
  const { requestMethod } = useRequestProtocol();
  const { logEvent } = useLogContext();
  const key = ['user', query, postId, sourceId, commentId];

  const { data } = useQuery<RecommendedMentionsData>({
    queryKey: key,
    queryFn: () => {
      if (!requestMethod) {
        throw new Error('requestMethod is not initialized');
      }

      return requestMethod(
        RECOMMEND_MENTIONS_QUERY,
        { postId, query, sourceId, commentId },
        { requestKey: JSON.stringify(key) },
      );
    },
    enabled:
      enabled && !!user && !!requestMethod && typeof query !== 'undefined',
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    // Narrow the last results locally while the server answers, so the list
    // reacts on every keystroke instead of flashing empty.
    placeholderData: (previous) =>
      previous && typeof query !== 'undefined'
        ? {
            recommendedMentions: previous.recommendedMentions.filter(
              (mention) => matchesMentionQuery(mention, query),
            ),
          }
        : undefined,
  });

  const mentions = useMemo(
    () =>
      (data?.recommendedMentions ?? []).filter(
        (mention) => mention.id !== user?.id,
      ),
    [data, user?.id],
  );

  const logSelect = useCallback(
    (mention: UserShortProfile, position: number) =>
      logEvent({
        event_name: LogEvent.SelectMention,
        target_id: mention.id,
        extra: JSON.stringify({
          position,
          suggestions: mentions.length,
          query_length: query?.length ?? 0,
          post_id: postId,
          is_reply: !!commentId,
        }),
      }),
    [logEvent, mentions.length, query, postId, commentId],
  );

  const logDismiss = useCallback(() => {
    if (!mentions.length) {
      return;
    }

    logEvent({
      event_name: LogEvent.DismissMention,
      extra: JSON.stringify({
        suggestions: mentions.length,
        query_length: query?.length ?? 0,
        post_id: postId,
        is_reply: !!commentId,
      }),
    });
  }, [logEvent, mentions.length, query, postId, commentId]);

  return { mentions, logSelect, logDismiss };
};
