import classNames from 'classnames';
import type { Dispatch, FormEvent, ReactElement, SetStateAction } from 'react';
import React, { useEffect, useRef, useState } from 'react';
import type { TurnstileInstance } from '@marsidev/react-turnstile';
import { Turnstile } from '@marsidev/react-turnstile';
import type { LoginPasswordParameters } from '../../lib/auth';
import { AuthEventNames } from '../../lib/auth';
import { Origin } from '../../lib/log';
import { formToJson } from '../../lib/form';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { ClickableText } from '../buttons/ClickableText';
import { PasswordField } from '../fields/PasswordField';
import { TextField } from '../fields/TextField';
import { MailIcon } from '../icons';
import AuthForm from './AuthForm';
import { AuthActionBar } from './AuthActionBar';
import {
  FunnelGlassBar,
  funnelGlassBarCta,
} from '../../features/onboarding/shared/FunnelGlassBar';
import { IconSize } from '../Icon';
import Alert, { AlertParagraph, AlertType } from '../widgets/Alert';
import { labels } from '../../lib';
import { useLogContext } from '../../contexts/LogContext';
import { useTurnstileTheme } from '../../hooks/auth/useTurnstileTheme';
import {
  getTurnstileWaitExtra,
  TURNSTILE_WAIT_LOG_THRESHOLD_MS,
  waitForTurnstileToken,
} from '../../lib/turnstile';

export interface LoginFormProps {
  onForgotPassword?: (email: string) => unknown;
  onPasswordLogin?: (params: LoginFormParams) => void;
  email?: string;
  loginHint: LoginHintState;
  loginButton?: string;
  loginButtonVariant?: ButtonVariant;
  aboveFooter?: boolean;
  className?: string;
  isLoading?: boolean;
  isReady: boolean;
  autoFocus?: boolean;
  onSignup: () => void;
  isStartups?: boolean;
}

export type LoginHintState = [
  string | null,
  Dispatch<SetStateAction<string | null>>,
];

export type LoginFormParams = Pick<
  LoginPasswordParameters,
  'identifier' | 'password'
> & {
  turnstileToken?: string;
};

type LoginFieldErrors = Partial<Record<'identifier' | 'password', string>>;

const getStartupsLoginError = (hint: string): string =>
  hint === labels.auth.error.invalidEmailOrPassword
    ? "That email and password don't match."
    : 'Something went wrong on our end. Please try again.';

const getFieldErrors = (
  form: HTMLFormElement,
  { identifier, password }: LoginFormParams,
): LoginFieldErrors => {
  const email = form.elements.namedItem('identifier') as HTMLInputElement;
  const errors: LoginFieldErrors = {};

  if (!identifier) {
    errors.identifier = 'Enter your email';
  } else if (!email.validity.valid) {
    errors.identifier = 'Enter a valid email address';
  }

  if (!password) {
    errors.password = 'Enter your password';
  }

  return errors;
};

function LoginForm({
  onForgotPassword,
  onPasswordLogin,
  email,
  loginHint: [hint, setHint],
  loginButton = 'Log in',
  loginButtonVariant = ButtonVariant.Primary,
  aboveFooter,
  className,
  isLoading,
  isReady,
  autoFocus = true,
  onSignup,
  isStartups,
}: LoginFormProps): ReactElement {
  const { logEvent } = useLogContext();
  const turnstileRef = useRef<TurnstileInstance>(null);
  const [turnstileLoaded, setTurnstileLoaded] = useState(false);
  const [turnstileError, setTurnstileError] = useState(false);
  const [isVerifyingTurnstile, setIsVerifyingTurnstile] = useState(false);
  const isTurnstileInteractiveRef = useRef(false);
  const [isTurnstileInteractive, setIsTurnstileInteractive] = useState(false);
  const [turnstileErrorLoading, setTurnstileErrorLoading] = useState(false);
  const turnstileTheme = useTurnstileTheme();
  const [hasEngaged, setHasEngaged] = useState(false);
  const onEngage = () => {
    if (hasEngaged) {
      return;
    }
    setHasEngaged(true);
  };
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_KEY ?? '';
  const hintText =
    hint === labels.auth.error.generic
      ? 'Something went wrong on our end. Please try again.'
      : hint;
  const logRef = useRef(logEvent);
  logRef.current = logEvent;

  useEffect(() => {
    if (hint) {
      turnstileRef.current?.reset();
    }
  }, [hint]);

  // Same as sign up: when Cloudflare's script is blocked (ad blockers, some
  // networks) the Log in button stays disabled, so explain why after 5s
  // instead of leaving a dead button.
  useEffect(() => {
    if (!turnstileSiteKey || turnstileLoaded) {
      return undefined;
    }

    const turnstileLoadTimeout = setTimeout(() => {
      logRef.current({
        event_name: AuthEventNames.TurnstileLoadError,
        extra: JSON.stringify({ form: 'login' }),
      });
      setTurnstileErrorLoading(true);
    }, 5000);

    return () => clearTimeout(turnstileLoadTimeout);
  }, [turnstileSiteKey, turnstileLoaded]);

  const onLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onEngage();

    if (!onPasswordLogin || isVerifyingTurnstile) {
      return;
    }

    const form = formToJson<LoginFormParams>(e.currentTarget);
    const errors = getFieldErrors(e.currentTarget, form);
    setFieldErrors(errors);
    const invalidField = Object.keys(errors)[0];
    if (invalidField) {
      (
        e.currentTarget.elements.namedItem(invalidField) as HTMLInputElement
      ).focus();
      return;
    }

    if (turnstileSiteKey) {
      setIsVerifyingTurnstile(true);
      const startedAt = Date.now();
      const turnstileToken = await waitForTurnstileToken(turnstileRef.current, {
        shouldStop: () => isTurnstileInteractiveRef.current,
      });
      setIsVerifyingTurnstile(false);
      const waitExtra = getTurnstileWaitExtra({
        form: 'login',
        startedAt,
        token: turnstileToken,
        isInteractive: isTurnstileInteractiveRef.current,
      });
      if (waitExtra.waited_ms >= TURNSTILE_WAIT_LOG_THRESHOLD_MS) {
        logEvent({
          event_name: AuthEventNames.TurnstileTokenWait,
          extra: JSON.stringify(waitExtra),
        });
      }

      if (!turnstileToken) {
        logEvent({
          event_name: AuthEventNames.LoginError,
          extra: JSON.stringify({
            provider: 'password',
            error: 'Turnstile not valid',
            origin: Origin.LoginTurnstile,
            waited_ms: waitExtra.waited_ms,
            outcome: waitExtra.outcome,
          }),
        });
        if (!isTurnstileInteractiveRef.current) {
          turnstileRef.current?.reset();
        }
        setTurnstileError(true);
        return;
      }

      form.turnstileToken = turnstileToken;
    }

    setTurnstileError(false);
    onPasswordLogin(form);
  };
  const [shouldFocus, setShouldFocus] = useState(autoFocus);
  const [innerEmail, setInnerEmail] = useState(email || '');

  return (
    <AuthForm
      aria-label="Login using email and password"
      className={classNames('gap-1', className)}
      noValidate
      onSubmit={onLogin}
      onPointerDownCapture={onEngage}
      onKeyDownCapture={onEngage}
      onInputCapture={onEngage}
      data-testid="login_form"
      ref={(form) => {
        if (!form) {
          return;
        }

        const name = email ? 'password' : 'identifier';
        const element = form.elements.namedItem(name) as HTMLInputElement;
        if (shouldFocus && !!element) {
          element?.focus();
          setShouldFocus(false);
        }
      }}
    >
      <TextField
        leftIcon={
          <MailIcon role="presentation" aria-hidden size={IconSize.Small} />
        }
        inputId="identifier"
        name="identifier"
        label="Email"
        type="email"
        autoComplete="username"
        value={email}
        data-testid="login_email"
        onChange={(e) => {
          setInnerEmail(e.target.value);
          setFieldErrors(({ password }) => ({ password }));
          if (hint) {
            setHint(null);
          }
        }}
        hint={fieldErrors.identifier}
        valid={!fieldErrors.identifier}
        saveHintSpace
        required
      />
      <PasswordField
        data-testid="login_password"
        inputId="password"
        name="password"
        label="Password"
        autoComplete="current-password"
        required
        showStrength={false}
        hint={
          fieldErrors.password ??
          (isStartups && hint ? getStartupsLoginError(hint) : undefined)
        }
        saveHintSpace
        onChange={() => {
          setFieldErrors(({ identifier }) => ({ identifier }));
          if (hint) {
            setHint(null);
          }
        }}
      />
      {turnstileSiteKey && (
        <Turnstile
          ref={turnstileRef}
          siteKey={turnstileSiteKey}
          options={{ theme: turnstileTheme, appearance: 'interaction-only' }}
          className={classNames(
            'mx-auto',
            !hasEngaged && 'invisible h-0 overflow-hidden',
          )}
          onWidgetLoad={() => {
            setTurnstileLoaded(true);
            setTurnstileErrorLoading(false);
          }}
          onBeforeInteractive={() => {
            isTurnstileInteractiveRef.current = true;
            setIsTurnstileInteractive(true);
          }}
          onAfterInteractive={() => {
            isTurnstileInteractiveRef.current = false;
            setIsTurnstileInteractive(false);
          }}
          onSuccess={() => setTurnstileError(false)}
        />
      )}
      {turnstileErrorLoading && hasEngaged && (
        <Alert
          className="mt-3"
          type={AlertType.Error}
          title="The security check didn’t load. Refresh the page and try again."
        />
      )}
      {turnstileError && (
        <Alert
          className="mt-3"
          type={AlertType.Error}
          title={
            isTurnstileInteractive
              ? 'Complete the security check above.'
              : "Still checking you're human. Try again in a moment."
          }
        />
      )}
      {hint && !isStartups && (
        <Alert className="mt-3" type={AlertType.Error} flexDirection="flex-row">
          <AlertParagraph className="!mt-0 flex-1">
            {hint === labels.auth.error.invalidEmailOrPassword ? (
              <>
                Wrong email or password. Used Google or GitHub before? Sign in
                with that, or{' '}
                <ClickableText
                  onClick={onSignup}
                  className="font-bold !text-text-primary underline hover:no-underline"
                >
                  create a new account.
                </ClickableText>
              </>
            ) : (
              hintText
            )}
          </AlertParagraph>
        </Alert>
      )}
      {isStartups && (
        <div className="mt-2">
          <FunnelGlassBar>
            <Button
              className={funnelGlassBarCta}
              size={ButtonSize.Medium}
              variant={ButtonVariant.Primary}
              type="submit"
              loading={!isReady || isVerifyingTurnstile}
              disabled={isLoading || (!!turnstileSiteKey && !turnstileLoaded)}
            >
              {loginButton}
            </Button>
          </FunnelGlassBar>
        </div>
      )}
      {!isStartups && loginButtonVariant === ButtonVariant.Primary && (
        <AuthActionBar
          aboveFooter={aboveFooter}
          type="submit"
          loading={!isReady || isVerifyingTurnstile}
          disabled={isLoading || (!!turnstileSiteKey && !turnstileLoaded)}
        >
          {loginButton}
        </AuthActionBar>
      )}
      {!isStartups && loginButtonVariant !== ButtonVariant.Primary && (
        <Button
          className="mt-3 w-full"
          size={ButtonSize.Large}
          variant={loginButtonVariant}
          type="submit"
          loading={!isReady || isVerifyingTurnstile}
          disabled={isLoading || (!!turnstileSiteKey && !turnstileLoaded)}
        >
          {loginButton}
        </Button>
      )}
      {onForgotPassword && (
        <ClickableText
          type="button"
          inverseUnderline={isStartups}
          className={
            isStartups
              ? 'mt-5 self-start text-text-secondary typo-callout'
              : classNames('self-center', aboveFooter && 'mt-4')
          }
          onClick={() => onForgotPassword(innerEmail)}
        >
          Forgot password?
        </ClickableText>
      )}
    </AuthForm>
  );
}

export default LoginForm;
