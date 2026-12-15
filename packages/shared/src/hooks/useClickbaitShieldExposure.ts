import { useAuthContext } from '../contexts/AuthContext';
import { featureClickbaitShieldNewUsers } from '../lib/featureManagement';
import { useConditionalFeature } from './useConditionalFeature';
import { usePlusSubscription } from './usePlusSubscription';

export const isClickbaitShieldExposureOpen = (
  experimentUntil: string | null | undefined,
  now: number = Date.now(),
): boolean => !!experimentUntil && new Date(experimentUntil).getTime() > now;

// Enrolls the user in clickbait_shield_new_users the first time a post with a
// clickbait title is shown to them: the first point where the arms differ.
// Call it only from components that render for clickbait titles. The API
// already decided the arm at signup without allocating, so the value is not
// used here; evaluating the flag is what logs the allocation.
export const useClickbaitShieldExposure = (): void => {
  const { user } = useAuthContext();
  const { isPlus } = usePlusSubscription();

  useConditionalFeature({
    feature: featureClickbaitShieldNewUsers,
    shouldEvaluate:
      !!user &&
      !isPlus &&
      isClickbaitShieldExposureOpen(user.flags?.clickbaitShieldExperimentUntil),
  });
};
