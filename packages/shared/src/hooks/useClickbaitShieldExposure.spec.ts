import { renderHook } from '@testing-library/react';
import { useAuthContext } from '../contexts/AuthContext';
import { usePlusSubscription } from './usePlusSubscription';
import { useConditionalFeature } from './useConditionalFeature';
import {
  isClickbaitShieldExposureOpen,
  useClickbaitShieldExposure,
} from './useClickbaitShieldExposure';
import { featureClickbaitShieldNewUsers } from '../lib/featureManagement';

jest.mock('../contexts/AuthContext', () => ({ useAuthContext: jest.fn() }));
jest.mock('./usePlusSubscription', () => ({ usePlusSubscription: jest.fn() }));
jest.mock('./useConditionalFeature', () => ({
  useConditionalFeature: jest.fn(),
}));

const DAY = 24 * 60 * 60 * 1000;

const evaluateExposure = ({
  user = { id: 'u1', flags: {} as Record<string, unknown> },
  isPlus = false,
}: {
  user?: { id: string; flags: Record<string, unknown> } | null;
  isPlus?: boolean;
}) => {
  (useAuthContext as jest.Mock).mockReturnValue({ user });
  (usePlusSubscription as jest.Mock).mockReturnValue({ isPlus });
  renderHook(() => useClickbaitShieldExposure());

  return (useConditionalFeature as jest.Mock).mock.calls.at(-1)[0];
};

const open = () => new Date(Date.now() + DAY).toISOString();

describe('useClickbaitShieldExposure', () => {
  beforeEach(() => jest.clearAllMocks());

  it('evaluates the experiment flag inside the exposure window', () => {
    const args = evaluateExposure({
      user: { id: 'u1', flags: { clickbaitShieldExperimentUntil: open() } },
    });

    expect(args).toEqual({
      feature: featureClickbaitShieldNewUsers,
      shouldEvaluate: true,
    });
  });

  it('does not enroll users without an exposure window', () => {
    expect(evaluateExposure({}).shouldEvaluate).toBe(false);
  });

  it('does not enroll after the window closes', () => {
    const args = evaluateExposure({
      user: {
        id: 'u1',
        flags: {
          clickbaitShieldExperimentUntil: new Date(
            Date.now() - DAY,
          ).toISOString(),
        },
      },
    });

    expect(args.shouldEvaluate).toBe(false);
  });

  it('does not enroll Plus users', () => {
    const args = evaluateExposure({
      isPlus: true,
      user: { id: 'u1', flags: { clickbaitShieldExperimentUntil: open() } },
    });

    expect(args.shouldEvaluate).toBe(false);
  });

  it('does not enroll logged-out users', () => {
    expect(evaluateExposure({ user: null }).shouldEvaluate).toBe(false);
  });

  it('reads the window end', () => {
    expect(isClickbaitShieldExposureOpen(null)).toBe(false);
    expect(isClickbaitShieldExposureOpen(open())).toBe(true);
  });
});
