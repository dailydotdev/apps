import type { ReactElement } from 'react';
import React, { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import {
  FunnelGlassBar,
  funnelGlassBarCta,
} from '../../features/onboarding/shared/FunnelGlassBar';
import type { AuthFormProps } from './common';
import AuthForm from './AuthForm';
import { AuthScreenMail, AuthScreenTitle } from './AuthScreenTitle';
import { AuthActionBar } from './AuthActionBar';
import { OpenInboxButtons } from './OpenInboxButtons';
import { AuthEventNames } from '../../lib/auth';
import { useLogContext } from '../../contexts/LogContext';
import { LogEvent, TargetType } from '../../lib/log';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '../typography/Typography';
import { CodeField } from '../fields/CodeField';
import { useAuthData } from '../../contexts/AuthDataContext';
import useTimer from '../../hooks/useTimer';
import {
  authErrorMessage,
  getAuthRequestErrorMessage,
  getEmailCodeErrorMessage,
  shouldRequestNewCode,
} from '../../lib/authErrors';

interface EmailCodeVerificationProps extends AuthFormProps {
  code?: string;
  onSubmit?: () => void;
  className?: string;
  onVerifyCode?: (code: string) => Promise<void>;
  // Throws when the new code couldn't be sent
  onResendCode?: () => Promise<void>;
  // No code was sent on the way here, so don't make the reader wait for one
  canResendImmediately?: boolean;
  isOnboardingFunnel?: boolean;
  onChangeEmail?: () => void;
  isStartups?: boolean;
}

const noop = (): void => undefined;

const CODE_LENGTH = 6;
const RESEND_WAIT_SECONDS = 60;

function EmailCodeVerification({
  code: codeProp,
  onSubmit,
  className,
  onVerifyCode,
  onResendCode,
  isOnboardingFunnel,
  onChangeEmail,
  isStartups,
  canResendImmediately,
}: EmailCodeVerificationProps): ReactElement {
  const { email } = useAuthData();
  const { logEvent } = useLogContext();
  const [hint, setHint] = useState('');
  const linkedCode = (codeProp ?? '').replace(/\D/g, '').slice(0, CODE_LENGTH);
  const [code, setCode] = useState(linkedCode);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendNotice, setResendNotice] = useState('');
  const verifyingRef = useRef(false);
  const { timer, setTimer, runTimer, clearTimer } = useTimer(
    noop,
    canResendImmediately ? 0 : RESEND_WAIT_SECONDS,
  );
  const resendTimer = timer ?? 0;

  const resetResendTimer = () => {
    setTimer(RESEND_WAIT_SECONDS);
    runTimer();
  };

  const showHint = (message: string) => {
    setResendNotice('');
    setHint(message);
  };

  const handleVerify = async (verifyCodeValue: string) => {
    if (!onVerifyCode || verifyingRef.current) {
      return;
    }
    verifyingRef.current = true;
    setIsVerifying(true);
    try {
      await onVerifyCode(verifyCodeValue);
      logEvent({
        event_name: AuthEventNames.VerifiedSuccessfully,
      });
      onSubmit?.();
    } catch (err) {
      verifyingRef.current = false;
      const message = getEmailCodeErrorMessage(err);
      showHint(message);
      if (shouldRequestNewCode(message)) {
        clearTimer();
        setTimer(0);
      }
    } finally {
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    if (linkedCode.length !== CODE_LENGTH) {
      return;
    }

    handleVerify(linkedCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedCode]);

  // Opening the keyboard makes WebKit scroll the focused code row toward the
  // centre of the shrunken viewport, dragging the heading off the top - and
  // `position: sticky` cannot counter it, because the global body overflow
  // guard detaches body from the document scroller. When the row already fits
  // above the keyboard the reveal scroll adds nothing, so undo it - but only
  // in the moments after focus or a keyboard resize, so a reader scrolling by
  // hand is never fought.
  useEffect(() => {
    let resetUntil = 0;
    const isCodeInput = (el: Element | null) =>
      el?.getAttribute('autocomplete') === 'one-time-code';
    const arm = () => {
      resetUntil = Date.now() + 900;
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isCodeInput(e.target as Element)) {
        arm();
      }
    };
    const onViewportResize = () => {
      if (isCodeInput(document.activeElement)) {
        arm();
      }
    };
    const onScroll = () => {
      if (Date.now() > resetUntil || window.scrollY <= 0) {
        return;
      }

      const input = document.activeElement as HTMLElement | null;

      if (!input || !isCodeInput(input)) {
        return;
      }

      const viewportHeight =
        window.visualViewport?.height ?? window.innerHeight;
      const { bottom } = input.getBoundingClientRect();

      if (bottom + window.scrollY <= viewportHeight) {
        window.scrollTo(0, 0);
      }
    };

    document.addEventListener('focusin', onFocusIn);
    window.visualViewport?.addEventListener('resize', onViewportResize);
    window.addEventListener('scroll', onScroll);

    return () => {
      document.removeEventListener('focusin', onFocusIn);
      window.visualViewport?.removeEventListener('resize', onViewportResize);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const onCodeVerification = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    logEvent({
      event_name: LogEvent.Click,
      target_type: TargetType.VerifyEmail,
    });
    setHint('');
    if (code.length !== CODE_LENGTH) {
      setHint('Enter the 6-digit code');
      return;
    }

    await handleVerify(code);
  };

  const onSendCode = async () => {
    logEvent({
      event_name: LogEvent.Click,
      target_type: TargetType.ResendVerificationCode,
    });
    if (!onResendCode || isResending) {
      return;
    }

    setIsResending(true);
    try {
      await onResendCode();
      setHint('');
      setResendNotice(`We sent a new code to ${email}`);
      resetResendTimer();
    } catch (err) {
      showHint(
        getAuthRequestErrorMessage(err) ?? authErrorMessage.resendCodeFailed,
      );
    } finally {
      setIsResending(false);
    }
  };

  const onCodeSubmit = async (newCode: string) => {
    if (newCode.length === CODE_LENGTH) {
      setCode(newCode);
      await handleVerify(newCode);
    }
  };

  const onCodeChange = (newCode: string) => {
    setCode(newCode);

    if (hint?.length > 0) {
      setHint('');
    }
  };

  if (isStartups) {
    return (
      <AuthForm
        className="flex flex-col gap-6"
        onSubmit={onCodeVerification}
        data-testid="email_verification_form"
      >
        <AuthScreenMail />
        <AuthScreenTitle
          title="Check your email"
          description={
            <>
              We sent a 6-digit code to{' '}
              <span className="break-words font-bold text-text-primary">
                {email}
              </span>
              . Check your spam folder if it isn&apos;t there.
            </>
          }
        />
        <input
          type="text"
          id="email"
          name="email"
          value={email}
          hidden
          readOnly
        />
        <div className="flex flex-col gap-2">
          <CodeField
            defaultValue={linkedCode}
            onSubmit={onCodeSubmit}
            onChange={onCodeChange}
            disabled={isVerifying}
            invalid={!!hint}
          />
          <p
            role="alert"
            className="text-status-error typo-footnote"
            style={{ minHeight: 18 }}
          >
            {hint}
          </p>
        </div>
        <div
          className="flex flex-col items-start gap-1 text-text-tertiary typo-callout"
          style={{ marginTop: -12 }}
        >
          <p>Didn&apos;t get a verification code?</p>
          <button
            type="button"
            disabled={resendTimer > 0 || isResending}
            onClick={onSendCode}
            className={classNames(
              'tabular-nums',
              resendTimer === 0 && !isResending
                ? 'text-text-link'
                : 'text-text-disabled',
            )}
          >
            Resend code
            {resendTimer > 0 && ` ${resendTimer}s`}
          </button>
          {resendNotice && <p role="status">{resendNotice}</p>}
          {onChangeEmail && (
            <p className="pt-1">
              Wrong email?{' '}
              <button
                type="button"
                onClick={onChangeEmail}
                className="text-text-link"
              >
                Change email
              </button>
            </p>
          )}
        </div>
        <FunnelGlassBar>
          <Button
            className={funnelGlassBarCta}
            type="submit"
            size={ButtonSize.Medium}
            variant={ButtonVariant.Primary}
            loading={isVerifying}
          >
            Verify
          </Button>
        </FunnelGlassBar>
        {!linkedCode && <OpenInboxButtons email={email} />}
      </AuthForm>
    );
  }

  return (
    <AuthForm
      className={classNames(
        'flex flex-col items-end px-6 pt-8',
        isOnboardingFunnel && 'pb-8',
        className,
      )}
      onSubmit={onCodeVerification}
      data-testid="email_verification_form"
    >
      <div className="flex w-full flex-col items-center gap-2">
        <Typography
          type={TypographyType.Body}
          color={TypographyColor.Tertiary}
          center
        >
          We sent a 6-digit code to{' '}
          <strong className="break-words font-bold text-text-primary">
            {email}
          </strong>
        </Typography>
        <Typography
          type={TypographyType.Footnote}
          color={TypographyColor.Tertiary}
          center
        >
          Don&apos;t see it? Also check your spam or junk folder.
        </Typography>
      </div>
      <div className="my-6 flex w-full flex-col items-center gap-4">
        <input
          type="text"
          id="email"
          name="email"
          value={email}
          hidden
          readOnly
        />
        <CodeField
          defaultValue={linkedCode}
          onSubmit={onCodeSubmit}
          onChange={onCodeChange}
          disabled={isVerifying}
          invalid={!!hint}
        />
        {hint && (
          <Typography
            type={TypographyType.Footnote}
            color={TypographyColor.StatusError}
            className="px-4 text-center"
          >
            {hint}
          </Typography>
        )}
        <span className="flex flex-col items-center gap-1 text-center text-text-tertiary">
          Didn&#39;t get a verification code?
          <button
            type="button"
            disabled={resendTimer > 0 || isResending}
            onClick={onSendCode}
            className={
              resendTimer === 0 && !isResending
                ? 'text-text-link'
                : 'text-text-disabled'
            }
          >
            Resend code
            {resendTimer > 0 && ` ${resendTimer}s`}
          </button>
        </span>
        {resendNotice && (
          <Typography
            type={TypographyType.Footnote}
            color={TypographyColor.StatusSuccess}
            className="px-4 text-center"
            role="status"
          >
            {resendNotice}
          </Typography>
        )}
        {onChangeEmail && (
          <span className="-mt-2 text-text-tertiary">
            Wrong email?{' '}
            <button
              type="button"
              onClick={onChangeEmail}
              className="text-text-link"
            >
              Change email
            </button>
          </span>
        )}
      </div>
      {/* Same glass bar as the funnel steps and account details, so the last
          screen before the funnel opens is not the one bare button in the flow. */}
      {isOnboardingFunnel ? (
        <FunnelGlassBar>
          <Button
            className={funnelGlassBarCta}
            type="submit"
            size={ButtonSize.Medium}
            variant={ButtonVariant.Primary}
            loading={isVerifying}
          >
            Verify
          </Button>
        </FunnelGlassBar>
      ) : (
        <AuthActionBar type="submit" loading={isVerifying}>
          Verify
        </AuthActionBar>
      )}
      {!linkedCode && (
        <OpenInboxButtons
          email={email}
          className={isOnboardingFunnel ? 'mt-4' : 'pb-6'}
        />
      )}
    </AuthForm>
  );
}

export default EmailCodeVerification;
