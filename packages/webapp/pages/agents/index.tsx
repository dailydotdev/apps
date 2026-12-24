import type { ReactElement } from 'react';
import React from 'react';
import { AgentstoreHome } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHome';
import { agentstoreCategories } from '@dailydotdev/shared/src/features/agentstore/lib';
import {
  AgentstorePage,
  agentstoreLayoutProps,
  getAgentstoreLayout,
  createAgentstoreServerSideProps,
  getAgentstoreSeo,
} from '../../components/agentstore/agentstorePage';

const skillList = new Intl.ListFormat('en');

const AgentstoreHomePage = (): ReactElement => (
  <AgentstorePage title="Agentstore">
    <AgentstoreHome />
  </AgentstorePage>
);

AgentstoreHomePage.getLayout = getAgentstoreLayout;
AgentstoreHomePage.layoutProps = agentstoreLayoutProps;

export default AgentstoreHomePage;
export const getServerSideProps = createAgentstoreServerSideProps(() =>
  getAgentstoreSeo({
    title: 'Agentstore',
    description: `Make your AI great at ${skillList.format(
      agentstoreCategories.map(({ skill }) => skill),
    )}.`,
    image: ['agentstore', 'home'],
  }),
);
