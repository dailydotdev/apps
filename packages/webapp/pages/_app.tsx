import type { ReactElement, ReactNode } from 'react';
import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { AppProps } from 'next/app';
import dynamic from 'next/dynamic';
import Head from 'next/head';
import { useConsoleLogo } from '@dailydotdev/shared/src/hooks/useConsoleLogo';
import { DefaultSeo, NextSeo } from 'next-seo';
import type { DehydratedState } from '@tanstack/react-query';
import {
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { useIubendaConsentMirror } from '@dailydotdev/shared/src/hooks/useIubendaConsentMirror';
import { ProgressiveEnhancementContextProvider } from '@dailydotdev/shared/src/contexts/ProgressiveEnhancementContext';
import { SubscriptionContextProvider } from '@dailydotdev/shared/src/contexts/SubscriptionContext';
import { ShortcutsProvider } from '@dailydotdev/shared/src/features/shortcuts/contexts/ShortcutsProvider';
import { canonicalFromRouter } from '@dailydotdev/shared/src/lib/canonical';
import '@dailydotdev/shared/src/styles/globals.css';
import useLogPageView from '@dailydotdev/shared/src/hooks/log/useLogPageView';
import { BootDataProvider } from '@dailydotdev/shared/src/contexts/BootProvider';
import { ShellStateProvider } from '@dailydotdev/shared/src/contexts/ShellStateProvider';
import { PostReferrerContextProvider } from '@dailydotdev/shared/src/contexts/PostReferrerContext';
import useDeviceId from '@dailydotdev/shared/src/hooks/log/useDeviceId';
import { useError } from '@dailydotdev/shared/src/hooks/useError';
import { useIOSError } from '@dailydotdev/shared/src/hooks/useIOSError';
import { useNativeBridge } from '@dailydotdev/shared/src/hooks/useNativeBridge';
import { useInAppLinks } from '@dailydotdev/shared/src/hooks/useInAppLinks';
import { usePostPrefetch } from '@dailydotdev/shared/src/hooks/usePostPrefetch';
import { BootApp } from '@dailydotdev/shared/src/lib/boot';
import { useNotificationContext } from '@dailydotdev/shared/src/contexts/NotificationsContext';
import { getUnreadText } from '@dailydotdev/shared/src/components/notifications/utils';
import {
  useFeedbackModal,
  useActiveModal,
  useLazyModal,
} from '@dailydotdev/shared/src/hooks/useLazyModal';
import { defaultQueryClientConfig } from '@dailydotdev/shared/src/lib/query';
import { useWebVitals } from '@dailydotdev/shared/src/hooks/useWebVitals';
import { LazyModalElement } from '@dailydotdev/shared/src/components/modals/LazyModalElement';
import { useScrollRestoration } from '@dailydotdev/shared/src/hooks/useScrollRestoration';
import { useShellRouteStack } from '@dailydotdev/shared/src/components/shell/shellNav';
import { useScrollbarWidth } from '@dailydotdev/shared/src/hooks/useScrollbarWidth';
import { PushNotificationContextProvider } from '@dailydotdev/shared/src/contexts/PushNotificationContext';
import { useThemedAsset } from '@dailydotdev/shared/src/hooks/utils';
import { useIsLightTheme } from '@dailydotdev/shared/src/hooks/utils/useThemedAsset';
import { useIsStandaloneApp } from '@dailydotdev/shared/src/hooks/utils/useIsStandaloneApp';
import { DndContextProvider } from '@dailydotdev/shared/src/contexts/DndContext';
import { structuredCloneJsonPolyfill } from '@dailydotdev/shared/src/lib/structuredClone';
import { installDomMutationGuard } from '@dailydotdev/shared/src/lib/domMutationGuard';
import { fromCDN } from '@dailydotdev/shared/src/lib';
import { isAndroidNative } from '@dailydotdev/shared/src/lib/func';
import { useOnboardingActions } from '@dailydotdev/shared/src/hooks/auth';
import { useCheckCoresRole } from '@dailydotdev/shared/src/hooks/useCheckCoresRole';
import {
  messageHandlerExists,
  postWebKitMessage,
  requestIOSTracking,
  WebKitMessageHandlers,
} from '@dailydotdev/shared/src/lib/ios';
import { useCheckLocation } from '@dailydotdev/shared/src/hooks/useCheckLocation';
import { useEnsureUserTimezone } from '@dailydotdev/shared/src/hooks/useEnsureUserTimezone';
import { useStreakViewQueue } from '@dailydotdev/shared/src/hooks/streaks/useStreakViewQueue';
import { getSlackShareReturnSearch } from '@dailydotdev/shared/src/hooks/integrations/slack/slackShareReturnParams';
import { lazyComponent } from '@dailydotdev/shared/src/lib/lazyComponent';
import Seo, { defaultSeo, defaultSeoTitle, robotsProps } from '../next-seo';
import useWebappVersion from '../hooks/useWebappVersion';
import { getAppOrigin, getSiteOrigin, toJsonLd } from '../lib/seo';
import { getOnboardingRedirect } from '../lib/onboardingRedirect';
import { isBareEmbedRoute } from '../lib/bareEmbedRoute';
import { PixelsProvider } from '../context/PixelsContext';
import { redactSensitivePath } from '../lib/sensitivePages';
import { ConsentStubs } from '../components/ConsentStubs';
import { FeedAlgorithmPreload } from '../components/FeedAlgorithmPreload';

structuredCloneJsonPolyfill();
installDomMutationGuard();

const AuthModal = dynamic(
  () =>
    import(
      /* webpackChunkName: "authModal" */ '@dailydotdev/shared/src/components/auth/AuthModal'
    ),
);

// Waits for boot anyway, so its chunk loads while boot is on its way.
const Iubenda = lazyComponent(() =>
  Promise.all([
    import('../components/Iubenda'),
    import('../styles/iubenda.css'),
  ]).then(([mod]) => mod.Iubenda),
);

if (typeof window !== 'undefined') {
  Iubenda.preload();
}

const SlackShareReturn = dynamic(
  () =>
    import(
      /* webpackChunkName: "slackShareReturn" */ '@dailydotdev/shared/src/hooks/integrations/slack/SlackShareReturn'
    ),
);

const ReactQueryDevtools =
  process.env.NODE_ENV === 'development'
    ? dynamic(() =>
        import('@tanstack/react-query-devtools').then(
          (mod) => mod.ReactQueryDevtools,
        ),
      )
    : (): null => null;

interface ComponentGetLayout {
  getLayout?: (
    page: ReactNode,
    pageProps: Record<string, unknown>,
    layoutProps: Record<string, unknown>,
  ) => ReactNode;
  layoutProps?: Record<string, unknown>;
}

const getRedirectUri = () =>
  `${window.location.origin}${window.location.pathname}`;

const APP_ORIGIN = getAppOrigin();
const SITE_ORIGIN = getSiteOrigin();

const GLOBAL_SEO_JSON_LD = toJsonLd({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_ORIGIN}/#organization`,
      name: 'daily.dev',
      url: SITE_ORIGIN,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_ORIGIN}/apple-touch-icon.png`,
        width: 180,
        height: 180,
      },
      sameAs: [
        'https://twitter.com/dailydotdev',
        'https://github.com/dailydotdev',
        'https://www.linkedin.com/company/daily-dev-ltd',
      ],
    },
    {
      '@type': 'WebSite',
      '@id': `${APP_ORIGIN}/#website`,
      url: APP_ORIGIN,
      name: 'daily.dev',
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${APP_ORIGIN}/search?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
  ],
});

interface PageLayoutProps extends Pick<AppProps, 'Component' | 'pageProps'> {
  canonical: string;
  isLightTheme: boolean;
  isStandaloneApp: boolean;
  themeColor: string;
  unreadText?: string;
}

// Memoized so the page and its layout render for what they read themselves,
// not for every update of the app around them. The app's head tags render here
// because the page's own must follow them on every update to win over them.
const PageLayout = memo(function PageLayout({
  Component,
  pageProps,
  canonical,
  isLightTheme,
  isStandaloneApp,
  themeColor,
  unreadText,
}: PageLayoutProps): ReactElement {
  const { getLayout, layoutProps = {} } = Component as ComponentGetLayout;
  const seo = (pageProps?.seo || layoutProps.seo) as Record<string, unknown>;
  const page = <Component {...pageProps} />;

  return (
    <>
      <Head>
        <meta
          name="viewport"
          // Pinch-zoom is kept in the browser for accessibility (WCAG 1.4.4)
          // and only disabled when installed, to match native app behaviour. The
          // Android app keeps it: it ignores the phone's font size, so zoom is
          // the only way to enlarge text there.
          content={
            isStandaloneApp && !isAndroidNative()
              ? 'initial-scale=1.0, width=device-width, viewport-fit=cover, maximum-scale=1.0, user-scalable=no'
              : 'initial-scale=1.0, width=device-width, viewport-fit=cover'
          }
        />
        <meta name="theme-color" content={themeColor} />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content={isLightTheme ? 'default' : 'black'}
        />

        <meta name="application-name" content="daily.dev" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="daily.dev" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="slack-app-id" content="A07AM7XC529" />
        {!layoutProps.hideAppBanner && (
          <meta
            name="apple-itunes-app"
            content={`app-id=6740634400, app-argument=${canonical}`}
          />
        )}
        <meta
          name="facebook-domain-verification"
          content="78sk2yqe8k6z8uznxwj6q82gklhy42"
        />

        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href={fromCDN('/apple-touch-icon.png')}
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href={fromCDN('/favicon-32x32.png')}
        />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href={fromCDN('/favicon-16x16.png')}
        />
        <link rel="manifest" href="/manifest.json" />
        <link
          rel="sitemap"
          type="application/xml"
          title="Sitemap"
          href="/sitemap.xml"
        />
        <link rel="llms-txt" href="/llms.txt" />
        <link
          rel="alternate"
          type="text/plain"
          href="/llms.txt"
          title="LLM-friendly site directory"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: GLOBAL_SEO_JSON_LD }}
        />

        <script
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener('load', () => { window.windowLoaded = true; }, {
      once: true,
    });`,
          }}
        />

        <link rel="preconnect" href="https://api.daily.dev" />
        <link rel="preconnect" href="https://media.daily.dev" />
        <link rel="dns-prefetch" href="https://connect.facebook.net" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://static.hotjar.com" />
        <link rel="dns-prefetch" href="https://static.ads-twitter.com" />
        <link rel="dns-prefetch" href="https://www.redditstatic.com" />
        <link rel="dns-prefetch" href="https://analytics.tiktok.com" />
      </Head>
      <DefaultSeo
        {...Seo}
        {...defaultSeo}
        title={defaultSeoTitle}
        canonical={canonical}
        openGraph={{
          ...Seo.openGraph,
          url: canonical,
        }}
        titleTemplate={unreadText ? `(${unreadText}) %s` : '%s'}
        robotsProps={robotsProps}
      />
      {!!seo && <NextSeo robotsProps={robotsProps} {...seo} />}
      {getLayout ? getLayout(page, pageProps, layoutProps) : page}
    </>
  );
});

function InternalApp({ Component, pageProps, router }: AppProps): ReactElement {
  const { isOnboardingActionsReady, isOnboardingComplete } =
    useOnboardingActions();
  const installReferralRoutedRef = useRef(false);

  const { unreadCount } = useNotificationContext();
  const unreadText = getUnreadText(unreadCount);
  const { user, trackingId, shouldShowLogin, closeLogin, loginState } =
    useAuthContext();
  // Users arriving from the extension install link land on `/?ref=install`.
  const isComingFromInstall = router.query.ref === 'install';
  useIubendaConsentMirror();
  useWebVitals();
  useLogPageView();
  const modal = useActiveModal();
  const { closeModal } = useLazyModal();
  const { modal: feedbackModal, closeModal: closeFeedbackModal } =
    useFeedbackModal();
  useConsoleLogo();
  useIOSError();
  useNativeBridge();
  useInAppLinks();
  usePostPrefetch();

  useCheckCoresRole();
  useCheckLocation();
  useEnsureUserTimezone();
  useStreakViewQueue();
  // read once: the params are cleared as soon as the return is handled
  const [slackReturnSearch] = useState(getSlackShareReturnSearch);

  useEffect(() => {
    const redirect = getOnboardingRedirect({
      pathname: router.pathname,
      isRouterReady: router.isReady,
      hasRoutedInstallReferral: installReferralRoutedRef.current,
      isComingFromInstall,
      isOnboardingActionsReady,
      isOnboardingComplete,
    });

    if (!redirect) {
      return;
    }

    if (redirect.isInstallReferral) {
      installReferralRoutedRef.current = true;
    }

    router.replace(redirect.destination);
    // `router.pathname` is depended on explicitly because the `router` ref is
    // stable across in-app navigations.
  }, [
    isOnboardingActionsReady,
    router,
    router.pathname,
    router.isReady,
    isOnboardingComplete,
    isComingFromInstall,
  ]);

  useEffect(() => {
    const id = user?.id || trackingId;
    if (id && messageHandlerExists(WebKitMessageHandlers.UpdateUserId)) {
      postWebKitMessage(WebKitMessageHandlers.UpdateUserId, id);
    }
  }, [user?.id, trackingId]);

  // Members who log in on a fresh install never reach the onboarding prompt.
  const isOnboardedMember =
    !!user?.id && isOnboardingActionsReady && isOnboardingComplete;
  const isOnboardingPage = router.pathname.startsWith('/onboarding');
  useEffect(() => {
    if (isOnboardedMember && !isOnboardingPage) {
      requestIOSTracking();
    }
  }, [isOnboardedMember, isOnboardingPage]);

  useEffect(() => {
    if (
      user?.subscriptionFlags?.appAccountToken &&
      messageHandlerExists(WebKitMessageHandlers.IAPSetAppAccountToken)
    ) {
      postWebKitMessage(
        WebKitMessageHandlers.IAPSetAppAccountToken,
        user.subscriptionFlags.appAccountToken,
      );
    }
  }, [user?.subscriptionFlags?.appAccountToken]);

  useEffect(() => {
    if (!modal) {
      return undefined;
    }

    const onRouteChange = () => {
      if (!modal.persistOnRouteChange) {
        closeModal();
      }
    };

    router.events.on('routeChangeStart', onRouteChange);

    return () => {
      router.events.off('routeChangeStart', onRouteChange);
    };
  }, [modal, closeModal, router.events]);

  useEffect(() => {
    if (!feedbackModal) {
      return undefined;
    }

    const onRouteChange = () => {
      if (!feedbackModal.persistOnRouteChange) {
        closeFeedbackModal();
      }
    };

    router.events.on('routeChangeStart', onRouteChange);

    return () => {
      router.events.off('routeChangeStart', onRouteChange);
    };
  }, [feedbackModal, closeFeedbackModal, router.events]);

  const { themeColor } = useThemedAsset();
  const isLightTheme = useIsLightTheme();
  const isStandaloneApp = useIsStandaloneApp();

  const isImageGenerator = router.pathname.startsWith('/image-generator');
  const canonical = canonicalFromRouter(router);

  return (
    <>
      <FeedAlgorithmPreload />
      <LazyModalElement />
      {slackReturnSearch && <SlackShareReturn search={slackReturnSearch} />}
      <DndContextProvider>
        <PageLayout
          Component={Component}
          pageProps={pageProps}
          canonical={canonical}
          isLightTheme={isLightTheme}
          isStandaloneApp={isStandaloneApp}
          themeColor={themeColor}
          unreadText={unreadCount ? unreadText : undefined}
        />
      </DndContextProvider>
      {shouldShowLogin && (
        <AuthModal
          isOpen={shouldShowLogin}
          onRequestClose={closeLogin}
          contentLabel="Login Modal"
          trigger={loginState?.trigger}
        />
      )}
      {!isImageGenerator && (
        <>
          <ConsentStubs />
          <Iubenda />
        </>
      )}
      <div className="award-easter-egg-container" />
    </>
  );
}

export default function App(
  props: AppProps<{ dehydratedState: DehydratedState }>,
): ReactElement {
  const [queryClient] = useState(
    () => new QueryClient(defaultQueryClientConfig),
  );
  const version = useWebappVersion();
  const deviceId = useDeviceId();
  useError();
  useScrollRestoration();
  useShellRouteStack();
  useScrollbarWidth();

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') {
      return;
    }

    import('@dailydotdev/shared/src/lib/imageShare/devCaptureShareImage').then(
      ({ installCaptureShareImage }) => installCaptureShareImage(),
    );
  }, []);

  const { Component, pageProps, router } = props;
  const { dehydratedState } = pageProps;
  const getPage = useCallback(
    () => redactSensitivePath(router?.pathname, window.location.pathname),
    [router],
  );

  if (isBareEmbedRoute(router?.pathname)) {
    return (
      <QueryClientProvider client={queryClient}>
        <HydrationBoundary state={dehydratedState}>
          <Component {...pageProps} />
        </HydrationBoundary>
      </QueryClientProvider>
    );
  }

  return (
    <ProgressiveEnhancementContextProvider>
      <QueryClientProvider client={queryClient}>
        <HydrationBoundary state={dehydratedState}>
          <BootDataProvider
            app={BootApp.Webapp}
            getRedirectUri={getRedirectUri}
            getPage={getPage}
            version={version}
            deviceId={deviceId}
          >
            <ShellStateProvider>
              <PixelsProvider>
                <PushNotificationContextProvider>
                  <SubscriptionContextProvider>
                    <PostReferrerContextProvider>
                      <ShortcutsProvider>
                        <InternalApp {...props} />
                      </ShortcutsProvider>
                    </PostReferrerContextProvider>
                  </SubscriptionContextProvider>
                </PushNotificationContextProvider>
              </PixelsProvider>
            </ShellStateProvider>
          </BootDataProvider>
          <ReactQueryDevtools />
        </HydrationBoundary>
      </QueryClientProvider>
    </ProgressiveEnhancementContextProvider>
  );
}
