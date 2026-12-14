import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthContext } from '../../contexts/AuthContext';
import {
  getTrackedAchievement,
  trackAchievement as trackAchievementRequest,
} from '../../graphql/user/achievements';
import type { UserAchievement } from '../../graphql/user/achievements';
import { generateQueryKey, RequestKey, StaleTime } from '../../lib/query';

interface UseTrackedAchievementResult {
  trackedAchievement: UserAchievement | null | undefined;
  trackAchievement: (achievementId: string) => Promise<void>;
}

export const useTrackedAchievement = (
  profileUserId?: string,
): UseTrackedAchievementResult => {
  const queryClient = useQueryClient();
  const { user: loggedUser } = useAuthContext();

  const trackedAchievementQueryKey = generateQueryKey(
    RequestKey.TrackedAchievement,
    loggedUser,
    'profile',
  );

  const userAchievementsQueryKey = profileUserId
    ? generateQueryKey(
        RequestKey.UserAchievements,
        { id: profileUserId },
        'profile',
      )
    : null;

  const { data } = useQuery({
    queryKey: trackedAchievementQueryKey,
    queryFn: getTrackedAchievement,
    staleTime: StaleTime.Default,
    enabled: !!loggedUser?.id,
  });

  const { mutateAsync: trackMutation } = useMutation({
    mutationFn: trackAchievementRequest,
    onSuccess: (achievement) => {
      queryClient.setQueryData(trackedAchievementQueryKey, achievement);

      if (userAchievementsQueryKey) {
        queryClient.invalidateQueries({ queryKey: userAchievementsQueryKey });
      }
    },
  });

  const trackAchievement = useCallback(
    async (achievementId: string) => {
      if (!loggedUser?.id) {
        throw new Error('Only authenticated users can track achievements.');
      }

      await trackMutation(achievementId);
    },
    [loggedUser?.id, trackMutation],
  );

  return {
    trackedAchievement: data,
    trackAchievement,
  };
};
