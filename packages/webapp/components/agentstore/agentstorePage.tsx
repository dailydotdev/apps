import type { GetServerSideProps, GetServerSidePropsContext } from 'next';
import Head from 'next/head';
import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import type { NextSeoProps } from 'next-seo';
import { AgentstoreGate } from '@dailydotdev/shared/src/features/agentstore/AgentstoreGate';
import { checkAgentstoreOpen } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { ApiError } from '@dailydotdev/shared/src/graphql/common';
import type { GraphQLError } from '@dailydotdev/shared/src/lib/errors';
import { agentsHighlightsPath } from '@dailydotdev/shared/src/lib/links';
import { getLayout as getFooterNavBarLayout } from '../layouts/FooterNavBarLayout';
import { getLayout as getMainLayout } from '../layouts/MainLayout';
import { getTemplatedTitle } from '../layouts/utils';
import type { ShareImageType } from '../../next-seo';
import { getShareImageUrl, noindexSeoProps } from '../../next-seo';

const sessionCookies = ['da3', '__Secure-dast', 'dast'];

export const hasSession = ({
  cookies,
}: GetServerSidePropsContext['req']): boolean =>
  sessionCookies.some((name) => !!cookies[name]);

/** The title, text and picture someone sees when a store page is shared. */
export const getAgentstoreSeo = ({
  title,
  description,
  image: [type, id],
}: {
  title: string;
  description: string;
  image: [ShareImageType, string];
}): NextSeoProps => ({
  title: getTemplatedTitle(title),
  description,
  openGraph: {
    title,
    description,
    images: [
      { url: getShareImageUrl(type, id), width: 1200, height: 630, alt: title },
    ],
  },
});

/**
 * Agentstore isn't open yet. The API answers signed-out visitors and crawlers
 * once it is, and until then they never get past the server. AgentstoreGate
 * sends away everyone else without the flag.
 */
export const createAgentstoreServerSideProps =
  (
    getSeo: (
      context: GetServerSidePropsContext,
    ) => NextSeoProps | Promise<NextSeoProps>,
  ): GetServerSideProps =>
  async (context) => {
    const { req, query } = context;
    const props = { isCreatorLink: !!query.by };
    if (hasSession(req)) {
      return { props };
    }

    try {
      const [seo] = await Promise.all([getSeo(context), checkAgentstoreOpen()]);
      return { props: { ...props, seo } };
    } catch (err) {
      const { response } = err as GraphQLError;
      if (response?.errors?.[0]?.extensions?.code === ApiError.NotFound) {
        return { notFound: true };
      }

      return {
        redirect: { destination: agentsHighlightsPath, permanent: false },
      };
    }
  };

export const getAgentstoreLayout: typeof getMainLayout = (...props) =>
  getFooterNavBarLayout(getMainLayout(...props));

/** Nothing about the store is in the page until the gate is open. */
export const agentstoreLayoutProps = { seo: { ...noindexSeoProps } };

export const AgentstoreTitle = ({ title }: { title: string }): ReactElement => (
  <Head>
    <title>{getTemplatedTitle(title)}</title>
  </Head>
);

export const AgentstorePage = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}): ReactElement => (
  <AgentstoreGate>
    <AgentstoreTitle title={title} />
    {children}
  </AgentstoreGate>
);
