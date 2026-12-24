import type { ReactElement } from 'react';
import React from 'react';
import { AgentstoreSearch } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreSearch';
import {
  AgentstorePage,
  agentstoreLayoutProps,
  getAgentstoreLayout,
  createAgentstoreServerSideProps,
} from '../../components/agentstore/agentstorePage';
import { noindexSeoProps } from '../../next-seo';

const AgentstoreSearchPage = (): ReactElement => (
  <AgentstorePage title="Search Agents">
    <AgentstoreSearch />
  </AgentstorePage>
);

AgentstoreSearchPage.getLayout = getAgentstoreLayout;
AgentstoreSearchPage.layoutProps = agentstoreLayoutProps;

export default AgentstoreSearchPage;
export const getServerSideProps = createAgentstoreServerSideProps(
  () => noindexSeoProps,
);
