import type { ReactElement } from 'react';
import React from 'react';
import { MyAgents } from '@dailydotdev/shared/src/features/agentstore/components/MyAgents';
import {
  AgentstorePage,
  agentstoreLayoutProps,
  getAgentstoreLayout,
  getAgentstoreServerSideProps,
} from '../../components/agentstore/agentstorePage';

const MyAgentsPage = (): ReactElement => (
  <AgentstorePage title="Your Agents">
    <MyAgents />
  </AgentstorePage>
);

MyAgentsPage.getLayout = getAgentstoreLayout;
MyAgentsPage.layoutProps = agentstoreLayoutProps;

export default MyAgentsPage;
export const getServerSideProps = getAgentstoreServerSideProps;
