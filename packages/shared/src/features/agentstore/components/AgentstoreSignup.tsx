import type {
  CSSProperties,
  MutableRefObject,
  ReactElement,
  ReactNode,
} from 'react';
import React, { useEffect, useState } from 'react';
import classNames from 'classnames';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { useMutation } from '@tanstack/react-query';
import { providerMap } from '../../../components/auth/common';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { Loader } from '../../../components/Loader';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useLogContext } from '../../../contexts/LogContext';
import useLogEventOnce from '../../../hooks/log/useLogEventOnce';
import { AuthTriggers } from '../../../lib/auth';
import { LogEvent, TargetType } from '../../../lib/log';
import { getAuthorizeUrl } from '../../../lib/oauthRequest';
import { setAuthReturnPath } from '../../onboarding/lib/utils';
import {
  agentstoreSignupPath,
  answerAgentstoreRequest,
  getAgentstoreRequestApp,
  rememberPress,
  takePress,
} from '../signup';
import { AgentstoreStage } from './AgentstoreStage';
import { bigButtonClassName } from './AppButton';

const CenteredLoader = (): ReactElement => (
  <Loader
    className="m-auto"
    style={{ '--loader-color': 'var(--theme-text-primary)' } as CSSProperties}
  />
);

const AuthOptions = dynamic(
  () =>
    import(
      /* webpackChunkName: "authOptions" */ '../../../components/auth/AuthOptions'
    ),
  { loading: () => <CenteredLoader /> },
);

const signupProviders = [
  providerMap.google,
  providerMap.apple,
  providerMap.github,
];

const SignupStage = ({
  app,
  className,
  children,
}: {
  app?: string;
  /** The height of the buttons, so nothing moves when they replace the loader. */
  className: string;
  children: ReactNode;
}): ReactElement => (
  <AgentstoreStage
    title={
      app
        ? `Connect ${app} to your Agents`
        : 'This link expired. Go back to your chat and try again.'
    }
  >
    {app && (
      <div
        className={classNames(
          'flex w-full max-w-[22rem] flex-col gap-4',
          className,
        )}
      >
        {children}
      </div>
    )}
  </AgentstoreStage>
);

/** The sign-up: one tap, and nothing to fill in. */
export const AgentstoreSignup = ({
  search,
}: {
  search: string;
}): ReactElement => {
  const { user, isAuthReady } = useAuthContext();
  const isDone = !!user?.infoConfirmed;
  const app = getAgentstoreRequestApp(search);

  useEffect(() => {
    if (!app || !isAuthReady) {
      return undefined;
    }
    if (isDone) {
      window.location.replace(getAuthorizeUrl(search));
      return undefined;
    }

    setAuthReturnPath(`${agentstoreSignupPath}${search}`);
    return () => setAuthReturnPath();
    // The app is read from the search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthReady, isDone, search]);

  const isWaiting = !isAuthReady || !!user;

  return (
    <SignupStage app={app} className="-mt-2 min-h-[21.75rem] tablet:mt-0">
      {isWaiting && <CenteredLoader />}
      {isAuthReady && !isDone && (
        <div className={isWaiting ? 'hidden' : 'flex flex-1 flex-col'}>
          <AuthOptions
            formRef={null as unknown as MutableRefObject<HTMLFormElement>}
            trigger={AuthTriggers.Agentstore}
            simplified
            isLoginFlow={false}
            hideRegistrationHeadline
            socialSignupOnly
            signUpTitle=""
            signupProviders={signupProviders}
            onAuthStateUpdate={({ isLoading }) =>
              isLoading && rememberPress(search)
            }
          />
        </div>
      )}
    </SignupStage>
  );
};

/** Right after the sign-up, or one press for people who have an account. */
export const AgentstoreConnect = ({
  search,
}: {
  search: string;
}): ReactElement => {
  const router = useRouter();
  const { user, isAuthReady } = useAuthContext();
  const { logEvent } = useLogContext();
  const app = getAgentstoreRequestApp(search);
  const [isPressed, setIsPressed] = useState<boolean>();
  const getEvent = (event: LogEvent, extra?: Record<string, unknown>) => ({
    event_name: event,
    target_type: TargetType.Connector,
    target_id: 'agentstore',
    extra: JSON.stringify({ tool: app, ...extra }),
  });
  const { mutate, isPending, isSuccess, isError } = useMutation({
    mutationFn: (accept: boolean) => answerAgentstoreRequest(search, accept),
    onSuccess: (url, accept) => {
      logEvent(
        getEvent(accept ? LogEvent.AllowConnector : LogEvent.DenyConnector),
      );
      window.location.href = url;
    },
    onError: ({ message }) =>
      logEvent(getEvent(LogEvent.ConnectorConsentError, { code: message })),
  });

  useLogEventOnce(
    () => getEvent(LogEvent.ViewConnectorConsent, { signed_in: !isPressed }),
    { condition: !!app && !!user && isPressed !== undefined },
  );

  useEffect(() => {
    if (!app || !isAuthReady) {
      return;
    }
    if (!user) {
      router.replace(`${agentstoreSignupPath}${search}`);
      return;
    }

    const hasPressed = takePress(search);
    setIsPressed(hasPressed);
    if (hasPressed) {
      mutate(true);
    }
    // Once per person: the rest changes identity on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthReady, user?.id, search]);

  const renderContent = () => {
    if (isError) {
      return (
        <p role="alert" className="text-center typo-body">
          Something went wrong. Go back to your chat and try again.
        </p>
      );
    }
    if (!user || isPressed !== false) {
      return <CenteredLoader />;
    }

    return (
      <>
        <Button
          type="button"
          size={ButtonSize.XLarge}
          variant={ButtonVariant.Primary}
          className={classNames(bigButtonClassName, 'min-w-60 self-center')}
          loading={isPending || isSuccess}
          onClick={() => mutate(true)}
        >
          Connect
        </Button>
        <Button
          type="button"
          size={ButtonSize.Medium}
          variant={ButtonVariant.Tertiary}
          disabled={isPending || isSuccess}
          onClick={() => mutate(false)}
        >
          Not now
        </Button>
        <p className="text-center text-text-tertiary typo-footnote">
          Signed in as @{user.username}
        </p>
      </>
    );
  };

  return (
    <SignupStage app={app} className="min-h-[9.125rem]">
      {renderContent()}
    </SignupStage>
  );
};
