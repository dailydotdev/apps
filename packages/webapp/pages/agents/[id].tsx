import type { GetServerSideProps } from 'next';
import type { ReactElement } from 'react';
import React from 'react';
import type { NextSeoProps } from 'next-seo';
import type { GraphQLError } from '@dailydotdev/shared/src/lib/errors';
import { AgentPage } from '@dailydotdev/shared/src/features/agentstore/components/AgentPage';
import { AgentstoreHead } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHead';
import { StartPage } from '@dailydotdev/shared/src/features/agentstore/components/StartPage';
import type { AgentstoreAgentDetails } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { getAgentstoreAgent } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { ApiError } from '@dailydotdev/shared/src/graphql/common';
import { getAgentstoreLinkPreview } from '../../components/agentstore/linkPreview';
import { noindexSeoProps } from '../../next-seo';

interface AgentRouteProps {
  /** Nothing when it isn't live, also when we paused it. */
  agent: AgentstoreAgentDetails | null;
}

const AgentRoute = ({ agent }: AgentRouteProps): ReactElement => (
  <>
    <AgentstoreHead hasTeam={!agent} />
    {agent ? (
      <AgentPage key={agent.id} agent={agent} />
    ) : (
      <StartPage title="This Agent isn't available, but you can meet the others" />
    )}
  </>
);

AgentRoute.layoutProps = { hideAppBanner: true };

export default AgentRoute;

export const getServerSideProps: GetServerSideProps<
  AgentRouteProps & { seo: NextSeoProps }
> = async ({ params, res }) => {
  try {
    const agent = await getAgentstoreAgent(String(params?.id));

    return {
      props: {
        agent,
        seo: getAgentstoreLinkPreview(
          `${agent.name} on Agentstore`,
          agent.promise,
        ),
      },
    };
  } catch (err) {
    const { response } = err as GraphQLError;
    if (response?.errors?.[0]?.extensions?.code === ApiError.NotFound) {
      res.statusCode = 404;
      return {
        props: {
          agent: null,
          seo: { title: 'Agentstore', ...noindexSeoProps },
        },
      };
    }
    throw err;
  }
};
