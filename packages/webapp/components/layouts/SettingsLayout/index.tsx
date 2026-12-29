import type { PropsWithChildren, ReactElement, ReactNode } from 'react';
import React, { useContext, useEffect } from 'react';
import classNames from 'classnames';
import AuthContext from '@dailydotdev/shared/src/contexts/AuthContext';
import {
  generateQueryKey,
  RequestKey,
} from '@dailydotdev/shared/src/lib/query';
import { useViewSize, ViewSize } from '@dailydotdev/shared/src/hooks';
import { useLaptopLayout } from '@dailydotdev/shared/src/hooks/layout/useLaptopLayout';
import { useQueryState } from '@dailydotdev/shared/src/hooks/utils/useQueryState';
import { useRouter } from 'next/router';
import { AuthTriggers } from '@dailydotdev/shared/src/lib/auth';
import AuthOptions from '@dailydotdev/shared/src/components/auth/AuthOptions';
import useAuthForms from '@dailydotdev/shared/src/hooks/useAuthForms';
import dynamic from 'next/dynamic';
import {
  Typography,
  TypographyColor,
  TypographyTag,
  TypographyType,
} from '@dailydotdev/shared/src/components/typography/Typography';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '@dailydotdev/shared/src/components/buttons/Button';
import { ArrowIcon } from '@dailydotdev/shared/src/components/icons';
import Link from '@dailydotdev/shared/src/components/utilities/Link';
import { webappUrl } from '@dailydotdev/shared/src/lib/constants';
import {
  goBackPast,
  isSettingsPath,
} from '@dailydotdev/shared/src/components/shell/shellNav';
import { BuyCreditsButton } from '@dailydotdev/shared/src/components/credit/BuyCreditsButton';
import { useCanPurchaseCores } from '@dailydotdev/shared/src/hooks/useCoresFeature';
import {
  getBuyCoresUrl,
  getSameOriginPath,
} from '@dailydotdev/shared/src/lib/links';
import { Origin } from '@dailydotdev/shared/src/lib/log';
import { getFirstQueryParam } from '@dailydotdev/shared/src/lib/func';
import { getLayout as getFooterNavBarLayout } from '../FooterNavBarLayout';
import { getLayout as getMainLayout } from '../MainLayout';

const ProfileSettingsMenuMobile = dynamic(
  () =>
    import(
      /* webpackChunkName: "profileSettingsMenuMobile" */ '@dailydotdev/shared/src/components/profile/ProfileSettingsMenu'
    ).then((mod) => mod.ProfileSettingsMenuMobile),
  { ssr: false },
);

const ProfileSettingsMenuDesktop = dynamic(
  () =>
    import(
      /* webpackChunkName: "profileSettingsMenuDesktop" */ '@dailydotdev/shared/src/components/profile/ProfileSettingsMenu'
    ).then((mod) => mod.ProfileSettingsMenuDesktop),
  {
    ssr: false,
    loading: () => (
      <div className="h-[669px] w-64 rounded-16 border border-border-subtlest-tertiary" />
    ),
  },
);

export const navigationKey = generateQueryKey(
  RequestKey.AccountNavigation,
  null,
);

// Portal target id for the v2 settings PageHeader strip. AccountPageContainer
// renders its `<PageHeader>` into this slot so the strip spans the full
// floating-card width instead of being trapped inside the `max-w-5xl`
// content wrapper below.
export const SETTINGS_PAGE_HEADER_PORTAL_ID = 'settings-page-header-portal';

export default function SettingsLayout({
  children,
}: PropsWithChildren): ReactElement {
  const router = useRouter();
  const { user: profile, isAuthReady } = useContext(AuthContext);
  const isMobile = useViewSize(ViewSize.MobileL);
  const isLaptop = useViewSize(ViewSize.Laptop);
  const isLaptopLayout = useLaptopLayout();
  // Laptop: the sidebar's `SettingsPanelSection` already provides the
  // settings navigation, so hide the inline ProfileSettingsMenuDesktop here
  // to avoid showing the same nav twice.
  const canPurchaseCores = useCanPurchaseCores();
  const [isOpen, setIsOpen] = useQueryState({
    key: navigationKey,
    defaultValue: false,
  });
  const redirectTo = getSameOriginPath(
    getFirstQueryParam(router.query.redirectTo),
    '',
  );

  useEffect(() => {
    const onClose = () => setIsOpen(false);

    router.events.on('routeChangeComplete', onClose);

    return () => {
      router.events.off('routeChangeComplete', onClose);
    };
  }, [router.events, setIsOpen]);

  const { formRef } = useAuthForms();

  if (!isAuthReady) {
    return null;
  }

  if (!profile) {
    return (
      <div className="flex w-full items-center justify-center pt-10">
        <AuthOptions
          simplified
          isLoginFlow
          formRef={formRef}
          trigger={AuthTriggers.AccountPage}
        />
      </div>
    );
  }

  return (
    <>
      {!isMobile && !isLaptop && (
        <div className="hidden h-14 items-center gap-2 border-b border-border-subtlest-tertiary px-4 tablet:flex laptop:hidden">
          <Link href={webappUrl} passHref>
            <Button
              tag="a"
              variant={ButtonVariant.Tertiary}
              size={ButtonSize.XSmall}
              icon={<ArrowIcon className="-rotate-90" />}
              aria-label="Home"
            />
          </Link>

          <Typography bold tag={TypographyTag.H2} type={TypographyType.Body}>
            Settings
          </Typography>

          <BuyCreditsButton
            className="ml-auto"
            hideBuyButton={!canPurchaseCores}
            origin={Origin.Settings}
            onPlusClick={() => {
              router.push(
                getBuyCoresUrl({
                  origin: Origin.Settings,
                  next: router.asPath,
                }),
              );
            }}
          />
        </div>
      )}
      {redirectTo && router.query.redirectCopy && (
        <button
          type="button"
          onClick={() => router.push(redirectTo)}
          className="flex w-full items-center justify-center gap-2 border-b border-border-subtlest-tertiary bg-surface-float px-6 py-3 text-left transition-colors hover:bg-surface-hover"
        >
          <ArrowIcon className="-rotate-90 text-text-tertiary" />
          <Typography
            type={TypographyType.Callout}
            color={TypographyColor.Secondary}
          >
            {router.query.redirectCopy}
          </Typography>
        </button>
      )}
      {/* v2 PageHeader strip slot. The header spans the full floating-card
          width (the v2 layout guideline) — only the content column below is
          capped at 768px. AccountPageContainer portals into this on laptop v2. */}
      {isLaptopLayout && (
        <div id={SETTINGS_PAGE_HEADER_PORTAL_ID} className="contents" />
      )}
      <div
        className={classNames(
          'mx-auto flex w-full gap-4 tablet:p-6',
          // Laptop caps the settings content to a 768px reading column (matches
          // the redesign post composer); tablet keeps the wider two-column layout.
          isLaptopLayout ? 'max-w-3xl' : 'max-w-5xl',
        )}
      >
        <h1 className="sr-only">Settings</h1>
        {isMobile ? (
          <ProfileSettingsMenuMobile
            shouldKeepOpen
            isOpen={isOpen}
            // Back from the menu leaves settings as a whole: past every
            // settings page in history, to the page the member came from.
            onClose={() =>
              goBackPast(isSettingsPath, () => router.push(`${webappUrl}you`))
            }
          />
        ) : (
          // The laptop sidebar panel already shows the settings nav — only
          // render the desktop menu for tablet.
          !isLaptopLayout && <ProfileSettingsMenuDesktop />
        )}
        {children}
      </div>
    </>
  );
}

export const getSettingsLayout = (page: ReactNode): ReactNode =>
  getFooterNavBarLayout(
    // Keep `showSidebar: true` so the rail appears alongside the settings
    // menu (matches designer mock).
    getMainLayout(<SettingsLayout>{page}</SettingsLayout>, null, {
      showSidebar: true,
    }),
  );
