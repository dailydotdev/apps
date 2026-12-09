import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getAchievementTracker } from '../../graphql/user/achievements';
import { generateQueryKey, RequestKey, StaleTime } from '../../lib/query';
import { disabledRefetch } from '../../lib/func';
import { useAuthContext } from '../../contexts/AuthContext';

interface UseAchievementTracker {
  isPending: boolean;
  unlockedCount: number;
  totalCount: number;
}

export const useAchievementTracker = (
  shouldQuery: boolean,
): UseAchievementTracker => {
  const queryClient = useQueryClient();
  const { user } = useAuthContext();
  const enabled = !!user?.id && shouldQuery;

  const { data, isPending } = useQuery({
    queryKey: generateQueryKey(RequestKey.AchievementTracker, user),
    queryFn: async () => {
      const result = await getAchievementTracker();

      queryClient.setQueryData(
        generateQueryKey(RequestKey.TrackedAchievement, user, 'profile'),
        result.trackedAchievement,
      );

      return result;
    },
    staleTime: StaleTime.Default,
    retry: false,
    enabled,
    ...disabledRefetch,
  });

  return {
    isPending: enabled && isPending,
    unlockedCount: data?.userAchievementStats?.unlockedCount ?? 0,
    totalCount: data?.userAchievementStats?.totalAchievements ?? 0,
  };
};
