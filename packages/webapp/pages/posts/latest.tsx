import type { ReactElement } from 'react';
import React from 'react';
import type { NextSeoProps } from 'next-seo/lib/types';
import { Seo } from '../../components/Seo';
import { getMainFeedLayout } from '../../components/layouts/MainFeedPage';
import { mainFeedLayoutProps } from '../../components/layouts/FeedLayout';
import { defaultOpenGraph } from '../../next-seo';
import { getPageSeoTitles } from '../../components/layouts/utils';

const seoTitles = getPageSeoTitles('Latest developer posts across all topics');
const seo: NextSeoProps = {
  title: seoTitles.title,
  openGraph: { ...seoTitles.openGraph, ...defaultOpenGraph },
  description:
    'Explore the latest posts from developers worldwide. Stay current with fresh content on coding, dev tools, tech trends, and more on daily.dev.',
};

const PostsLatest = (): ReactElement => {
  return <Seo {...seo} />;
};

PostsLatest.getLayout = getMainFeedLayout;
PostsLatest.layoutProps = { ...mainFeedLayoutProps, seo };

export default PostsLatest;
