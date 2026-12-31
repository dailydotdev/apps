import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { TestBootProvider } from '@dailydotdev/shared/__tests__/helpers/boot';
import loggedUser from '@dailydotdev/shared/__tests__/fixture/loggedUser';
import type { AuthOptionsProps } from '@dailydotdev/shared/src/components/auth/common';
import { AuthDisplay } from '@dailydotdev/shared/src/components/auth/common';
import OnboardingPage from '../pages/onboarding';

jest.mock('@dailydotdev/shared/src/components/auth/AuthOptions', () => ({
  __esModule: true,
  default: ({
    defaultDisplay,
    onAuthStateUpdate,
    onSuccessfulLogin,
  }: AuthOptionsProps) => (
    <>
      <span data-testid="auth-display">{defaultDisplay}</span>
      <button
        type="button"
        onClick={() => {
          onAuthStateUpdate?.({ defaultDisplay: AuthDisplay.Default });
          onSuccessfulLogin?.();
        }}
      >
        Log in
      </button>
    </>
  ),
}));

const replace = jest.fn();

const renderPage = (isLoggedIn: boolean) => {
  jest.mocked(useRouter).mockReturnValue({
    pathname: '/onboarding',
    query: { action: 'recover' },
    replace,
  } as unknown as NextRouter);

  render(
    <TestBootProvider
      client={new QueryClient()}
      auth={{ isLoggedIn, user: isLoggedIn ? loggedUser : undefined }}
    >
      <OnboardingPage />
    </TestBootProvider>,
  );
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('onboarding page with the recover action', () => {
  it('shows the reset form to a signed-in user', async () => {
    renderPage(true);

    expect(await screen.findByText('Reset password')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue(loggedUser.email);
    expect(screen.queryByText(/Back to log in/)).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('drops the action once the visitor logs in instead', async () => {
    renderPage(false);

    expect(await screen.findByTestId('auth-display')).toHaveTextContent(
      AuthDisplay.ForgotPassword,
    );
    fireEvent.click(screen.getByText('Log in'));

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        { pathname: '/onboarding', query: {} },
        undefined,
        { shallow: true },
      ),
    );
  });
});
