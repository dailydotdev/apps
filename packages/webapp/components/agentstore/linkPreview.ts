import type { NextSeoProps } from 'next-seo';
import { webappUrl } from '@dailydotdev/shared/src/lib/constants';
import { noindexSeoProps } from '../../next-seo';

const description =
  'Get the most out of your AI with your own team of Agents, for free';

/** What chats show for a link to the store. */
export const getAgentstoreLinkPreview = (title: string): NextSeoProps => ({
  title,
  description,
  openGraph: {
    title,
    description,
    images: [
      {
        url: `${webappUrl}app/assets/agentstore/link-preview.jpg`,
        width: 1200,
        height: 630,
      },
    ],
  },
  ...noindexSeoProps,
});
