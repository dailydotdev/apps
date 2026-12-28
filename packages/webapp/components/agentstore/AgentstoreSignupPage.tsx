import type { ComponentType, ReactElement } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import { AgentstoreHead } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHead';
import { noindexSeoProps } from '../../next-seo';

/** The app's request has to reach the page exactly as it is in the address. */
export const createAgentstoreSignupPage = (
  Content: ComponentType<{ search: string }>,
) => {
  const AgentstoreSignupPage = (): ReactElement => {
    const { isReady } = useRouter();

    return (
      <>
        <AgentstoreHead />
        {isReady && <Content search={window.location.search} />}
      </>
    );
  };

  AgentstoreSignupPage.layoutProps = {
    seo: { ...noindexSeoProps },
    hideAppBanner: true,
  };

  return AgentstoreSignupPage;
};
