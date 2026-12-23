import type { GetServerSideProps } from 'next';
import type { ReactElement } from 'react';
import React from 'react';
import type { NextSeoProps } from 'next-seo';
import type { GraphQLError } from '@dailydotdev/shared/src/lib/errors';
import { InvitePage } from '@dailydotdev/shared/src/features/agentstore/components/InvitePage';
import type { AgentstoreInvite } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { getAgentstoreInvite } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { ApiError } from '@dailydotdev/shared/src/graphql/common';
import { noindexSeoProps } from '../../../next-seo';

interface InviteRouteProps {
  invite: AgentstoreInvite;
  isSignedInToSend: boolean;
}

const InviteRoute = (props: InviteRouteProps): ReactElement => (
  <InvitePage {...props} />
);

export default InviteRoute;

export const getServerSideProps: GetServerSideProps<
  InviteRouteProps & { seo: NextSeoProps }
> = async ({ params, query }) => {
  try {
    const invite = await getAgentstoreInvite(String(params?.id));
    const { agent, sender } = invite;
    const title = `${sender.name.trim().split(/\s+/)[0]} picked ${agent.name} for you`;

    return {
      props: {
        invite,
        isSignedInToSend: query.send === '1',
        seo: {
          title,
          description: agent.promise,
          openGraph: {
            title,
            description: agent.promise,
            images: [{ url: agent.image }],
          },
          ...noindexSeoProps,
        },
      },
    };
  } catch (err) {
    const { response } = err as GraphQLError;
    if (response?.errors?.[0]?.extensions?.code === ApiError.NotFound) {
      return { notFound: true };
    }
    throw err;
  }
};
