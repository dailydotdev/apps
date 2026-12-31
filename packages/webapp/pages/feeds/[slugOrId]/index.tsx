import type { ReactElement } from 'react';
import React, { useEffect, useMemo } from 'react';
import type { NextSeoProps } from 'next-seo/lib/types';
import { useFeeds } from '@dailydotdev/shared/src/hooks';
import { useRouter } from 'next/router';
import { webappUrl } from '@dailydotdev/shared/src/lib/constants';
import { Seo } from '../../../components/Seo';
import { defaultOpenGraph, defaultSeo } from '../../../next-seo';
import { getMainFeedLayout } from '../../../components/layouts/MainFeedPage';
import { mainFeedLayoutProps } from '../../../components/layouts/FeedLayout';
import { getPageSeoTitles } from '../../../components/layouts/utils';

const FeedPage = (): ReactElement => {
  const router = useRouter();
  const { feeds } = useFeeds();

  const feed = useMemo(() => {
    return feeds?.edges.find(
      ({ node }) =>
        node.id === router.query.slugOrId ||
        node.slug === router.query.slugOrId,
    )?.node;
  }, [feeds, router.query.slugOrId]);

  useEffect(() => {
    if (!feed) {
      router.replace(webappUrl);
    }
  }, [router, feed]);

  const seoTitles = getPageSeoTitles(
    feed?.flags?.name ? `${feed?.flags?.name} feed` : 'Custom feed',
  );
  const seo: NextSeoProps = {
    title: seoTitles.title,
    openGraph: {
      ...seoTitles.openGraph,
      ...defaultOpenGraph,
    },
    ...defaultSeo,
  };

  return (
    <>
      <Seo {...seo} />
    </>
  );
};

FeedPage.getLayout = getMainFeedLayout;
FeedPage.layoutProps = mainFeedLayoutProps;

export default FeedPage;
