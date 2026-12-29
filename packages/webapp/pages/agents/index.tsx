import type { ReactElement } from 'react';
import React from 'react';
import { AgentstoreGate } from '@dailydotdev/shared/src/features/agentstore/AgentstoreGate';
import { AgentstoreHome } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHome';
import { noindexSeoProps } from '../../next-seo';

const AgentstoreHomePage = (): ReactElement => (
  <AgentstoreGate>
    <AgentstoreHome />
  </AgentstoreGate>
);

/** Nothing about the store is in the page until it opens. */
AgentstoreHomePage.layoutProps = {
  seo: { ...noindexSeoProps },
  hideAppBanner: true,
};

export default AgentstoreHomePage;
