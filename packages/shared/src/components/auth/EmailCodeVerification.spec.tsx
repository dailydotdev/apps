import React from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EmailCodeVerification from './EmailCodeVerification';
import { funnelGlassBarCta } from '../../features/onboarding/shared/FunnelGlassBar';

const mockLogEvent = jest.fn();
const mockEvaluateFlag = jest.fn();
let mockIsLaptop = true;
let mockIsEnabled = true;

jest.mock('../../hooks/useViewSize', () => ({
  ...jest.requireActual('../../hooks/useViewSize'),
  useViewSizeClient: () => mockIsLaptop,
}));

jest.mock('../../hooks/useConditionalFeature', () => ({
  useConditionalFeature: ({
    feature,
    shouldEvaluate,
  }: {
    feature: { id: string };
    shouldEvaluate?: boolean;
  }) => {
    if (shouldEvaluate) {
      mockEvaluateFlag(feature.id);
    }

    return { value: !!shouldEvaluate && mockIsEnabled, isLoading: false };
  },
}));

jest.mock('../../contexts/LogContext', () => ({
  useLogContext: () => ({ logEvent: mockLogEvent }),
}));

jest.mock('../../contexts/AuthDataContext', () => ({
  useAuthData: () => ({ email: 'ada@daily.dev' }),
}));

const onVerifyCode = jest.fn();
const onSubmit = jest.fn();

const renderComponent = async (props = {}) => {
  await act(async () => {
    render(
      <EmailCodeVerification
        onVerifyCode={onVerifyCode}
        onSubmit={onSubmit}
        {...props}
      />,
    );
  });
};

const getInput = () => screen.getByRole('textbox') as HTMLInputElement;

describe('EmailCodeVerification', () => {
  beforeEach(() => {
    onVerifyCode.mockReset().mockResolvedValue(undefined);
    onSubmit.mockReset();
    mockLogEvent.mockReset();
    mockEvaluateFlag.mockReset();
    mockIsLaptop = true;
    mockIsEnabled = true;
  });

  it('should verify a code carried in by the email link without interaction', async () => {
    await renderComponent({ code: '725432' });

    expect(getInput()).toHaveValue('725432');
    expect(onVerifyCode).toHaveBeenCalledTimes(1);
    expect(onVerifyCode).toHaveBeenCalledWith('725432');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('should not verify a partial code carried in by the email link', async () => {
    await renderComponent({ code: '725' });

    expect(getInput()).toHaveValue('725');
    expect(onVerifyCode).not.toHaveBeenCalled();
  });

  it('should wait for the reader when no code was linked', async () => {
    await renderComponent();

    expect(getInput()).toHaveValue('');
    expect(onVerifyCode).not.toHaveBeenCalled();
  });

  it('should keep the Verify button as the fallback when a linked code fails', async () => {
    onVerifyCode.mockRejectedValueOnce(new Error('Invalid OTP'));
    await renderComponent({ code: '725432' });

    expect(screen.getByText('Wrong code. Try again.')).toBeInTheDocument();

    await act(async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    });

    expect(onVerifyCode).toHaveBeenCalledTimes(2);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('should verify the code the reader typed', async () => {
    await renderComponent();

    await act(async () => {
      await userEvent.type(getInput(), '725432');
    });

    expect(onVerifyCode).toHaveBeenCalledWith('725432');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('should clear a failed attempt hint as soon as the code is edited', async () => {
    onVerifyCode.mockRejectedValueOnce(new Error('Invalid OTP'));
    await renderComponent({ code: '725432' });
    const hint = 'Wrong code. Try again.';

    expect(screen.getByText(hint)).toBeInTheDocument();

    await act(async () => {
      await userEvent.type(getInput(), '{backspace}');
    });

    expect(screen.queryByText(hint)).not.toBeInTheDocument();
  });

  it('should let the reader resend at once when an expired code fails', async () => {
    onVerifyCode.mockRejectedValueOnce(new Error('OTP expired'));
    await renderComponent({ code: '725432' });

    expect(
      screen.getByText('Code expired. Request a new one.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resend code' })).toBeEnabled();
  });

  it('should confirm a resent code and restart the wait', async () => {
    const onResendCode = jest.fn().mockResolvedValue(undefined);
    await renderComponent({ onResendCode, canResendImmediately: true });

    await act(async () => {
      await userEvent.click(
        screen.getByRole('button', { name: 'Resend code' }),
      );
    });

    expect(onResendCode).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText('We sent a new code to ada@daily.dev'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend code/ })).toBeDisabled();
  });

  it('should show why a resend failed and keep resend available', async () => {
    const onResendCode = jest
      .fn()
      .mockRejectedValue(
        new Error('Too many requests. Please try again later.'),
      );
    await renderComponent({ onResendCode, canResendImmediately: true });

    await act(async () => {
      await userEvent.click(
        screen.getByRole('button', { name: 'Resend code' }),
      );
    });

    expect(
      screen.getByText('Too many attempts. Try again in a minute.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('We sent a new code to ada@daily.dev'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resend code' })).toBeEnabled();
  });

  it('should ask for the full code instead of verifying a partial one', async () => {
    await renderComponent();

    await act(async () => {
      await userEvent.type(getInput(), '725');
      await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    });

    expect(screen.getByText('Enter the 6-digit code')).toBeInTheDocument();
    expect(onVerifyCode).not.toHaveBeenCalled();
  });

  it('should render the funnel glass bar CTA in the onboarding funnel', async () => {
    await renderComponent({ isOnboardingFunnel: true });

    expect(screen.getByRole('button', { name: 'Verify' })).toHaveClass(
      ...funnelGlassBarCta.split(' '),
    );
  });

  it('should offer a way to change the email when the parent allows it', async () => {
    const onChangeEmail = jest.fn();
    await renderComponent({ onChangeEmail });

    await userEvent.click(screen.getByRole('button', { name: 'Change email' }));

    expect(onChangeEmail).toHaveBeenCalledTimes(1);
    expect(onVerifyCode).not.toHaveBeenCalled();
  });

  it('should not offer a change email link without a handler', async () => {
    await renderComponent();

    expect(
      screen.queryByRole('button', { name: 'Change email' }),
    ).not.toBeInTheDocument();
  });

  it.each([{ isStartups: false }, { isStartups: true }])(
    'should link to both inboxes and log which one was opened (%o)',
    async (props) => {
      await renderComponent(props);

      expect(
        screen.getByRole('link', { name: 'Get code in Gmail' }),
      ).toHaveAttribute('target', '_blank');

      await act(async () => {
        await userEvent.click(
          screen.getByRole('link', { name: 'Get code in Outlook' }),
        );
      });

      expect(mockLogEvent).toHaveBeenCalledWith({
        event_name: 'click',
        target_type: 'open email inbox',
        target_id: 'outlook',
      });
    },
  );

  it('should enroll the control without showing the inbox links', async () => {
    mockIsEnabled = false;
    await renderComponent();

    expect(mockEvaluateFlag).toHaveBeenCalledWith('verification_inbox_links');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('should not enroll phones or readers who came with a code', async () => {
    await renderComponent({ code: '725432' });
    mockIsLaptop = false;
    await renderComponent();

    expect(mockEvaluateFlag).not.toHaveBeenCalled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
