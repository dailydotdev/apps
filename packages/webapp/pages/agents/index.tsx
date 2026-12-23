import type { ReactElement } from 'react';
import React from 'react';
import { AgentstoreHome } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHome';
import {
  AgentstorePage,
  agentstoreLayoutProps,
  getAgentstoreLayout,
  getAgentstoreServerSideProps,
} from '../../components/agentstore/agentstorePage';

const AgentstoreHomePage = (): ReactElement => (
  <AgentstorePage title="Agentstore">
    <AgentstoreHome />
  </AgentstorePage>
);

AgentstoreHomePage.getLayout = getAgentstoreLayout;
AgentstoreHomePage.layoutProps = agentstoreLayoutProps;

export default AgentstoreHomePage;
export const getServerSideProps = getAgentstoreServerSideProps;
