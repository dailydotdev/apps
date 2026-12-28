import type { ReactElement } from 'react';
import React from 'react';
import { AgentstoreGate } from '@dailydotdev/shared/src/features/agentstore/AgentstoreGate';
import { AgentstoreHead } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHead';
import { AgentstoreHome } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHome';
import { noindexSeoProps } from '../../next-seo';

const AgentstoreHomePage = (): ReactElement => (
  <>
    <AgentstoreHead isGated />
    <AgentstoreGate>
      <AgentstoreHome />
    </AgentstoreGate>
  </>
);

/** Nothing about the store is in the page until it opens. */
AgentstoreHomePage.layoutProps = {
  seo: { ...noindexSeoProps },
  hideAppBanner: true,
};

export default AgentstoreHomePage;
