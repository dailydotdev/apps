import { renderHook } from '@testing-library/react';
import { useAuthContext } from '../contexts/AuthContext';
import { usePlusSubscription } from './usePlusSubscription';
import {
  ClickbaitShieldSource,
  useClickbaitShieldAccess,
} from './useClickbaitShieldAccess';

jest.mock('../contexts/AuthContext', () => ({ useAuthContext: jest.fn() }));
jest.mock('./usePlusSubscription', () => ({ usePlusSubscription: jest.fn() }));

const DAY = 24 * 60 * 60 * 1000;

const setup = ({
  isPlus = false,
  trialUntil,
}: {
  isPlus?: boolean;
  trialUntil?: string | null;
}) => {
  (useAuthContext as jest.Mock).mockReturnValue({
    user: { id: 'u1', flags: { clickbaitShieldTrialUntil: trialUntil } },
  });
  (usePlusSubscription as jest.Mock).mockReturnValue({ isPlus });

  return renderHook(() => useClickbaitShieldAccess()).result.current;
};

describe('useClickbaitShieldAccess', () => {
  it('gives no access without Plus or a trial', () => {
    expect(setup({})).toEqual({
      hasAccess: false,
      isTrialActive: false,
      hasTrialEnded: false,
      trialDaysLeft: 0,
      source: undefined,
    });
  });

  it('gives access to Plus users', () => {
    const result = setup({ isPlus: true });
    expect(result.hasAccess).toBe(true);
    expect(result.source).toBe(ClickbaitShieldSource.Plus);
  });

  it('gives access during the trial', () => {
    const result = setup({
      trialUntil: new Date(Date.now() + 3 * DAY - 1000).toISOString(),
    });
    expect(result.hasAccess).toBe(true);
    expect(result.isTrialActive).toBe(true);
    expect(result.trialDaysLeft).toBe(3);
    expect(result.source).toBe(ClickbaitShieldSource.Trial);
  });

  it('marks the trial as ended once it expires', () => {
    const result = setup({
      trialUntil: new Date(Date.now() - DAY).toISOString(),
    });
    expect(result.hasAccess).toBe(false);
    expect(result.hasTrialEnded).toBe(true);
  });

  it('prefers Plus over an ended trial', () => {
    const result = setup({
      isPlus: true,
      trialUntil: new Date(Date.now() - DAY).toISOString(),
    });
    expect(result.hasAccess).toBe(true);
    expect(result.hasTrialEnded).toBe(false);
  });
});
