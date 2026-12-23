import type { ReactElement } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { AgentPage } from '@dailydotdev/shared/src/features/agentstore/components/AgentPage';
import { CreatorLinkPage } from '@dailydotdev/shared/src/features/agentstore/components/CreatorLinkPage';
import { agentstoreAgentQueryOptions } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { getFirstQueryParam } from '@dailydotdev/shared/src/lib/func';
import Custom404 from '../404';
import {
  AgentstorePage,
  agentstoreLayoutProps,
  getAgentstoreLayout,
  getAgentstoreServerSideProps,
} from '../../components/agentstore/agentstorePage';

interface AgentProps {
  /** Creators share the Agent's address with their name on it. */
  isCreatorLink: boolean;
}

const Agent = ({ isCreatorLink }: AgentProps): ReactElement | null => {
  const { user } = useAuthContext();
  const { query } = useRouter();
  const { data: agent, isError } = useQuery({
    ...agentstoreAgentQueryOptions(user, getFirstQueryParam(query.id) ?? ''),
    retry: false,
  });

  if (isError && !agent) {
    return <Custom404 />;
  }

  if (!agent) {
    return null;
  }

  return isCreatorLink ? (
    <CreatorLinkPage agent={agent} />
  ) : (
    <AgentPage agent={agent} />
  );
};

const AgentRoute = (props: AgentProps): ReactElement => (
  <AgentstorePage title="Agentstore">
    <Agent {...props} />
  </AgentstorePage>
);

const getAgentLayout: typeof getAgentstoreLayout = (
  page,
  pageProps,
  layoutProps,
) =>
  pageProps?.isCreatorLink
    ? page
    : getAgentstoreLayout(page, pageProps, layoutProps);

AgentRoute.getLayout = getAgentLayout;
AgentRoute.layoutProps = agentstoreLayoutProps;

export default AgentRoute;
export const getServerSideProps = getAgentstoreServerSideProps;
