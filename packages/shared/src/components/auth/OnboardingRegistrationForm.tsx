import type { ReactElement } from 'react';
import React, { cloneElement, useEffect } from 'react';
import classNames from 'classnames';
import type { AuthFormProps, SignupStyle } from './common';
import { providerMap } from './common';
import OrDivider from './OrDivider';
import { useLogContext } from '../../contexts/LogContext';
import type { AuthTriggersType } from '../../lib/auth';
import { AuthEventNames, AuthTriggers } from '../../lib/auth';
import type { ButtonProps } from '../buttons/Button';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { isAndroidNative, isIOSNative } from '../../lib/func';
import { IconSize } from '../Icon';

import { MemberAlready } from '../onboarding/MemberAlready';
import SignupDisclaimer from './SignupDisclaimer';
import { FunnelTargetId } from '../../features/onboarding/types/funnelEvents';
import type { IconProps } from '../Icon';

interface ClassName {
  onboardingSignup?: string;
  onboardingForm?: string;
  onboardingDivider?: string;
}

interface OnboardingRegistrationFormProps extends AuthFormProps {
  onContinueWithEmail?: () => void;
  onExistingEmail?: (email: string) => unknown;
  onSignup?: (email: string) => unknown;
  onProviderClick?: (provider: string, login?: boolean) => unknown;
  targetId?: string;
  isLoginFlow?: boolean;
  logInTitle?: string;
  signUpTitle?: string;
  trigger: AuthTriggersType;
  isReady: boolean;
  isSocialAuthLoading?: boolean;
  className?: ClassName;
  onboardingSignupButton?: ButtonProps<'button'>;
  hideLoginLink?: boolean;
  compact?: boolean;
  signupStyle?: SignupStyle;
  inlineProviders?: boolean;
  inlineFooter?: boolean;
  preferGithub?: boolean;
  onAuthOpenLogged?: () => void;
}

export const isWebView = (): boolean => {
  const { userAgent } = navigator;

  // Define patterns for detecting in-app browsers and devices
  const inAppBrowserPatterns = [
    /FBAN|FBAV/i, // Facebook
    /Instagram/i, // Instagram
    /Twitter/i, // Twitter
    /Line/i, // LINE Messenger
    /LinkedIn/i, // LinkedIn
    /Snapchat/i, // Snapchat
    /WhatsApp/i, // WhatsApp
    /WeChat/i, // WeChat
    /Messenger/i, // Facebook Messenger
    /QQ/i, // QQ Browser
    /Reddit/i, // Reddit
    /Puffin/i, // Puffin Browser
    /TikTok/i, // TikTok
    /musical.ly/i, // TikTok (older)
    /YouTube/i, // YouTube
    /Pinterest/i, // Pinterest
    /Discord/i, // Discord
    /Telegram/i, // Telegram
    /Viber/i, // Viber
    /Slack/i, // Slack
    /Signal/i, // Signal,
    /KakaoTalk/i, // KakaoTalk (Popular in South Korea)
    /Baidu/i, // Baidu (Popular in China)
  ];

  // Advanced in-app detection (WebView or missing Safari)
  const advancedInAppDetection = () => {
    const rules = [
      'WebView', // Generic WebView detection
      '(iPhone|iPod|iPad)(?!.*Safari/)', // iOS WebView without Safari
      'Android.*(wv)', // Android WebView
      '(AppleWebKit)(?!.*Safari)', // iOS Safari WebView (missing Safari in UA)
    ];
    const regex = new RegExp(`(${rules.join('|')})`, 'ig');
    return !!userAgent.match(regex);
  };

  const isInAppBrowser = inAppBrowserPatterns.some((pattern) =>
    pattern.test(userAgent),
  );

  return isInAppBrowser || advancedInAppDetection();
};

// Google blocks its sign-in inside in-app browsers, so those only get GitHub.
const isGoogleBlocked = (): boolean =>
  !isIOSNative() && !isAndroidNative() && isWebView();

const getSignupProviders = (preferGithub: boolean) => {
  if (isIOSNative()) {
    return [providerMap.google, providerMap.apple];
  }
  if (isGoogleBlocked()) {
    return [providerMap.github];
  }
  // Developer-first audiences convert better when GitHub leads the OAuth list.
  return preferGithub
    ? [providerMap.github, providerMap.google]
    : [providerMap.google, providerMap.github];
};

export const OnboardingRegistrationForm = ({
  isReady,
  isSocialAuthLoading,
  onContinueWithEmail,
  onExistingEmail,
  onProviderClick,
  targetId,
  trigger,
  onboardingSignupButton,
  hideLoginLink,
  compact,
  signupStyle,
  inlineProviders,
  inlineFooter,
  preferGithub,
  onAuthOpenLogged,
}: OnboardingRegistrationFormProps): ReactElement => {
  const { logEvent } = useLogContext();
  const isOnboardingTrigger = trigger === AuthTriggers.Onboarding;
  const signupProviders = getSignupProviders(
    preferGithub ?? isOnboardingTrigger,
  );
  const isSplitLayout = !!signupStyle;
  const isCreateAccountCopy = signupStyle === 'splitCreateAccount';
  const isSinglePrimary = signupStyle === 'singlePrimary';

  // `secondary` is GitHub's filled octocat, so it reads at Google's weight.
  const getProviderIcon = (
    icon: ReactElement<IconProps>,
  ): ReactElement<IconProps> => {
    if (isSinglePrimary) {
      return cloneElement(icon, { size: IconSize.XSmall, secondary: true });
    }
    if (isSplitLayout) {
      return cloneElement(icon, { size: IconSize.Medium });
    }
    return icon;
  };

  // The rest step down to a fill rather than an outline, which would read as
  // disabled beside a solid primary.
  const getProviderVariant = (index: number): ButtonVariant => {
    if (!isSinglePrimary) {
      return onboardingSignupButton?.variant ?? ButtonVariant.Primary;
    }
    return index === 0 ? ButtonVariant.Primary : ButtonVariant.Float;
  };

  const trackOpenSignup = () => {
    logEvent({
      event_name: 'click',
      target_type: AuthEventNames.SignUpProvider,
      target_id: 'email',
      extra: JSON.stringify({ trigger }),
    });
  };

  useEffect(() => {
    logEvent({
      event_name: AuthEventNames.OpenSignup,
      extra: JSON.stringify({ trigger }),
      target_id: targetId,
    });

    onAuthOpenLogged?.();
    // Need to run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // text-primary, not white: this button sits on the page background, which is
  // light in light mode — white label on it is invisible
  const tertiarySignupButtonClass =
    '!w-full !border !border-border-subtlest-tertiary !text-text-primary';

  const getEmailButtonClass = (): string => {
    if (compact) {
      return 'mb-4';
    }
    // This margin, not the login link's own, is most of the gap between the CTA
    // and "Already have an account". onb-split-cta lets the signup hero close
    // it further on compact phones.
    if (isSplitLayout) {
      return isSinglePrimary ? 'onb-split-cta' : 'onb-split-cta mb-4';
    }
    if (isOnboardingTrigger) {
      return 'mb-3';
    }
    return 'mb-8';
  };

  const emailButtonLabel = isCreateAccountCopy
    ? 'Create account'
    : 'Continue with email';
  const emailButtonAriaLabel = isCreateAccountCopy
    ? 'Create account'
    : 'Signup using email';
  const onEmailClick = () => {
    trackOpenSignup();
    onContinueWithEmail?.();
  };

  // A plain button, not `Button`: the variant's box, shadow and hover
  // `--button-background` would each need overriding to look like a link.
  // `min-h-12` keeps the tap target at 48px under a 20px label.
  const emailLink = (
    <button
      className={classNames(
        inlineFooter
          ? 'inline-flex min-h-8'
          : [
              getEmailButtonClass(),
              inlineProviders ? '-my-1.5 min-h-11' : 'min-h-12',
              'mx-auto flex justify-center px-3',
            ],
        'items-center text-text-tertiary underline underline-offset-4 transition-colors typo-callout hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-text-tertiary motion-reduce:transition-none',
      )}
      data-funnel-track={FunnelTargetId.SignupProvider}
      disabled={isSocialAuthLoading}
      onClick={onEmailClick}
      type="button"
    >
      {emailButtonLabel}
    </button>
  );

  const emailButton = isSinglePrimary ? (
    emailLink
  ) : (
    <Button
      aria-label={emailButtonAriaLabel}
      className={classNames(
        getEmailButtonClass(),
        (isOnboardingTrigger || isSplitLayout) && tertiarySignupButtonClass,
      )}
      data-funnel-track={FunnelTargetId.SignupProvider}
      disabled={isSocialAuthLoading}
      onClick={onEmailClick}
      size={onboardingSignupButton?.size ?? ButtonSize.Large}
      type="button"
      variant={
        isOnboardingTrigger || isSplitLayout
          ? ButtonVariant.Tertiary
          : ButtonVariant.Float
      }
    >
      {emailButtonLabel}
    </Button>
  );

  const getMemberAlreadyContainerClass = (): string => {
    // Stacked, the split layouts have no footer/disclaimer strip under them, so
    // this centres like the cards/desk walls. The form is bottom-anchored
    // there, so the tight gap is what pushes the buttons down the screen.
    // Once the columns appear it follows the left-aligned column edge again.
    // onb-split-login is a styling hook for the signup hero: it tightens this
    // row on compact phones. Inert anywhere the hero's CSS is not present.
    // Centred on the buttons, not the left edge of the copy. mt-1 because the
    // email link's padded row already supplies most of the gap.
    if (inlineFooter) {
      return 'inline-flex text-text-tertiary typo-callout';
    }
    if (inlineProviders) {
      return 'mx-auto mt-1.5 justify-center text-center text-text-tertiary typo-callout';
    }
    if (isSinglePrimary) {
      return 'onb-split-login mx-auto mt-1 justify-center text-center text-text-tertiary typo-callout laptop:mt-2';
    }
    if (isSplitLayout) {
      return 'onb-split-login mx-auto mt-4 text-center text-text-secondary typo-callout laptop:mx-0 laptop:mt-5 laptop:text-left';
    }
    if (isOnboardingTrigger) {
      return 'mx-auto mt-5 text-center text-text-secondary typo-callout';
    }
    return 'mx-auto mt-6 text-center text-text-secondary typo-callout';
  };

  const memberAlready = !hideLoginLink && (
    <MemberAlready
      onLogin={() => onExistingEmail?.('')}
      className={{
        container: getMemberAlreadyContainerClass(),
        login: isSinglePrimary ? '!text-text-primary' : '!text-inherit',
      }}
    />
  );

  const disclaimer = (
    <SignupDisclaimer className="!text-text-tertiary tablet:!typo-footnote" />
  );

  return (
    <div
      aria-label="Login/Register options"
      className={classNames(
        'flex flex-col',
        inlineProviders ? 'gap-2.5' : 'gap-4',
      )}
    >
      <ul
        aria-label="Social login buttons"
        className={classNames(
          'flex',
          inlineProviders ? 'flex-row gap-3' : 'flex-col gap-4',
        )}
      >
        {signupProviders.map((provider, index) => (
          <li
            key={provider.value}
            className={inlineProviders ? 'flex-1' : undefined}
          >
            <Button
              aria-label={
                isCreateAccountCopy
                  ? `Sign up with ${provider.label}`
                  : `Continue with ${provider.label}`
              }
              className={classNames(
                'w-full',
                // Float's label is text-secondary and the brand mark follows
                // it through currentColor; the fill is the hierarchy, not the
                // label.
                isSinglePrimary && index > 0 && '!text-text-primary',
              )}
              data-funnel-track={FunnelTargetId.SignupProvider}
              disabled={!isReady || isSocialAuthLoading}
              icon={getProviderIcon(provider.icon)}
              loading={!isReady || isSocialAuthLoading}
              onClick={() => onProviderClick?.(provider.value, false)}
              size={onboardingSignupButton?.size ?? ButtonSize.Large}
              type="button"
              variant={getProviderVariant(index)}
            >
              {isCreateAccountCopy
                ? `Sign up with ${provider.label}`
                : `Continue with ${provider.label}`}
            </Button>
          </li>
        ))}
      </ul>
      {isGoogleBlocked() && (
        <p className="text-center text-text-tertiary typo-footnote">
          Using Google? Open this page in your browser to sign in.
        </p>
      )}
      {!isSinglePrimary && (
        <OrDivider
          className={{
            text: 'text-text-tertiary typo-footnote',
          }}
          label={isOnboardingTrigger ? 'or' : 'OR'}
        />
      )}
      {isOnboardingTrigger && inlineFooter && (
        <div>
          {emailButton}
          {memberAlready && (
            <>
              <span aria-hidden className="px-1 text-text-tertiary">
                ·
              </span>
              {memberAlready}
            </>
          )}
        </div>
      )}
      {isOnboardingTrigger && !inlineFooter && (
        <div
          className={classNames(
            'flex flex-col',
            isSplitLayout && !isSinglePrimary
              ? 'items-start text-left'
              : 'text-center',
          )}
        >
          {emailButton}
          {memberAlready}
        </div>
      )}
      {!isOnboardingTrigger && (
        <div className="flex flex-col-reverse text-center">
          {memberAlready}
          {disclaimer}
          {emailButton}
        </div>
      )}
    </div>
  );
};

export default OnboardingRegistrationForm;
