import type { ReactElement } from 'react';
import React from 'react';
import { AgentstoreHead } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHead';
import { AgentstoreHome } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHome';
import { getAgentstoreLinkPreview } from '../../components/agentstore/linkPreview';

const AgentstoreHomePage = (): ReactElement => (
  <>
    <AgentstoreHead />
    <AgentstoreHome />
  </>
);

AgentstoreHomePage.layoutProps = {
  seo: getAgentstoreLinkPreview('Agentstore'),
  hideAppBanner: true,
};

export default AgentstoreHomePage;
