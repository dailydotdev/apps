import { queryOptions, useQuery } from '@tanstack/react-query';
import { generateQueryKey, RequestKey, StaleTime } from '../../lib/query';
import type { UserAchievement } from '../../graphql/user/achievements';
import { getUserAchievements } from '../../graphql/user/achievements';

interface UseProfileAchievementsResult {
  achievements: UserAchievement[] | undefined;
  unlockedCount: number;
  totalCount: number;
  /** XP from unlocked achievements only, not the user's whole balance. */
  totalAchievementXp: number;
  isPending: boolean;
  isError: boolean;
}

export const profileAchievementsQueryOptions = (user?: { id: string } | null) =>
  queryOptions({
    queryKey: generateQueryKey(
      RequestKey.UserAchievements,
      user ?? undefined,
      'profile',
    ),
    queryFn: () => {
      if (!user?.id) {
        throw new Error('Cannot load profile achievements without a user id.');
      }

      return getUserAchievements(user.id);
    },
    staleTime: StaleTime.Default,
  });

export function useProfileAchievements(
  user?: { id: string } | null,
  shouldQuery = true,
): UseProfileAchievementsResult {
  const { data, isPending, isError } = useQuery({
    ...profileAchievementsQueryOptions(user),
    enabled: !!user?.id && shouldQuery,
  });

  const unlocked = data?.filter((a) => a.unlockedAt !== null) ?? [];
  const unlockedCount = unlocked.length;
  const totalCount = data?.length ?? 0;
  const totalAchievementXp = unlocked.reduce(
    (sum, a) => sum + (a.achievement.xp ?? 0),
    0,
  );

  return {
    achievements: data,
    unlockedCount,
    totalCount,
    totalAchievementXp,
    isPending,
    isError,
  };
}
