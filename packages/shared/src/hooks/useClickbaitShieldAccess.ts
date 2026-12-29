import { useAuthContext } from '../contexts/AuthContext';
import { usePlusSubscription } from './usePlusSubscription';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export enum ClickbaitShieldSource {
  Plus = 'plus',
  Trial = 'trial',
}

interface UseClickbaitShieldAccess {
  // Plus, or a new user inside the clickbait_shield_new_users trial
  hasAccess: boolean;
  isTrialActive: boolean;
  // The trial ran out and the user didn't upgrade
  hasTrialEnded: boolean;
  trialDaysLeft: number;
  source?: ClickbaitShieldSource;
}

// The API sets user.flags.clickbaitShieldTrialUntil at signup for the
// clickbait_shield_new_users treatment and serves smart titles until then.
export const useClickbaitShieldAccess = (): UseClickbaitShieldAccess => {
  const { user } = useAuthContext();
  const { isPlus } = usePlusSubscription();
  const trialUntil = user?.flags?.clickbaitShieldTrialUntil;
  const msLeft = trialUntil ? new Date(trialUntil).getTime() - Date.now() : 0;
  const isTrialActive = !isPlus && msLeft > 0;
  const hasTrialEnded = !isPlus && !!trialUntil && !isTrialActive;
  let source: ClickbaitShieldSource | undefined;

  if (isPlus) {
    source = ClickbaitShieldSource.Plus;
  } else if (isTrialActive) {
    source = ClickbaitShieldSource.Trial;
  }

  return {
    hasAccess: isPlus || isTrialActive,
    isTrialActive,
    hasTrialEnded,
    trialDaysLeft: isTrialActive ? Math.ceil(msLeft / ONE_DAY_MS) : 0,
    source,
  };
};
