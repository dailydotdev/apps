import type { GetServerSideProps } from 'next';
import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import { NextSeo } from 'next-seo';
import { AgentstoreGate } from '@dailydotdev/shared/src/features/agentstore/AgentstoreGate';
import { agentsHighlightsPath } from '@dailydotdev/shared/src/lib/links';
import { getLayout as getFooterNavBarLayout } from '../layouts/FooterNavBarLayout';
import { getLayout as getMainLayout } from '../layouts/MainLayout';
import { getPageSeoTitles } from '../layouts/utils';
import { noindexSeoProps } from '../../next-seo';

// Agentstore isn't open yet. Signed-out visitors and crawlers never get past
// the server, and AgentstoreGate sends away everyone without the flag.
const sessionCookies = ['da3', '__Secure-dast', 'dast'];

export const getAgentstoreServerSideProps: GetServerSideProps = async ({
  req,
  query,
}) => {
  if (!sessionCookies.some((name) => !!req.cookies[name])) {
    return {
      redirect: { destination: agentsHighlightsPath, permanent: false },
    };
  }

  return { props: { isCreatorLink: !!query.by } };
};

export const getAgentstoreLayout: typeof getMainLayout = (...props) =>
  getFooterNavBarLayout(getMainLayout(...props));

/** Nothing about the store is in the page until the gate is open. */
export const agentstoreLayoutProps = { seo: { ...noindexSeoProps } };

export const AgentstorePage = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}): ReactElement => (
  <AgentstoreGate>
    <NextSeo {...getPageSeoTitles(title)} {...noindexSeoProps} />
    {children}
  </AgentstoreGate>
);
