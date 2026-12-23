import type { GetServerSideProps } from 'next';
import type { ReactElement } from 'react';
import React from 'react';
import { InviteEmailPage } from '@dailydotdev/shared/src/features/agentstore/components/InviteEmailPage';
import { noindexSeoProps } from '../../../next-seo';

const InviteEmailRoute = (): ReactElement => <InviteEmailPage />;

InviteEmailRoute.layoutProps = {
  seo: { title: 'Send it from your email', ...noindexSeoProps },
};

export default InviteEmailRoute;

// On a prerendered page Next puts the # back in the address after hydration,
// and the message with it.
export const getServerSideProps: GetServerSideProps = async () => ({
  props: {},
});
