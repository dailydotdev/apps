import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import dynamic from 'next/dynamic';
import type { Post } from '@dailydotdev/shared/src/graphql/posts';
import {
  MobileAppFooterProvider,
  useMobileAppFooterContext,
} from '@dailydotdev/shared/src/features/getApp/contexts/MobileAppFooterContext';
import { mobileAppFooterHeight } from '@dailydotdev/shared/src/features/getApp/mobileAppFooter';
import { ShellCluster } from '@dailydotdev/shared/src/components/shell/ShellCluster';
import { hidesCluster } from '@dailydotdev/shared/src/components/shell/shellNav';
import { useShellField } from '@dailydotdev/shared/src/components/shell/shellFieldStore';
import { useRouter } from 'next/router';

const FooterWrapper = dynamic(
  () =>
    import(/* webpackChunkName: "footerWrapper" */ '../footer/FooterWrapper'),
);

interface FooterNavBarLayoutProps {
  children?: ReactNode;
  post?: Post;
}

function FooterSpacer({
  post,
}: Pick<FooterNavBarLayoutProps, 'post'>): ReactElement {
  const { title: appFooterTitle } = useMobileAppFooterContext();
  const router = useRouter();
  const shellField = useShellField();

  if (appFooterTitle) {
    return <div className={mobileAppFooterHeight} />;
  }

  // No bar here, but the page still ends above the home indicator, and
  // above a search field resting at the floor (52 + 8).
  if (hidesCluster(router?.pathname, router?.asPath)) {
    return (
      <div
        className={
          shellField.mounted
            ? 'h-[calc(var(--shell-floor,0px)+3.75rem)] tablet:hidden'
            : 'h-[env(safe-area-inset-bottom,0px)] tablet:hidden'
        }
      />
    );
  }

  // The bar's own height comes from the cluster (--shell-bottom); a post
  // page holds the rest stack of capsule and bar (52 + 8 + 56 + two lifts)
  // from the server paint, before the capsule registers.
  return (
    <div
      className={
        post
          ? 'h-[calc(var(--shell-floor,0px)+8.25rem)] tablet:hidden'
          : 'tablet:hidden'
      }
      style={post ? undefined : { height: 'var(--shell-bottom, 5rem)' }}
    />
  );
}

function ClusterSlot(): ReactElement | null {
  const { title: appFooterTitle } = useMobileAppFooterContext();

  if (appFooterTitle) {
    return null;
  }

  return <ShellCluster />;
}

export default function FooterNavBarLayout({
  children,
  post,
}: FooterNavBarLayoutProps): ReactElement {
  return (
    <MobileAppFooterProvider>
      {children}
      <FooterSpacer post={post} />
      <FooterWrapper post={post} />
      <ClusterSlot />
    </MobileAppFooterProvider>
  );
}

export const getLayout = (page: ReactNode): ReactNode => (
  <FooterNavBarLayout>{page}</FooterNavBarLayout>
);
