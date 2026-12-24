import type { GetServerSideProps } from 'next';
import type { ReactElement } from 'react';
import React from 'react';
import { MyAgents } from '@dailydotdev/shared/src/features/agentstore/components/MyAgents';
import { agentstoreUrl } from '@dailydotdev/shared/src/features/agentstore/lib';
import {
  AgentstorePage,
  agentstoreLayoutProps,
  getAgentstoreLayout,
  hasSession,
} from '../../components/agentstore/agentstorePage';

const MyAgentsPage = (): ReactElement => (
  <AgentstorePage title="Your Agents">
    <MyAgents />
  </AgentstorePage>
);

MyAgentsPage.getLayout = getAgentstoreLayout;
MyAgentsPage.layoutProps = agentstoreLayoutProps;

export default MyAgentsPage;

/** Only someone who signed in has Agents. */
export const getServerSideProps: GetServerSideProps = async ({ req }) =>
  hasSession(req)
    ? { props: {} }
    : { redirect: { destination: agentstoreUrl, permanent: false } };
