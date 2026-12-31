import type { ReactElement } from 'react';
import React from 'react';
import { AgentstoreHead } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHead';
import { SubmissionsPage } from '@dailydotdev/shared/src/features/agentstore/components/SubmissionsPage';
import { noindexSeoProps } from '../../../next-seo';

const SubmissionsRoute = (): ReactElement => (
  <>
    <AgentstoreHead hasTeam={false} />
    <SubmissionsPage />
  </>
);

SubmissionsRoute.layoutProps = {
  seo: { title: 'Agents you made', ...noindexSeoProps },
  hideAppBanner: true,
};

export default SubmissionsRoute;
