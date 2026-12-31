import type { NextSeoProps } from 'next-seo';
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
