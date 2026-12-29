import type { ReactElement } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import { webappUrl } from '../../lib/constants';
import { withoutLayoutVariantPrefix } from '../../lib/layoutVariant';
import type { RowItem } from './ShellRow';
import { Segments, ShellRow } from './ShellRow';
import { useSegmentSwipe } from './useSegmentSwipe';

interface ExploreTab {
  key: string;
  label: string;
  href: string;
  isActive: (path: string) => boolean;
}

const tabs: ExploreTab[] = [
  {
    key: 'posts',
    label: 'Posts',
    href: `${webappUrl}posts`,
    isActive: (path) =>
      path === '/posts' ||
      path === '/popular' ||
      path === '/upvoted' ||
      path.startsWith('/posts/'),
  },
  {
    key: 'tags',
    label: 'Tags',
    href: `${webappUrl}tags`,
    isActive: (path) => path === '/tags',
  },
  {
    key: 'sources',
    label: 'Sources',
    href: `${webappUrl}sources`,
    isActive: (path) => path === '/sources',
  },
];

const leaderboard: ExploreTab = {
  key: 'leaderboard',
  label: 'Leaderboard',
  href: `${webappUrl}users`,
  isActive: (path) => path === '/users',
};

// Explore's places as the row of segments its block carries on every one
// of them, the way Home carries its feeds: the menu never leaves the screen.
export function ExploreSegments(): ReactElement {
  const router = useRouter();
  const path = withoutLayoutVariantPrefix(router?.pathname ?? '');
  const items: RowItem[] = [...tabs, leaderboard].map((tab) => ({
    key: tab.key,
    label: tab.label,
    href: tab.href,
    active: tab.isActive(path),
    replace: true,
  }));
  useSegmentSwipe(items);

  return (
    <ShellRow>
      <Segments items={items} />
    </ShellRow>
  );
}
