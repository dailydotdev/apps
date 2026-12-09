import { useAuthContext } from '../../contexts/AuthContext';
import { useSettingsContext } from '../../contexts/SettingsContext';
import type { StreakGoal } from '../../graphql/settings';
import type { StreakGoalProgress } from '../../lib/streakGoal';
import { getStreakGoalProgress, isStreakGoal } from '../../lib/streakGoal';

interface UseStreakGoal {
  // Logged in, settings loaded and reading streaks on
  isEnabled: boolean;
  goal: StreakGoal | null;
  // Null unless a goal is set and 0 < current < goal
  progress: StreakGoalProgress | null;
}

export const useStreakGoal = (current?: number): UseStreakGoal => {
  const { user } = useAuthContext();
  const { loadedSettings, optOutReadingStreak, streakGoal } =
    useSettingsContext();
  const isEnabled = !!user && loadedSettings && !optOutReadingStreak;
  const goal = isEnabled && isStreakGoal(streakGoal) ? streakGoal : null;

  return {
    isEnabled,
    goal,
    progress: getStreakGoalProgress(current, goal),
  };
};
