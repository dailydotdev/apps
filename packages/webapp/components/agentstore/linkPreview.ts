import type { NextSeoProps } from 'next-seo';
import type { AgentstoreAgentDetails } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { getAppOrigin } from '../../lib/seo';
import { noindexSeoProps } from '../../next-seo';

const storeDescription =
  'Get the most out of your AI with your own team of Agents, for free';

/** What chats show for a link to the store. */
export const getAgentstoreLinkPreview = (
  title: string,
  description = storeDescription,
): NextSeoProps => ({
  title,
  description,
  openGraph: {
    title,
    description,
    images: [
      {
        url: `${getAppOrigin()}/app/assets/agentstore/link-preview.jpg`,
        width: 1200,
        height: 630,
      },
    ],
  },
  ...noindexSeoProps,
});

/** What chats show for a link to one Agent: its own face. */
export const getAgentLinkPreview = ({
  name,
  image,
  promise,
}: AgentstoreAgentDetails): NextSeoProps => {
  const preview = getAgentstoreLinkPreview(`${name} on Agentstore`, promise);

  return {
    ...preview,
    openGraph: { ...preview.openGraph, images: [{ url: image, alt: name }] },
    // A square picture gets cropped in the large card
    twitter: { cardType: 'summary' },
  };
};
