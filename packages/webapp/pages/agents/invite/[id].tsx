import type { GetServerSideProps } from 'next';
import type { ReactElement } from 'react';
import React from 'react';
import type { NextSeoProps } from 'next-seo';
import type { GraphQLError } from '@dailydotdev/shared/src/lib/errors';
import { AgentstoreHead } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHead';
import { InvitePage } from '@dailydotdev/shared/src/features/agentstore/components/InvitePage';
import type { AgentstoreInviteSender } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { getAgentstoreInviteSender } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { ApiError } from '@dailydotdev/shared/src/graphql/common';
import { noindexSeoProps } from '../../../next-seo';

interface InviteRouteProps {
  id: string;
  sender: AgentstoreInviteSender;
}

const InviteRoute = (props: InviteRouteProps): ReactElement => (
  <>
    <AgentstoreHead />
    <InvitePage {...props} />
  </>
);

InviteRoute.layoutProps = { hideAppBanner: true };

export default InviteRoute;

export const getServerSideProps: GetServerSideProps<
  InviteRouteProps & { seo: NextSeoProps }
> = async ({ params }) => {
  const id = String(params?.id);

  try {
    const sender = await getAgentstoreInviteSender(id);
    const title = `${sender.name.trim().split(/\s+/)[0]} invited you to Agentstore`;
    const description =
      'Get the most out of your AI with your own team of Agents, for free';

    return {
      props: {
        id,
        sender,
        seo: {
          title,
          description,
          openGraph: { title, description },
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
