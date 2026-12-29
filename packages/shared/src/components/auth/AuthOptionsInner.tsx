import type { ReactElement } from 'react';
import React, { useCallback, useRef, useEffect, useState } from 'react';
import classNames from 'classnames';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import { useAuthContext } from '../../contexts/AuthContext';
import { Tab, TabContainer } from '../tabs/TabContainer';
import type { RegistrationFormValues } from './RegistrationForm';
import type { RegistrationError } from '../../lib/auth';
import {
  requestNativeAuth,
  isNativeAuthSupported,
  AuthEventNames,
  AuthEvent,
  AuthTriggers,
  autoProfileTriggers,
  isStartupsAuthTrigger,
} from '../../lib/auth';
import {
  getBetterAuthErrorMessage,
  betterAuthSignInNatively,
  betterAuthOneTapCallback,
  betterAuthSendVerificationOTP,
  betterAuthVerifyEmailOTP,
  getBetterAuthSocialRedirectData,
  SignupIntent,
} from '../../lib/betterAuth';
import {
  getSocialAuthCallbackError,
  getSocialAuthErrorMessage,
  hasSocialAuthBootUser,
  IN_APP_BROWSER_AUTH_MESSAGE,
  refetchSocialAuthBoot,
  SOCIAL_AUTH_CALLBACK_BOOT_RETRY_DELAYS_MS,
  SOCIAL_AUTH_POPUP_CLOSED_ERROR,
  SOCIAL_AUTH_POPUP_CLOSED_RECHECK_DELAYS_MS,
  type SocialAuthBootUser,
  SOCIAL_AUTH_RETRY_MESSAGE,
} from './socialAuth';
import { webappUrl, broadcastChannel, isTesting } from '../../lib/constants';
import { getUserDefaultTimezone } from '../../lib/timezones';
import {
  checkIsExtension,
  getChromeIntentUrl,
  isAndroidMetaInAppBrowser,
  isAndroidNative,
  isIOSNative,
  shouldUseSocialAuthPopup,
} from '../../lib/func';
import { useGoogleOneTap } from '../../hooks/auth/useGoogleOneTap';
import { generateNameFromEmail } from '../../lib/strings';
import { generateUsername, claimClaimableItem } from '../../graphql/users';
import useRegistration from '../../hooks/useRegistration';
import { storageWrapper as storage } from '../../lib/storageWrapper';
import type { AuthOptionsProps } from './common';
import { AuthDisplay, providers, SocialProvider } from './common';
import useLogin from '../../hooks/useLogin';
import type { UpdateProfileParameters } from '../../hooks/useProfileForm';
import useProfileForm from '../../hooks/useProfileForm';
import { useLogContext } from '../../contexts/LogContext';
import { useSettingsContext } from '../../contexts/SettingsContext';
import {
  useToastNotification,
  useEventListener,
  usePersistentState,
} from '../../hooks';
import type { SignBackProvider } from '../../hooks/auth/useSignBack';
import { SIGNIN_METHOD_KEY, useSignBack } from '../../hooks/auth/useSignBack';
import type { LoggedUser } from '../../lib/user';
import { Origin } from '../../lib/log';
import { labels } from '../../lib';
import { IconSize } from '../Icon';
import { MailIcon } from '../icons';
import { usePixelsContext } from '../../contexts/PixelsContext';
import { useAuthData } from '../../contexts/AuthDataContext';
import { getUserActions } from '../../graphql/actions';
import { optOutGamification } from '../../graphql/settings';
import { redirectToApp } from '../../features/onboarding/lib/utils';
import { ClickableText } from '../buttons/ClickableText';
import {
  DATE_SINCE_ACTIONS_REQUIRED,
  onboardingCompletedActions,
} from '../../hooks/auth';

const AuthDefault = dynamic(
  () => import(/* webpackChunkName: "authDefault" */ './AuthDefault'),
);

const SocialRegistrationForm = dynamic(() =>
  import(
    /* webpackChunkName: "socialRegistrationForm" */ './SocialRegistrationForm'
  ).then((mod) => mod.SocialRegistrationForm),
);

const RegistrationForm = dynamic(
  () => import(/* webpackChunkName: "registrationForm" */ './RegistrationForm'),
);

const OnboardingRegistrationForm = dynamic(() =>
  import(
    /* webpackChunkName: "onboardingRegistrationForm" */ './OnboardingRegistrationForm'
  ).then((mod) => mod.OnboardingRegistrationForm),
);

const AuthSignBack = dynamic(() =>
  import(/* webpackChunkName: "authSignBack" */ './AuthSignBack').then(
    (mod) => mod.AuthSignBack,
  ),
);

const ForgotPasswordForm = dynamic(
  () =>
    import(/* webpackChunkName: "forgotPasswordForm" */ './ForgotPasswordForm'),
);

const CodeVerificationForm = dynamic(
  () =>
    import(
      /* webpackChunkName: "codeVerificationForm" */ './CodeVerificationForm'
    ),
);

const ChangePasswordForm = dynamic(
  () =>
    import(/* webpackChunkName: "changePasswordForm" */ './ChangePasswordForm'),
);

const AuthHeader = dynamic(
  () => import(/* webpackChunkName: "authHeader" */ './AuthHeader'),
);

const EmailCodeVerification = dynamic(
  () =>
    import(
      /* webpackChunkName: "emailCodeVerification" */ './EmailCodeVerification'
    ),
);

const CHOSEN_PROVIDER_KEY = 'chosen_provider';

function AuthOptionsInner({
  onClose,
  onAuthStateUpdate,
  onSuccessfulLogin,
  onSuccessfulRegistration,
  className = {},
  formRef,
  trigger,
  defaultDisplay = AuthDisplay.Default,
  forceDefaultDisplay,
  onDisplayChange,
  isLoginFlow,
  targetId,
  simplified = false,
  ignoreMessages = false,
  onboardingSignupButton,
  hideLoginLink,
  isOnboardingFunnel,
  onScreenBackChange,
  onLogInChange,
  compact,
  signupStyle,
  inlineProviders,
  inlineFooter,
  preferGithub,
  autoTriggerProvider,
  socialProviderScopes,
  registrationExtraFields,
  hideRegistrationHeadline,
  logInTitle,
  signUpTitle,
  logInDescription,
  signUpDescription,
  signupProviders,
  socialSignupOnly,
}: AuthOptionsProps): ReactElement {
  const { displayToast } = useToastNotification();
  const { syncSettings } = useSettingsContext();
  const { trackSignup } = usePixelsContext();
  const { logEvent } = useLogContext();
  const [isConnected, setIsConnected] = useState(false);
  const [registrationHints, setRegistrationHints] = useState<RegistrationError>(
    {},
  );
  const { refetchBoot, user, isAndroidApp, isAuthReady } = useAuthContext();
  const router = useRouter();
  const isOnboardingOrFunnel = !!router?.pathname?.startsWith('/onboarding');
  const isStartups = isStartupsAuthTrigger(trigger);
  const signupIntent = isStartups ? SignupIntent.Company : undefined;
  const [socialError, setSocialError] = useState<string>();
  const socialProviderRef = useRef<string>(undefined);
  const onSocialError = (message: string) => {
    if (!isStartups) {
      displayToast(message);
      return;
    }

    if (message !== SOCIAL_AUTH_RETRY_MESSAGE) {
      setSocialError(message);
      return;
    }

    const label = providers.find(
      ({ value }) => value === socialProviderRef.current,
    )?.label;
    setSocialError(
      `${label ?? 'Your provider'} didn't finish signing you in. Try again, or use another option.`,
    );
  };
  const [activeDisplay, setActiveDisplay] = useState(() =>
    storage.getItem(SIGNIN_METHOD_KEY) &&
    !forceDefaultDisplay &&
    !isStartups &&
    defaultDisplay !== AuthDisplay.ForgotPassword
      ? AuthDisplay.SignBack
      : defaultDisplay,
  );

  const { email, setEmail } = useAuthData();

  const lastDefaultDisplay = useRef(defaultDisplay);
  useEffect(() => {
    if (lastDefaultDisplay.current === defaultDisplay) {
      return;
    }

    lastDefaultDisplay.current = defaultDisplay;
    setActiveDisplay(defaultDisplay);
  }, [defaultDisplay]);

  const onSetActiveDisplay = (display: AuthDisplay) => {
    onDisplayChange?.(display);
    onAuthStateUpdate?.({ isLoading: false, defaultDisplay: display });
    setActiveDisplay(display);
  };

  const [isForgotPasswordReturn, setIsForgotPasswordReturn] = useState(false);
  const [defaultEntry, setDefaultEntry] = useState({
    isLogin: !!isLoginFlow,
    fromSignBack: false,
  });
  // Parents that mirror `onAuthStateUpdate` into `defaultDisplay` (/onboarding,
  // funnels, recruiter modal) flip it to ForgotPassword once the user gets
  // there, so going "back to defaultDisplay" would be a no-op. Remember the
  // screen the user came from instead.
  const forgotPasswordReturnRef = useRef<AuthDisplay>(
    defaultDisplay === AuthDisplay.ForgotPassword ||
      defaultDisplay === AuthDisplay.CodeVerification
      ? AuthDisplay.Default
      : defaultDisplay,
  );
  const [handleLoginCheck, setHandleLoginCheck] = useState<boolean>(null);
  // A mistyped address is only fixable on the screen that owns the email
  // field, and verification is reached both from signup and from an
  // unverified login, so remember which one to return to.
  const [emailVerificationReturn, setEmailVerificationReturn] = useState(
    AuthDisplay.Registration,
  );
  const socialErrorEventName = useRef(AuthEventNames.LoginError);
  const [chosenProvider, setChosenProvider] = usePersistentState(
    CHOSEN_PROVIDER_KEY,
    null,
  );
  const [activeSocialProvider, setActiveSocialProvider] = useState<
    string | null
  >(null);
  const userSocialProvider = user?.providers?.find((provider) =>
    Object.values(SocialProvider).includes(provider as SocialProvider),
  );
  const socialRegistrationProvider =
    activeSocialProvider || chosenProvider || userSocialProvider;
  const [isRegistration, setIsRegistration] = useState(false);
  const [isSocialAuthLoading, setIsSocialAuthLoading] = useState(false);
  const windowPopup = useRef<Window | null>(null);
  const popupCheckIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const authFlowCompletedRef = useRef(false);
  const authFlowSucceededRef = useRef(false);
  const socialAuthProviderRef = useRef<string | null>(null);
  // Bumped on every new social auth attempt so stale background checks from a
  // previous attempt (e.g. the late popup-closed recheck) become no-ops.
  const socialAuthAttemptRef = useRef(0);
  const isMountedRef = useRef(true);

  const clearPopupCheck = () => {
    if (popupCheckIntervalRef.current) {
      clearInterval(popupCheckIntervalRef.current);
      popupCheckIntervalRef.current = null;
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearPopupCheck();
    };
  }, []);

  const checkForOnboardedUser = async (data: LoggedUser) => {
    onAuthStateUpdate({ isLoading: true });
    const isOnboardingPage = router?.pathname?.startsWith('/onboarding');

    if (isOnboardingPage) {
      if (
        data?.createdAt &&
        new Date(data.createdAt) < DATE_SINCE_ACTIONS_REQUIRED
      ) {
        await redirectToApp(router);
        return true;
      }

      const userActions = await getUserActions();
      const isUserOnboardingComplete = Object.values(
        onboardingCompletedActions,
      ).some((actions) =>
        actions.every((action) =>
          userActions.some((userAction) => userAction.type === action),
        ),
      );

      if (isUserOnboardingComplete) {
        await redirectToApp(router);
        return true;
      }
    }

    onAuthStateUpdate({ isLoading: false });
    return false;
  };

  const { onUpdateSignBack: onSignBackLogin } = useSignBack();
  const { isReady: isRegistrationReady, validateRegistration } =
    useRegistration({
      key: ['registration_form'],
      onInitializeVerification: () => {
        setEmailVerificationReturn(AuthDisplay.Registration);
        onSetActiveDisplay(AuthDisplay.EmailVerification);
      },
      onInvalidRegistration: setRegistrationHints,
      onRedirectFail: () => {
        windowPopup.current?.close();
        windowPopup.current = null;
      },
      onRedirect: (redirect) => {
        if (windowPopup.current) {
          windowPopup.current.location.href = redirect;
        } else {
          window.location.href = redirect;
        }
      },
      keepSession: isOnboardingOrFunnel,
      signupIntent,
    });

  const onProfileSuccess = async (
    options: {
      redirect?: string;
      setSignBack?: boolean;
      isPasswordReset?: boolean;
    } = {},
  ) => {
    setIsRegistration(true);
    const { redirect, setSignBack = true, isPasswordReset } = options;

    if (isStartups && !isPasswordReset) {
      await optOutGamification().catch(() => undefined);
    }

    const { data } = await refetchBoot();

    const isLoggedUser = 'infoConfirmed' in data.user;
    if (!isLoggedUser) {
      return;
    }

    if (data.user && setSignBack) {
      const provider = socialRegistrationProvider || 'password';
      onSignBackLogin(data.user as LoggedUser, provider as SignBackProvider);
    }

    logEvent({
      event_name: AuthEventNames.SignupSuccessfully,
    });
    const loggedUser = data?.user as LoggedUser;
    trackSignup(loggedUser);

    // if redirect is set, move before modal close
    if (redirect) {
      await router.push(redirect);
    }

    onSuccessfulRegistration?.(data?.user);
    onClose?.(null, true);
  };
  const {
    updateUserProfile,
    hint,
    onUpdateHint,
    isLoading: isProfileUpdateLoading,
  } = useProfileForm({ onSuccess: onProfileSuccess });

  const isAutoCompletingProfileRef = useRef(false);
  const autoCompleteProfile = async (
    userEmail: string,
    name?: string,
    // The Startups signup skips the social profile form and its opt-out, so
    // it keeps the default: opted in
    marketing = isStartupsAuthTrigger(trigger),
  ) => {
    if (isAutoCompletingProfileRef.current) {
      return;
    }
    isAutoCompletingProfileRef.current = true;

    try {
      const displayName = name || generateNameFromEmail(userEmail, 'User');

      const username = await generateUsername(displayName);

      updateUserProfile({
        name: displayName,
        username,
        acceptedMarketing: marketing,
      });
    } catch (error) {
      isAutoCompletingProfileRef.current = false;
      logEvent({
        event_name: AuthEventNames.SubmitSignUpFormError,
        extra: JSON.stringify({
          error: 'Failed to auto-complete profile',
          details: error instanceof Error ? error.message : 'Unknown error',
        }),
      });
      displayToast(labels.auth.error.generic);
    }
  };

  const onLoginCheck = async (shouldVerify?: boolean) => {
    if (shouldVerify) {
      setEmailVerificationReturn(AuthDisplay.Default);
      onSetActiveDisplay(AuthDisplay.EmailVerification);
      return;
    }

    if (isRegistration) {
      return;
    }

    if (!user || handleLoginCheck === false) {
      return;
    }

    setHandleLoginCheck(handleLoginCheck === null);

    if (user.infoConfirmed) {
      logEvent({
        event_name: AuthEventNames.LoginSuccessfully,
      });

      // Check for claimable items on login (e.g., Plus subscription)
      claimClaimableItem().then((hasClaimed) => {
        if (hasClaimed) {
          refetchBoot();
        }
      });

      const isAlreadyOnboarded = await checkForOnboardedUser(user);
      if (!isAlreadyOnboarded) {
        onSuccessfulLogin?.();
      }
    } else if (autoProfileTriggers.includes(trigger)) {
      await autoCompleteProfile(user.email, user.name);
    } else {
      onSetActiveDisplay(AuthDisplay.SocialRegistration);
    }
  };

  useEffect(() => {
    onLoginCheck();
    // @NOTE see https://dailydotdev.atlassian.net/l/cp/dK9h1zoM
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const {
    isReady: isLoginReady,
    loginHint,
    onPasswordLogin,
    isPasswordLoginLoading,
  } = useLogin({
    onSuccessfulLogin: onLoginCheck,
    trigger,
    provider: chosenProvider,
    signupIntent,
  });

  const isReady = isTesting ? true : isLoginReady && isRegistrationReady;

  const checkIsLoginMessage = (e: MessageEvent) => {
    return e.data.login === 'true' && e.data.eventKey === AuthEvent.Login;
  };

  const completeSocialAuthRef =
    useRef<
      (user: SocialAuthBootUser, provider?: string | null) => Promise<void>
    >(undefined);

  const completeSocialAuth = async (
    bootUser: SocialAuthBootUser,
    authProvider?: string | null,
  ) => {
    // The popup-closed poll and a late callback message can both reach this
    // point for the same attempt. Only the first one may run the success flow.
    if (authFlowSucceededRef.current) {
      return;
    }
    authFlowSucceededRef.current = true;

    // If user is confirmed we can proceed with logging them in
    if ('infoConfirmed' in bootUser && bootUser.infoConfirmed) {
      setIsSocialAuthLoading(false);
      await onSignBackLogin(
        bootUser as LoggedUser,
        authProvider as SignBackProvider,
      );
      const isAlreadyOnboarded = await checkForOnboardedUser(
        bootUser as LoggedUser,
      );
      if (!isAlreadyOnboarded) {
        onSuccessfulLogin?.();
      }
      return;
    }

    if (autoProfileTriggers.includes(trigger)) {
      setIsSocialAuthLoading(false);
      const loggedUser = bootUser as LoggedUser;
      await autoCompleteProfile(loggedUser.email, loggedUser.name);
      return;
    }

    setIsSocialAuthLoading(false);
    await setChosenProvider(authProvider || 'password');
    onAuthStateUpdate?.({ defaultDisplay: AuthDisplay.SocialRegistration });
    onSetActiveDisplay(AuthDisplay.SocialRegistration);
  };

  const recheckSessionAfterPopupClosed = async (
    authProvider?: string | null,
  ) => {
    const attempt = socialAuthAttemptRef.current;
    let boot: Awaited<ReturnType<typeof refetchSocialAuthBoot>>;
    try {
      boot = await refetchSocialAuthBoot(
        refetchBoot,
        SOCIAL_AUTH_POPUP_CLOSED_RECHECK_DELAYS_MS,
      );
    } catch {
      return;
    }

    const isStale =
      !isMountedRef.current ||
      attempt !== socialAuthAttemptRef.current ||
      authFlowSucceededRef.current;
    if (isStale || !hasSocialAuthBootUser(boot?.user)) {
      return;
    }

    await completeSocialAuthRef.current?.(boot.user, authProvider);
  };

  const handleLoginMessage = async (
    e?: MessageEvent,
    providerOverride?: string,
    { isPopupClosed = false }: { isPopupClosed?: boolean } = {},
  ) => {
    const authProvider =
      providerOverride || chosenProvider || socialAuthProviderRef.current;
    setActiveSocialProvider(authProvider);
    authFlowCompletedRef.current = true;
    clearPopupCheck();
    const popup = windowPopup.current;
    windowPopup.current = null;
    if (popup && !popup.closed) {
      popup.close();
      // Retry after a short delay — some browsers defer the close when the
      // popup is still settling after a redirect chain.
      setTimeout(() => {
        if (!popup.closed) {
          popup.close();
        }
      }, 300);
    }

    const callbackError = getSocialAuthCallbackError(e?.data);
    const callbackData =
      typeof e?.data === 'object' ? JSON.stringify(e.data) : undefined;
    const socialErrorMessage = getSocialAuthErrorMessage(callbackError);

    let boot;
    try {
      boot = await refetchSocialAuthBoot(
        refetchBoot,
        e && !callbackError
          ? SOCIAL_AUTH_CALLBACK_BOOT_RETRY_DELAYS_MS
          : undefined,
      );
    } catch (error) {
      setIsSocialAuthLoading(false);
      onAuthStateUpdate?.({ isLoading: false });
      logEvent({
        event_name: socialErrorEventName.current,
        extra: JSON.stringify({
          provider: authProvider,
          error: getBetterAuthErrorMessage(
            error,
            'Failed to refresh Better Auth social auth state',
          ),
          callbackError,
          origin: 'betterauth social auth boot',
          data: callbackData,
        }),
      });
      if (!authFlowSucceededRef.current) {
        onSocialError(socialErrorMessage);
      }
      return;
    }

    if (!hasSocialAuthBootUser(boot?.user) && isPopupClosed) {
      setIsSocialAuthLoading(false);
      onAuthStateUpdate?.({ isLoading: false });
      logEvent({
        event_name: socialErrorEventName.current,
        extra: JSON.stringify({
          provider: authProvider,
          error: SOCIAL_AUTH_POPUP_CLOSED_ERROR,
          origin: 'betterauth social popup closed',
        }),
      });
      // Some browsers report the popup as closed before the session cookie
      // lands. Re-check boot once more in the background (no loading state)
      // and finish the sign-in if a session shows up.
      recheckSessionAfterPopupClosed(authProvider);
      return;
    }

    if (!hasSocialAuthBootUser(boot?.user)) {
      setIsSocialAuthLoading(false);
      onAuthStateUpdate?.({ isLoading: false });
      logEvent({
        event_name: socialErrorEventName.current,
        extra: JSON.stringify({
          provider: authProvider,
          error:
            callbackError ||
            'Could not find authenticated user after social authentication',
          origin: callbackError
            ? 'betterauth social auth callback'
            : 'betterauth social auth boot',
          data: callbackData,
        }),
      });
      if (!authFlowSucceededRef.current) {
        onSocialError(socialErrorMessage);
      }
      return;
    }

    await completeSocialAuth(boot.user, authProvider);
  };

  completeSocialAuthRef.current = completeSocialAuth;

  const onProviderClick = async (provider: string, login = true) => {
    if (isSocialAuthLoading) {
      return;
    }
    socialProviderRef.current = provider;
    setSocialError(undefined);
    const authErrorEventName = login
      ? AuthEventNames.LoginError
      : AuthEventNames.RegistrationError;

    logEvent({
      event_name: 'click',
      target_type: login
        ? AuthEventNames?.LoginProvider
        : AuthEventNames.SignUpProvider,
      target_id: provider,
      extra: JSON.stringify({ trigger }),
    });
    if (isAndroidMetaInAppBrowser()) {
      window.location.href = getChromeIntentUrl(window.location.href);
      setTimeout(() => {
        if (document.visibilityState === 'visible') {
          onSocialError(IN_APP_BROWSER_AUTH_MESSAGE);
        }
      }, 2000);
      return;
    }
    socialErrorEventName.current = authErrorEventName;
    authFlowSucceededRef.current = false;
    socialAuthAttemptRef.current += 1;
    socialAuthProviderRef.current = provider;
    setActiveSocialProvider(provider);
    setIsSocialAuthLoading(true);

    const additionalData = {
      timezone: getUserDefaultTimezone(),
      signupIntent,
    };

    if (isNativeAuthSupported(provider)) {
      // Why native sign-in ended without a token, when the app says so or
      // never answers. A cancel is the user's choice and stays quiet.
      let nativeFailure: { error: string; code?: string } | undefined;
      const res = await requestNativeAuth(provider, {
        signupIntent,
        onTimeout: () => {
          nativeFailure = { error: 'No reply from the app' };
        },
        onFailure: ({ error, code, cancelled }) => {
          if (!cancelled) {
            nativeFailure = { error, code };
          }
        },
      });
      if (!res) {
        setIsSocialAuthLoading(false);
        if (nativeFailure) {
          logEvent({
            event_name: authErrorEventName,
            extra: JSON.stringify({
              provider,
              ...nativeFailure,
              origin: isAndroidNative()
                ? Origin.AndroidNativeAuth
                : Origin.IOSNativeAuth,
            }),
          });
          onSocialError(SOCIAL_AUTH_RETRY_MESSAGE);
        }
        return;
      }
      const result = await betterAuthSignInNatively(
        provider,
        res,
        additionalData,
      );
      if (result.error) {
        logEvent({
          event_name: authErrorEventName,
          extra: JSON.stringify({
            provider,
            error: result.error,
            origin: 'betterauth native id token',
          }),
        });
        setIsSocialAuthLoading(false);
        onSocialError(SOCIAL_AUTH_RETRY_MESSAGE);
        return;
      }
      await setChosenProvider(provider);
      await handleLoginMessage(undefined, provider);
      return;
    }
    const shouldUsePopup = shouldUseSocialAuthPopup();
    onAuthStateUpdate?.({ isLoading: true });
    if (shouldUsePopup) {
      windowPopup.current = window.open();
    }
    const callbackURL = `${webappUrl}callback?login=true`;
    const { url: socialUrl, error } = await getBetterAuthSocialRedirectData(
      provider.toLowerCase(),
      callbackURL,
      additionalData,
      socialProviderScopes,
    );
    if (!socialUrl) {
      logEvent({
        event_name: authErrorEventName,
        extra: JSON.stringify({
          provider,
          error: error || 'Failed to get social login URL',
          origin: 'betterauth social url',
        }),
      });
      windowPopup.current?.close();
      windowPopup.current = null;
      setIsSocialAuthLoading(false);
      onSocialError(SOCIAL_AUTH_RETRY_MESSAGE);
      onAuthStateUpdate?.({ isLoading: false });
      return;
    }
    if (!windowPopup.current) {
      await setChosenProvider(provider);
      window.location.href = socialUrl;
      return;
    }
    windowPopup.current.location.href = socialUrl;
    await setChosenProvider(provider);
    onAuthStateUpdate?.({ isLoading: true });

    authFlowCompletedRef.current = false;
    clearPopupCheck();
    const popup = windowPopup.current;
    popupCheckIntervalRef.current = setInterval(() => {
      if (popup && !popup.closed) {
        return;
      }
      clearPopupCheck();
      windowPopup.current = null;
      if (authFlowCompletedRef.current) {
        return;
      }
      // Popup closed without delivering a completion message. The user may
      // still be authenticated (session cookies set even when postMessage is
      // missed/dropped); verify via boot before surfacing an error toast.
      handleLoginMessage(undefined, provider, { isPopupClosed: true });
    }, 500);
  };

  const handleOneTapCredential = async (idToken: string) => {
    if (isSocialAuthLoading) {
      return;
    }
    const isLogin = isLoginFlow ?? true;
    socialErrorEventName.current = isLogin
      ? AuthEventNames.LoginError
      : AuthEventNames.RegistrationError;
    authFlowSucceededRef.current = false;
    socialAuthAttemptRef.current += 1;
    setIsSocialAuthLoading(true);
    logEvent({
      event_name: 'click',
      target_type: isLogin
        ? AuthEventNames.LoginProvider
        : AuthEventNames.SignUpProvider,
      target_id: 'google',
      extra: JSON.stringify({ trigger, origin: Origin.AuthOneTap }),
    });

    const result = await betterAuthOneTapCallback({
      idToken,
      timezone: getUserDefaultTimezone(),
      signupIntent,
    });

    if (result.error) {
      logEvent({
        event_name: socialErrorEventName.current,
        extra: JSON.stringify({
          provider: 'google',
          error: result.error,
          origin: Origin.AuthOneTap,
        }),
      });
      setIsSocialAuthLoading(false);
      onSocialError(SOCIAL_AUTH_RETRY_MESSAGE);
      return;
    }

    await setChosenProvider('google');
    await handleLoginMessage(undefined, 'google');
  };

  const [hasLoggedAuthOpen, setHasLoggedAuthOpen] = useState(false);
  // Lives here so Log in's email screen survives the trip to Forgot password or
  // Verify email and back. Picking email closes One Tap: on Sign up that's the
  // move to the registration form, on Log in it's this screen.
  const emailLogin = useState(() => !!isLoginFlow && !!email);
  const [isEmailLogin, setIsEmailLogin] = emailLogin;
  const isEmailFormFromSignup = useRef(false);

  const canUseOneTap =
    isAuthReady &&
    !user &&
    !checkIsExtension() &&
    !isIOSNative() &&
    !isAndroidApp &&
    !isNativeAuthSupported('google') &&
    hasLoggedAuthOpen &&
    !isEmailLogin &&
    trigger !== AuthTriggers.Agentstore &&
    (activeDisplay === AuthDisplay.Default ||
      activeDisplay === AuthDisplay.OnboardingSignup);
  useGoogleOneTap({
    enabled: canUseOneTap,
    onCredential: handleOneTapCredential,
  });

  const onProviderClickRef = useRef(onProviderClick);
  onProviderClickRef.current = onProviderClick;
  const autoTriggerFiredProvider = useRef<string | null>(null);

  useEffect(() => {
    if (
      !autoTriggerProvider ||
      autoTriggerFiredProvider.current === autoTriggerProvider
    ) {
      return;
    }
    autoTriggerFiredProvider.current = autoTriggerProvider;
    onProviderClickRef.current(autoTriggerProvider, false);
  }, [autoTriggerProvider]);

  const onProviderMessage = async (e: MessageEvent) => {
    if (checkIsLoginMessage(e)) {
      return handleLoginMessage(e);
    }

    if (e.data?.eventKey !== AuthEvent.SocialRegistration || ignoreMessages) {
      return undefined;
    }

    return handleLoginMessage(e);
  };

  useEventListener(broadcastChannel, 'message', onProviderMessage);

  useEventListener(globalThis, 'message', onProviderMessage);

  // Without a popup the provider opens in this page. Going back can restore the
  // page exactly as it was left, with the buttons still waiting for a sign-in
  // that was abandoned.
  useEventListener(globalThis, 'pageshow', (e: PageTransitionEvent) => {
    if (!e.persisted || !isSocialAuthLoading || windowPopup.current) {
      return;
    }
    setIsSocialAuthLoading(false);
    onAuthStateUpdate?.({ isLoading: false });
  });

  const onEmailRegistration = (emailAd: string) => {
    // before displaying registration, ensure the email doesn't exist
    isEmailFormFromSignup.current = true;
    setIsForgotPasswordReturn(false);
    onSetActiveDisplay(AuthDisplay.Registration);
    setEmail(emailAd);
  };

  const onSocialCompletion = async (params: UpdateProfileParameters) => {
    updateUserProfile({ ...params });
    await syncSettings();
  };

  const onRegister = async (params: RegistrationFormValues) => {
    await validateRegistration({
      ...params,
      method: 'password',
    });
  };

  const onForgotPassword = (withEmail?: string) => {
    logEvent({
      event_name: 'click',
      target_type: AuthEventNames.ForgotPassword,
    });
    setEmail(withEmail);
    if (
      activeDisplay !== AuthDisplay.ForgotPassword &&
      activeDisplay !== AuthDisplay.CodeVerification
    ) {
      forgotPasswordReturnRef.current = activeDisplay;
    }
    onSetActiveDisplay(AuthDisplay.ForgotPassword);
  };

  const onForgotPasswordBack = () => {
    setIsForgotPasswordReturn(true);
    onSetActiveDisplay(defaultDisplay);
  };

  const onBackToLogin = () => {
    setIsForgotPasswordReturn(true);
    onSetActiveDisplay(forgotPasswordReturnRef.current);
  };

  const onBackFromVerify = () => {
    if (emailVerificationReturn === AuthDisplay.Default) {
      onAuthStateUpdate?.({ isLoginFlow: true });
    }
    onSetActiveDisplay(emailVerificationReturn);
  };

  const onBackFromEmailForm = () => {
    if (!isEmailFormFromSignup.current) {
      onAuthStateUpdate?.({ defaultDisplay: AuthDisplay.OnboardingSignup });
      return;
    }

    onAuthStateUpdate?.({ isLoginFlow: false });
    onSetActiveDisplay(AuthDisplay.Default);
  };

  const screenBacks: Partial<Record<AuthDisplay, () => void>> = {
    [AuthDisplay.Registration]: onBackFromEmailForm,
    [AuthDisplay.EmailVerification]: onBackFromVerify,
    [AuthDisplay.ForgotPassword]: onBackToLogin,
    ...(isEmailLogin && {
      [AuthDisplay.Default]: () => setIsEmailLogin(false),
    }),
  };

  const screenBack = screenBacks[activeDisplay];
  const screenBackRef = useRef(screenBack);
  screenBackRef.current = screenBack;
  const hasScreenBack = !!screenBack;
  const onScreenBack = useCallback(() => screenBackRef.current?.(), []);

  useEffect(() => {
    onScreenBackChange?.(hasScreenBack ? onScreenBack : undefined);

    return () => onScreenBackChange?.(undefined);
  }, [onScreenBackChange, hasScreenBack, onScreenBack]);

  const onBackFromRegistration = () => {
    setIsForgotPasswordReturn(false);
    onAuthStateUpdate?.({ isLoginFlow: false });
    onSetActiveDisplay(defaultDisplay);
  };

  const onExistingEmailLogin = (existingEmail?: string) => {
    if (existingEmail) {
      setEmail(existingEmail);
      setIsEmailLogin(true);
    }
    onAuthStateUpdate?.({
      isLoginFlow: true,
      defaultDisplay: AuthDisplay.Default,
      ...(existingEmail && { email: existingEmail }),
    });
    setActiveDisplay(AuthDisplay.Default);
  };

  const onEmailLogin: typeof onPasswordLogin = (params) => {
    setEmail(params.identifier);
    onPasswordLogin(params);
  };

  return (
    <div
      className={classNames(
        'z-1 flex w-full flex-col rounded-16',
        isStartups ? 'max-w-full' : 'max-w-[26.25rem] overflow-y-auto',
        !simplified && 'bg-background-default',
        defaultDisplay === AuthDisplay.OnboardingSignup && !compact
          ? 'min-h-[21.25rem]'
          : undefined,
        className?.container,
      )}
    >
      <TabContainer<AuthDisplay>
        controlledActive={forceDefaultDisplay ? defaultDisplay : activeDisplay}
        onActiveChange={(active) => onSetActiveDisplay(active)}
        showHeader={false}
        shouldFocusTabOnChange
      >
        <Tab label={AuthDisplay.Default}>
          <AuthDefault
            isLoading={isPasswordLoginLoading}
            isLoginFlow={isForgotPasswordReturn || isLoginFlow}
            initialLoginFlow={defaultEntry.isLogin}
            onBack={
              defaultEntry.fromSignBack
                ? () => onSetActiveDisplay(AuthDisplay.SignBack)
                : undefined
            }
            isReady={isReady}
            loginHint={loginHint}
            onForgotPassword={onForgotPassword}
            onPasswordLogin={onEmailLogin}
            onProviderClick={onProviderClick}
            onSignup={onEmailRegistration}
            emailLogin={emailLogin}
            loginEmail={email}
            hasTopBarBack={!!onScreenBackChange}
            isSocialAuthLoading={isSocialAuthLoading}
            providers={providers}
            logInTitle={logInTitle}
            signUpTitle={signUpTitle}
            logInDescription={logInDescription}
            signUpDescription={signUpDescription}
            signupProviders={signupProviders}
            socialSignupOnly={socialSignupOnly}
            hideLoginLink={hideLoginLink}
            isStartups={isStartups}
            onLogInChange={onLogInChange}
            socialError={socialError}
            simplified={simplified}
            trigger={trigger}
            onAuthOpenLogged={() => setHasLoggedAuthOpen(true)}
          />
        </Tab>
        <Tab label={AuthDisplay.SocialRegistration}>
          <SocialRegistrationForm
            formRef={formRef}
            provider={socialRegistrationProvider}
            onSignup={onSocialCompletion}
            hints={hint}
            isLoading={isProfileUpdateLoading}
            onUpdateHints={onUpdateHint}
            simplified={simplified}
            isOnboardingFunnel={isOnboardingFunnel}
            {...(user?.isPlus && {
              title: 'Complete your profile',
            })}
          />
        </Tab>
        <Tab label={AuthDisplay.Registration}>
          <RegistrationForm
            formRef={formRef}
            isStartups={isStartups}
            simplified={simplified}
            showHeadline={!hideRegistrationHeadline}
            isOnboardingFunnel={isOnboardingFunnel}
            extraFields={registrationExtraFields}
            hints={registrationHints}
            onBack={
              defaultDisplay !== AuthDisplay.Registration
                ? onBackFromRegistration
                : undefined
            }
            onBackToIntro={
              // Only offer "back to intro" when an OnboardingSignup screen is
              // actually the entry point (e.g. /onboarding, auth banner).
              // The inline modal lands on Default and there's no intro to
              // return to.
              defaultDisplay === AuthDisplay.OnboardingSignup
                ? () => {
                    onAuthStateUpdate?.({
                      isAuthenticating: undefined,
                      defaultDisplay: AuthDisplay.OnboardingSignup,
                    });
                  }
                : undefined
            }
            onExistingEmailLoginClick={onExistingEmailLogin}
            onSignup={(params) => {
              setEmail(params['traits.email']);
              return onRegister(params);
            }}
            onUpdateHints={setRegistrationHints}
            trigger={trigger}
            token={undefined}
            targetId={targetId}
          />
        </Tab>
        <Tab label={AuthDisplay.OnboardingSignup}>
          <OnboardingRegistrationForm
            onContinueWithEmail={() => {
              isEmailFormFromSignup.current = false;
              onAuthStateUpdate?.({
                isAuthenticating: true,
                defaultDisplay: AuthDisplay.Registration,
              });
              setActiveDisplay(AuthDisplay.Registration);
            }}
            onSignup={(signupEmail) => {
              isEmailFormFromSignup.current = false;
              onAuthStateUpdate?.({
                isAuthenticating: true,
                email: signupEmail,
                defaultDisplay: AuthDisplay.Registration,
              });
              setEmail(signupEmail);
              setActiveDisplay(AuthDisplay.Registration);
            }}
            onExistingEmail={(existingEmail) => {
              onAuthStateUpdate?.({
                isAuthenticating: true,
                isLoginFlow: true,
                email: existingEmail,
              });
              setEmail(existingEmail);
              setActiveDisplay(AuthDisplay.Default);
            }}
            onProviderClick={onProviderClick}
            trigger={trigger}
            isReady={isReady}
            isSocialAuthLoading={isSocialAuthLoading}
            simplified={simplified}
            targetId={targetId}
            className={className}
            onboardingSignupButton={onboardingSignupButton}
            hideLoginLink={hideLoginLink}
            compact={compact}
            signupStyle={signupStyle}
            inlineProviders={inlineProviders}
            inlineFooter={inlineFooter}
            preferGithub={preferGithub}
            onAuthOpenLogged={() => setHasLoggedAuthOpen(true)}
          />
        </Tab>
        <Tab label={AuthDisplay.SignBack}>
          <AuthSignBack
            onRegister={(canGoBack) => {
              if (isLoginFlow) {
                onAuthStateUpdate?.({ isLoginFlow: false });
              }
              setIsForgotPasswordReturn(false);
              setDefaultEntry({ isLogin: false, fromSignBack: !!canGoBack });
              setIsConnected(false);
              onSetActiveDisplay(AuthDisplay.Default);
            }}
            isLoginFlow={isLoginFlow}
            isConnectedAccount={isConnected}
            onProviderClick={onProviderClick}
            isProviderLoading={isSocialAuthLoading}
            simplified={simplified}
            isOnboardingFunnel={isOnboardingFunnel}
            onShowLoginOptions={(canGoBack) => {
              if (!isLoginFlow && onAuthStateUpdate) {
                onAuthStateUpdate({ isLoginFlow: true });
              }
              setDefaultEntry({ isLogin: true, fromSignBack: !!canGoBack });
              setIsConnected(false);
              setActiveDisplay(AuthDisplay.Default);
            }}
            loginFormProps={{
              isReady,
              loginHint,
              onPasswordLogin,
              onForgotPassword,
              isLoading: isPasswordLoginLoading,
              autoFocus: false,
              onSignup: onForgotPasswordBack,
              className: 'w-full',
            }}
          />
        </Tab>
        <Tab label={AuthDisplay.ForgotPassword}>
          <ForgotPasswordForm
            isStartups={isStartups}
            hasTopBarBack={!!onScreenBackChange}
            onBack={onBackToLogin}
            simplified={simplified}
          />
        </Tab>
        <Tab label={AuthDisplay.CodeVerification}>
          <CodeVerificationForm
            onBack={onBackToLogin}
            simplified={simplified}
          />
        </Tab>
        <Tab label={AuthDisplay.ChangePassword}>
          <ChangePasswordForm
            onSubmit={() =>
              onProfileSuccess({ redirect: '/', isPasswordReset: true })
            }
            simplified={simplified}
          />
        </Tab>
        <Tab label={AuthDisplay.EmailVerification}>
          {simplified && !isStartups && (
            <MailIcon size={IconSize.XXLarge} className="mx-auto mb-2" />
          )}
          {!isStartups && (
            <AuthHeader
              simplified={simplified}
              onboardingHeadline={isOnboardingFunnel}
              title="Verify your email"
              onBack={simplified ? undefined : onBackFromVerify}
            />
          )}
          {!simplified && (
            <MailIcon size={IconSize.XXLarge} className="mx-auto mt-8" />
          )}
          <EmailCodeVerification
            isStartups={isStartups}
            className={simplified ? undefined : '!pt-4'}
            isOnboardingFunnel={isOnboardingFunnel}
            onChangeEmail={onBackFromVerify}
            onSubmit={onProfileSuccess}
            onVerifyCode={async (code) => {
              const res = await betterAuthVerifyEmailOTP(email, code);
              if (res.error) {
                throw new Error(res.error);
              }
            }}
            onResendCode={async () => {
              const res = await betterAuthSendVerificationOTP(email);
              if (res.error) {
                throw new Error(res.error);
              }
            }}
            // An unverified login lands here without a code on its way
            canResendImmediately={
              emailVerificationReturn === AuthDisplay.Default
            }
          />
          {emailVerificationReturn === AuthDisplay.Registration &&
            !isStartups && (
              // Signing up with an email that already has an account lands
              // here too, since the API won't say the account exists, and no
              // code is ever sent.
              <p className="mt-4 text-center text-text-tertiary typo-callout">
                Already have an account?{' '}
                <ClickableText
                  className="inline-flex font-bold !text-text-primary underline hover:no-underline"
                  onClick={() => onExistingEmailLogin(email)}
                >
                  Log in
                </ClickableText>
              </p>
            )}
        </Tab>
      </TabContainer>
    </div>
  );
}

export default AuthOptionsInner;
