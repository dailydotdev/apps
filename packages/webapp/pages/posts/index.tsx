import type { ReactElement } from 'react';
import React from 'react';
import type { NextSeoProps } from 'next-seo/lib/types';
import { Seo } from '../../components/Seo';
import { getMainFeedLayout } from '../../components/layouts/MainFeedPage';
import { mainFeedLayoutProps } from '../../components/layouts/FeedLayout';
import { defaultOpenGraph } from '../../next-seo';
import { getPageSeoTitles } from '../../components/layouts/utils';

const seoTitles = getPageSeoTitles('Explore trending developer posts');
const seo: NextSeoProps = {
  title: seoTitles.title,
  openGraph: { ...seoTitles.openGraph, ...defaultOpenGraph },
  description:
    'Discover the latest trending developer posts from across the web. Stay updated with popular discussions, curated content, and more on daily.dev.',
};

const Posts = (): ReactElement => {
  return <Seo {...seo} />;
};

Posts.getLayout = getMainFeedLayout;
Posts.layoutProps = { ...mainFeedLayoutProps, seo };

export default Posts;
