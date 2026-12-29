import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { FunnelHeroLanding } from './FunnelHeroLanding';
import type { FunnelStepHeroLanding } from '../types/funnel';
import { FunnelStepType } from '../types/funnel';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useOnboardingActions } from '../../../hooks/auth';
import { useIsOnboardingFunnel } from '../shared/FunnelStepDots';
import { AuthDisplay } from '../../../components/auth/common';

jest.mock('../../../contexts/AuthContext');
jest.mock('../../../hooks/auth');
jest.mock('../shared/FunnelStepDots');
jest.mock('../../../hooks', () => ({
  ...jest.requireActual('../../../hooks'),
  useViewSize: jest.fn().mockReturnValue(false),
}));

jest.mock('../components/OnboardingSignupHero', () => ({
  OnboardingSignupHero: ({
    background,
    children,
    onBack,
  }: {
    background?: string;
    children?: React.ReactNode;
    onBack?: () => void;
  }) => (
    <div data-background={background} data-testid="signup-hero">
      {onBack && (
        <button type="button" onClick={onBack}>
          Go back
        </button>
      )}
      {children}
    </div>
  ),
}));

jest.mock('../../../components/auth/AuthOptions', () => {
  const { AuthDisplay: Display } = jest.requireActual(
    '../../../components/auth/common',
  );

  const MockAuthOptions = ({
    signupStyle,
    defaultDisplay,
    forceDefaultDisplay,
    onAuthStateUpdate,
  }: {
    signupStyle?: string;
    defaultDisplay?: string;
    forceDefaultDisplay?: boolean;
    onAuthStateUpdate?: (props: Record<string, unknown>) => void;
  }) => {
    return (
      <div
        data-default-display={defaultDisplay}
        data-force-default-display={String(!!forceDefaultDisplay)}
        data-signup-style={signupStyle ?? 'none'}
        data-testid="auth-options"
      >
        <button
          type="button"
          onClick={() =>
            onAuthStateUpdate?.({
              isAuthenticating: true,
              defaultDisplay: Display.Registration,
            })
          }
        >
          Continue with email
        </button>
        <button
          type="button"
          onClick={() =>
            onAuthStateUpdate?.({
              isLoading: false,
              defaultDisplay: Display.EmailVerification,
            })
          }
        >
          Send code
        </button>
      </div>
    );
  };

  return { __esModule: true, default: MockAuthOptions };
});

const mockUseAuthContext = jest.mocked(useAuthContext);
const mockUseOnboardingActions = jest.mocked(useOnboardingActions);
const mockUseIsOnboardingFunnel = jest.mocked(useIsOnboardingFunnel);

const anonymousUser = { firstVisit: '2026-01-01' };
const confirmedUser = { id: 'u1', infoConfirmed: true, providers: ['google'] };

type AuthState = {
  isAuthReady?: boolean;
  isLoggedIn?: boolean;
  user?: unknown;
};

const setAuth = ({
  isAuthReady = true,
  isLoggedIn = false,
  user = anonymousUser,
}: AuthState = {}) => {
  mockUseAuthContext.mockReturnValue({
    isAuthReady,
    isLoggedIn,
    user,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
};

const setOnboardingActions = ({
  isOnboardingActionsReady = true,
  isOnboardingComplete = false,
} = {}) => {
  mockUseOnboardingActions.mockReturnValue({
    isOnboardingActionsReady,
    isOnboardingComplete,
    shouldShowAuthBanner: false,
    completeStep: jest.fn(),
    isOnboardingActionsError: false,
    retryOnboardingActions: jest.fn(),
  });
};

const renderStep = (background = 'cards') =>
  render(
    <FunnelHeroLanding
      {...({
        id: 'hero',
        type: FunnelStepType.HeroLanding,
        isActive: true,
        parameters: { background },
        onTransition: jest.fn(),
      } as unknown as FunnelStepHeroLanding)}
    />,
  );

describe('FunnelHeroLanding', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setAuth();
    setOnboardingActions();
    mockUseIsOnboardingFunnel.mockReturnValue(true);
  });

  describe('wall', () => {
    it('shows the wall to an anonymous visitor', () => {
      renderStep();

      expect(screen.getByTestId('signup-hero')).toBeInTheDocument();
    });

    it('shows the wall to a signed-in visitor who has not confirmed', () => {
      setAuth({
        isLoggedIn: true,
        user: { id: 'u2', infoConfirmed: false, providers: ['github'] },
      });

      renderStep();

      expect(screen.getByTestId('signup-hero')).toBeInTheDocument();
    });

    it('still transitions a confirmed user past the step without a wall', () => {
      setAuth({ isLoggedIn: true, user: confirmedUser });

      renderStep();

      expect(screen.queryByTestId('signup-hero')).not.toBeInTheDocument();
    });

    it('waits for auth before showing the wall', () => {
      setAuth({ isAuthReady: false });

      renderStep();

      expect(screen.queryByTestId('signup-hero')).not.toBeInTheDocument();
    });
  });

  describe('wall selection', () => {
    it('renders the served background', () => {
      renderStep('panel');

      expect(screen.getByTestId('signup-hero')).toHaveAttribute(
        'data-background',
        'panel',
      );
      expect(screen.getByTestId('auth-options')).toHaveAttribute(
        'data-signup-style',
        'splitCreateAccount',
      );
    });

    it('gives the horizon wall a single primary button', () => {
      renderStep('horizon');

      expect(screen.getByTestId('signup-hero')).toHaveAttribute(
        'data-background',
        'horizon',
      );
      expect(screen.getByTestId('auth-options')).toHaveAttribute(
        'data-signup-style',
        'singlePrimary',
      );
    });
  });

  describe('way back to the providers', () => {
    it('offers it only on the email form and returns to the provider list', () => {
      renderStep();

      expect(screen.getByTestId('auth-options')).toHaveAttribute(
        'data-force-default-display',
        'true',
      );
      expect(
        screen.queryByRole('button', { name: 'Go back' }),
      ).not.toBeInTheDocument();

      act(() => {
        screen.getByRole('button', { name: 'Continue with email' }).click();
      });

      expect(screen.getByTestId('auth-options')).toHaveAttribute(
        'data-default-display',
        AuthDisplay.Registration,
      );

      act(() => {
        screen.getByRole('button', { name: 'Go back' }).click();
      });

      expect(screen.getByTestId('auth-options')).toHaveAttribute(
        'data-default-display',
        AuthDisplay.OnboardingSignup,
      );
      expect(
        screen.queryByRole('button', { name: 'Go back' }),
      ).not.toBeInTheDocument();
    });

    it('goes back from verify to the email form', () => {
      renderStep();

      act(() => {
        screen.getByRole('button', { name: 'Continue with email' }).click();
      });
      act(() => {
        screen.getByRole('button', { name: 'Send code' }).click();
      });

      expect(screen.getByTestId('auth-options')).toHaveAttribute(
        'data-default-display',
        AuthDisplay.EmailVerification,
      );

      act(() => {
        screen.getByRole('button', { name: 'Go back' }).click();
      });

      expect(screen.getByTestId('auth-options')).toHaveAttribute(
        'data-default-display',
        AuthDisplay.Registration,
      );
    });

    it('stays off outside the onboarding funnel', () => {
      mockUseIsOnboardingFunnel.mockReturnValue(false);
      renderStep();

      act(() => {
        screen.getByRole('button', { name: 'Continue with email' }).click();
      });

      expect(
        screen.queryByRole('button', { name: 'Go back' }),
      ).not.toBeInTheDocument();
    });
  });
});
