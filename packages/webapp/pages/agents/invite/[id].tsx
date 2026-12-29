import type { GetServerSideProps } from 'next';
import type { ReactElement } from 'react';
import React from 'react';
import type { NextSeoProps } from 'next-seo';
import type { GraphQLError } from '@dailydotdev/shared/src/lib/errors';
import { AgentstoreHead } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHead';
import { AgentstoreStage } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreStage';
import { InvitePage } from '@dailydotdev/shared/src/features/agentstore/components/InvitePage';
import type { AgentstoreInviteSender } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { getAgentstoreInviteSender } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { ApiError } from '@dailydotdev/shared/src/graphql/common';
import { webappUrl } from '@dailydotdev/shared/src/lib/constants';
import { noindexSeoProps } from '../../../next-seo';

interface InviteRouteProps {
  id: string;
  /** Nobody when the link has a code that doesn't exist. */
  sender: AgentstoreInviteSender | null;
}

const openGraphImages = [
  {
    url: `${webappUrl}app/assets/agentstore/link-preview.jpg`,
    width: 1200,
    height: 630,
  },
];

const InviteRoute = ({ id, sender }: InviteRouteProps): ReactElement => (
  <>
    <AgentstoreHead />
    {sender ? (
      <InvitePage id={id} sender={sender} />
    ) : (
      <AgentstoreStage title="This invite link doesn't work. Ask your friend for a new one." />
    )}
  </>
);

InviteRoute.layoutProps = { hideAppBanner: true };

export default InviteRoute;

export const getServerSideProps: GetServerSideProps<
  InviteRouteProps & { seo: NextSeoProps }
> = async ({ params, res }) => {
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
          openGraph: { title, description, images: openGraphImages },
          ...noindexSeoProps,
        },
      },
    };
  } catch (err) {
    const { response } = err as GraphQLError;
    if (response?.errors?.[0]?.extensions?.code === ApiError.NotFound) {
      res.statusCode = 404;
      return {
        props: {
          id,
          sender: null,
          seo: { title: 'Agentstore', ...noindexSeoProps },
        },
      };
    }
    throw err;
  }
};
