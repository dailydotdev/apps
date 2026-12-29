import type { ReactElement } from 'react';
import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import classNames from 'classnames';
import dynamic from 'next/dynamic';
import AuthOptions from '@dailydotdev/shared/src/components/auth/AuthOptions';
import { AuthDataProvider } from '@dailydotdev/shared/src/contexts/AuthDataContext';
import { AuthTriggers } from '@dailydotdev/shared/src/lib/auth';
import {
  ButtonSize,
  ButtonVariant,
} from '@dailydotdev/shared/src/components/buttons/Button';
import { ExperimentWinner } from '@dailydotdev/shared/src/lib/featureValues';
import { storageWrapper as storage } from '@dailydotdev/shared/src/lib/storageWrapper';
import { useRouter } from 'next/router';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import type { NextSeoProps } from 'next-seo';
import { SIGNIN_METHOD_KEY } from '@dailydotdev/shared/src/hooks/auth/useSignBack';
import { withFeaturesBoundary } from '@dailydotdev/shared/src/components';
import { ErrorBoundary } from '@dailydotdev/shared/src/components/ErrorBoundary';
import { useViewSize, ViewSize } from '@dailydotdev/shared/src/hooks';
import { useSettingsContext } from '@dailydotdev/shared/src/contexts/SettingsContext';
import { useJoinReferral } from '@dailydotdev/shared/src/hooks/referral/useJoinReferral';
import type {
  AuthOptionsProps,
  AuthProps,
} from '@dailydotdev/shared/src/components/auth/common';
import {
  actionToAuthDisplay,
  OnboardingActions,
  AuthDisplay,
} from '@dailydotdev/shared/src/components/auth/common';
import Toast from '@dailydotdev/shared/src/components/notifications/Toast';
import type { GetServerSideProps } from 'next';
import type { DehydratedState } from '@tanstack/react-query';
import { dehydrate, QueryClient } from '@tanstack/react-query';
import { redirectToApp } from '@dailydotdev/shared/src/features/onboarding/lib/utils';
import { ONBOARDING_FUNNEL } from '@dailydotdev/shared/src/features/onboarding/config/onboardingFunnel';
import type { FunnelSession } from '@dailydotdev/shared/src/features/onboarding/lib/funnelSession';
import {
  clearFunnelSession,
  getOrCreateFunnelSession,
  saveFunnelSessionStep,
} from '@dailydotdev/shared/src/features/onboarding/lib/funnelSession';
import { Provider as JotaiProvider, useAtom } from 'jotai/react';

import { authAtom } from '@dailydotdev/shared/src/features/onboarding/store/onboarding.store';
import { FunnelStepTopBar } from '@dailydotdev/shared/src/features/onboarding/shared/FunnelStepTopBar';
import { FunnelStepper } from '@dailydotdev/shared/src/features/onboarding/shared/FunnelStepper';
import {
  OnboardingError,
  OnboardingLoading,
} from '@dailydotdev/shared/src/features/onboarding/components/OnboardingPageState';
import { useOnboardingActions } from '@dailydotdev/shared/src/hooks/auth';
import { ActionType } from '@dailydotdev/shared/src/graphql/actions';
import { isLocalhost } from '@dailydotdev/shared/src/lib/config';
import { getInviteReferral } from '@dailydotdev/shared/src/lib/referral';
import {
  getBasicUserInfo,
  referringUserQueryOptions,
} from '@dailydotdev/shared/src/graphql/users';
import type { UserShortProfile } from '@dailydotdev/shared/src/lib/user';
import { getPageSeoTitles } from '../components/layouts/utils';
import { defaultOpenGraph, defaultSeo, getShareImageUrl } from '../next-seo';

const ForgotPasswordForm = dynamic(
  () =>
    import(
      /* webpackChunkName: "forgotPasswordForm" */ '@dailydotdev/shared/src/components/auth/ForgotPasswordForm'
    ),
);

const seoTitles = getPageSeoTitles('Get started');
const seo: NextSeoProps = {
  title: seoTitles.title,
  openGraph: { ...seoTitles.openGraph, ...defaultOpenGraph },
  ...defaultSeo,
};

// Invite links (/join) redirect here, and link-preview crawlers follow the
// redirect, so this page carries the inviter's preview.
const getInviteSeo = (
  referringUser: Pick<UserShortProfile, 'id' | 'name'>,
): NextSeoProps => {
  const title = `${referringUser.name} invites you to use daily.dev`;
  const description =
    'daily dev is a professional network for developers to learn, collaborate, and grow together. Developers come to daily.dev to discover a wide variety of professional knowledge, create groups where they can collaborate with other developers they appreciate, and discuss the latest trends in the developer ecosystem.';

  return {
    ...seo,
    title,
    description,
    openGraph: {
      ...seo.openGraph,
      title,
      description,
      images: [{ url: getShareImageUrl('invite', referringUser.id) }],
    },
  };
};

type PageProps = {
  dehydratedState: DehydratedState;
  seo?: NextSeoProps;
};

export const getServerSideProps: GetServerSideProps<PageProps> = async ({
  query,
}) => {
  if (isLocalhost) {
    return { redirect: { destination: '/', permanent: false } };
  }

  const referral = getInviteReferral(query);
  const referringUser =
    referral && (await getBasicUserInfo(referral.userId).catch(() => null));

  const queryClient = new QueryClient();

  if (referral) {
    queryClient.setQueryData(
      referringUserQueryOptions(referral.userId).queryKey,
      referringUser,
    );
  }

  return {
    props: {
      dehydratedState: dehydrate(queryClient),
      ...(referringUser && { seo: getInviteSeo(referringUser) }),
    },
  };
};

const getDefaultDisplay = ({
  isLogin,
  shouldVerify,
  action,
  wasLoggedInBefore,
}: {
  isLogin?: boolean;
  shouldVerify?: boolean;
  action?: OnboardingActions;
  wasLoggedInBefore?: boolean;
}): AuthDisplay => {
  if (!!action && actionToAuthDisplay[action]) {
    return actionToAuthDisplay[action];
  }
  if (shouldVerify) {
    return AuthDisplay.EmailVerification;
  }
  if (wasLoggedInBefore) {
    return AuthDisplay.SignBack;
  }
  if (isLogin) {
    return AuthDisplay.Default;
  }
  return AuthDisplay.OnboardingSignup;
};

const isValidAction = (
  action?: string | string[],
): action is OnboardingActions => {
  return typeof action === 'string' && action in actionToAuthDisplay;
};

// login/signup are no-ops for an already-authenticated user: there is nothing
// to authenticate, so we redirect to the app instead of rendering a blank
// funnel. verify/recover/changePassword stay valid for a logged-in user.
const isLoginOrSignupAction = (action?: string | string[]): boolean =>
  action === OnboardingActions.Login || action === OnboardingActions.Signup;

// `signupEmail` opens the email registration form on this very page, so unlike
// login/signup it is not a no-op once the visitor is authenticated: it has just
// produced a brand-new user who still owes us the funnel. The query survives
// the auth screen, so the action has to stop gating funnel initialisation,
// otherwise the page renders neither the auth screen (auth is done) nor the
// funnel (never initialised) and the user is left staring at a blank page.
const isFunnelHandoffAction = (action?: string | string[]): boolean =>
  action === OnboardingActions.SignupEmail;

const useOnboardingAuth = () => {
  const formRef = useRef<HTMLFormElement>(null as unknown as HTMLFormElement);
  const isMobile = useViewSize(ViewSize.MobileL);
  const { isAuthReady, anonymous, loginState, isLoggedIn } = useAuthContext();
  const router = useRouter();
  const action = isValidAction(router.query.action)
    ? router.query.action
    : undefined;
  const [auth, setAuth] = useAtom(authAtom);
  const { isLoginFlow, defaultDisplay } = auth;
  const updateAuth = useCallback(
    (props: Partial<AuthProps>) => {
      setAuth((prev) => ({ ...prev, ...props }));
    },
    [setAuth],
  );

  const isInitialized = useRef(false);
  useEffect(() => {
    const email = loginState?.formValues?.email || anonymous?.email;
    const shouldVerify = anonymous?.shouldVerify;
    const isLogin = loginState?.isLogin;
    const isRequiredAuth = !(isLoggedIn && !shouldVerify);
    const hasLoginState =
      !!loginState?.formValues?.email || loginState?.isLogin;
    const wasLoggedInBefore = !!storage.getItem(SIGNIN_METHOD_KEY);

    if (!isAuthReady) {
      return;
    }

    // Update the auth state only:
    // - if it has not been initialized yet
    // - OR if the user needs email verification
    if (!isInitialized.current || anonymous?.shouldVerify) {
      isInitialized.current = true;
      updateAuth({
        defaultDisplay: getDefaultDisplay({
          isLogin,
          shouldVerify,
          action,
          wasLoggedInBefore,
        }),
        email,
        isAuthenticating:
          isRequiredAuth &&
          (!!action || shouldVerify || wasLoggedInBefore || hasLoginState),
        isLoading: !isAuthReady,
        isLoginFlow: loginState?.isLogin || action === OnboardingActions.Login,
      });
    }
  }, [
    action,
    anonymous?.email,
    anonymous?.shouldVerify,
    isAuthReady,
    isLoggedIn,
    loginState?.formValues?.email,
    loginState?.isLogin,
    updateAuth,
  ]);

  // An action (e.g. signupEmail) keeps the funnel from initialising.
  const clearAction = useCallback(() => {
    if (!router.query.action) {
      return;
    }

    const query = { ...router.query };
    delete query.action;
    router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    });
  }, [router]);

  // The page's own auth shell has no signup intro: OnboardingSignup only has
  // its headline and layout inside the funnel's signup step. Whenever page
  // level auth would land there (back from the email form, "back to intro"),
  // hand control back to the funnel instead of showing the bare buttons.
  const exitToFunnelSignup = useCallback(() => {
    updateAuth({
      isAuthenticating: false,
      defaultDisplay: AuthDisplay.OnboardingSignup,
      isLoginFlow: false,
    });
    clearAction();
  }, [clearAction, updateAuth]);

  const onAuthenticated = useCallback(() => {
    updateAuth({ isAuthenticating: false });

    if (action === OnboardingActions.Recover) {
      clearAction();
    }
  }, [action, clearAction, updateAuth]);

  const [screenBack, setScreenBack] = useState<() => void>();

  const authOptionProps: AuthOptionsProps = useMemo(
    () => ({
      simplified: true,
      isOnboardingFunnel: true,
      onScreenBackChange: (back) => setScreenBack(() => back),
      className: {
        container: classNames(
          'w-full rounded-none tablet:max-w-[27.5rem]',
          auth.isAuthenticating ? 'h-full' : 'max-w-full',
        ),
        onboardingSignup: '!gap-5 !pb-5 tablet:gap-8 tablet:pb-8',
      },
      trigger: loginState?.trigger || AuthTriggers.Onboarding,
      formRef,
      defaultDisplay,
      initialEmail: auth.email,
      isLoginFlow,
      targetId: ExperimentWinner.OnboardingV4,
      onSuccessfulRegistration: onAuthenticated,
      onSuccessfulLogin: onAuthenticated,
      onAuthStateUpdate: (props: Partial<AuthProps>) => {
        const { isAuthenticating: incoming, ...rest } = props;
        if (
          rest.defaultDisplay === AuthDisplay.OnboardingSignup &&
          !rest.isLoginFlow
        ) {
          exitToFunnelSignup();
          return;
        }

        updateAuth({ isAuthenticating: incoming ?? true, ...rest });
      },
      onboardingSignupButton: {
        size: isMobile ? ButtonSize.Medium : ButtonSize.Large,
        variant: ButtonVariant.Primary,
      },
    }),
    [
      auth.email,
      defaultDisplay,
      auth.isAuthenticating,
      isLoginFlow,
      isMobile,
      loginState?.trigger,
      updateAuth,
      exitToFunnelSignup,
      onAuthenticated,
    ],
  );

  return {
    auth,
    authOptionProps,
    isAuthReady,
    isAuthenticating: auth.isAuthenticating,
    isLoggedIn,
    isSignedInRecovery:
      isLoggedIn &&
      !auth.isAuthenticating &&
      action === OnboardingActions.Recover &&
      defaultDisplay === AuthDisplay.ForgotPassword,
    screenBack,
    shouldVerify: anonymous?.shouldVerify,
  };
};

function Onboarding(): ReactElement | null {
  const router = useRouter();
  const { trackingId, user } = useAuthContext();
  // Capture a campaign referral from the onboarding link (e.g.
  // /onboarding?id=…&cid=<campaign>) into referralOrigin, so downstream
  // (engagement-ad skadi request) can target the campaign.
  useJoinReferral();
  const {
    isAuthenticating,
    isAuthReady,
    authOptionProps,
    isLoggedIn,
    isSignedInRecovery,
    screenBack,
    shouldVerify,
  } = useOnboardingAuth();
  const {
    isOnboardingComplete,
    isOnboardingActionsReady,
    isOnboardingActionsError,
    retryOnboardingActions,
    completeStep,
  } = useOnboardingActions();
  const [isRetryingActions, setIsRetryingActions] = useState(false);
  const isCompletingRef = useRef(false);
  // Ties the funnel analytics events together, across reloads like the
  // server-side sessions did. Set once the funnel starts.
  const [funnelSession, setFunnelSession] = useState<FunnelSession | null>(
    null,
  );
  const isFunnelReady = !!funnelSession;

  const onStepChange = useCallback(
    (stepId: string) => {
      if (funnelSession) {
        saveFunnelSessionStep(funnelSession.id, stepId);
      }
    },
    [funnelSession],
  );

  const onComplete = useCallback(async () => {
    if (isCompletingRef.current) {
      return;
    }

    isCompletingRef.current = true;
    clearFunnelSession();

    // todo: remove the completeStep for EditTag & ContentTypes
    //       once the extension will be adopted enough after the merge.
    const completeOnboarding = () =>
      Promise.all(
        [
          ActionType.CompletedOnboarding,
          ActionType.EditTag,
          ActionType.ContentTypes,
        ].map((action) => completeStep(action)),
      );

    // The app sends anyone without these actions back here, so they are
    // saved before leaving: one retry, then on regardless.
    await completeOnboarding()
      .catch(completeOnboarding)
      .catch(() => undefined);

    await redirectToApp(router);
  }, [router, completeStep]);

  const onRetryActions = useCallback(async () => {
    setIsRetryingActions(true);
    await retryOnboardingActions();
    setIsRetryingActions(false);
  }, [retryOnboardingActions]);

  useEffect(() => {
    const {
      query: { action },
    } = router;

    if (!isAuthReady) {
      return;
    }

    // A logged-in user (with no pending verification) can't act on a
    // login/signup action, so redirect to the app instead of leaving them on a
    // blank render. redirectToApp handles query cleanup and the afterAuth target.
    if (isLoggedIn && !shouldVerify && isLoginOrSignupAction(action)) {
      redirectToApp(router);
      return;
    }

    const isActionPending =
      !!action && !(isLoggedIn && isFunnelHandoffAction(action));

    if (
      isActionPending ||
      isAuthenticating !== false || // also cover the case when auth is still undefined at load time
      isFunnelReady ||
      (isLoggedIn && !isOnboardingActionsReady)
    ) {
      return;
    }

    if (isOnboardingComplete) {
      // If the user is logged in and has completed the onboarding steps,
      // AND no active stepId is there, redirect them to app.
      redirectToApp(router);
    } else {
      // 1. If the user is not onboarded still, we activate the funnel.
      // 2. FunnelStepper will router.replace to the first step
      //    to avoid conflicts, we need to keep this flow detached other redirects
      // A step in the URL resumes the funnel, but only past the signup wall
      // for someone who has finished signing up.
      const { stepId } = router.query;
      setFunnelSession(
        getOrCreateFunnelSession({
          funnel: ONBOARDING_FUNNEL,
          userKey: trackingId,
          urlStepId:
            isLoggedIn && user?.infoConfirmed && typeof stepId === 'string'
              ? stepId
              : null,
        }),
      );
    }
  }, [
    trackingId,
    user?.infoConfirmed,
    isOnboardingComplete,
    isAuthReady,
    isAuthenticating,
    isFunnelReady,
    isLoggedIn,
    shouldVerify,
    isOnboardingActionsReady,
    router,
  ]);

  if (isAuthenticating || isSignedInRecovery) {
    return (
      // These screens render before FunnelStepper mounts, so they take the
      // funnel's chrome directly.
      <div
        className={classNames(
          'relative z-3 flex h-full max-h-dvh min-h-dvh w-full flex-1 flex-col items-center overflow-x-hidden',
        )}
      >
        <FunnelStepTopBar onBack={screenBack} />
        <div className="relative z-2 flex w-full flex-grow flex-col flex-wrap justify-start px-5 pt-3 tablet:flex-row tablet:justify-center tablet:gap-10 tablet:px-6">
          {isSignedInRecovery ? (
            <AuthDataProvider initialEmail={user?.email}>
              <div className="z-1 flex w-full max-w-[26.25rem] flex-col tablet:max-w-[27.5rem]">
                <ForgotPasswordForm simplified />
              </div>
            </AuthDataProvider>
          ) : (
            <AuthOptions {...authOptionProps} />
          )}
        </div>
      </div>
    );
  }

  // Nothing else can tell a signed-in user where they are in onboarding.
  if (isLoggedIn && isOnboardingActionsError && !isOnboardingActionsReady) {
    return (
      <OnboardingError
        onRetry={onRetryActions}
        isRetrying={isRetryingActions}
      />
    );
  }

  if (!funnelSession) {
    return <OnboardingLoading />;
  }

  return (
    <div className="flex min-h-dvh min-w-full flex-col">
      <FunnelStepper
        funnel={ONBOARDING_FUNNEL}
        sessionId={funnelSession.id}
        initialStepId={funnelSession.initialStepId}
        onStepChange={onStepChange}
        onComplete={onComplete}
        isOnboarding
      />
      {/* <HotJarTracking hotjarId="3871311" /> */}
    </div>
  );
}

function Page() {
  const { autoDismissNotifications } = useSettingsContext();

  return (
    <JotaiProvider>
      <ErrorBoundary
        feature="onboarding"
        // A reload keeps ?stepId, so the funnel picks up at the same step.
        fallback={<OnboardingError onRetry={() => window.location.reload()} />}
      >
        <Onboarding />
      </ErrorBoundary>
      <Toast autoDismissNotifications={autoDismissNotifications} />
    </JotaiProvider>
  );
}

Page.layoutProps = { seo };

export default withFeaturesBoundary(Page);
