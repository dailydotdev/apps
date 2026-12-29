import type { ComponentType, ReactElement } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import { noindexSeoProps } from '../../next-seo';

/** The app's request has to reach the page exactly as it is in the address. */
export const createAgentstoreSignupPage = (
  Content: ComponentType<{ search: string }>,
) => {
  const AgentstoreSignupPage = (): ReactElement | null => {
    const { isReady } = useRouter();

    return isReady ? <Content search={window.location.search} /> : null;
  };

  AgentstoreSignupPage.layoutProps = {
    seo: { ...noindexSeoProps },
    hideAppBanner: true,
  };

  return AgentstoreSignupPage;
};
