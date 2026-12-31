import type { ReactElement } from 'react';
import React from 'react';
import type { NextSeoProps } from 'next-seo/lib/types';
import { Seo } from '../../components/Seo';
import { getMainFeedLayout } from '../../components/layouts/MainFeedPage';
import { mainFeedLayoutProps } from '../../components/layouts/FeedLayout';
import { defaultOpenGraph, defaultSeo } from '../../next-seo';

const seo: NextSeoProps = {
  title: 'Most upvoted posts on daily.dev',
  openGraph: { ...defaultOpenGraph },
  ...defaultSeo,
};

const PostsUpvoted = (): ReactElement => {
  return <Seo {...seo} />;
};

PostsUpvoted.getLayout = getMainFeedLayout;
PostsUpvoted.layoutProps = { ...mainFeedLayoutProps, seo };

export default PostsUpvoted;
