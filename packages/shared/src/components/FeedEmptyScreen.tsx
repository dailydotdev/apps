import type { ReactElement } from 'react';
import React from 'react';
import {
  CharmEmptyState,
  CharmEmptyStatePlacement,
} from './charm/CharmEmptyState';
import { webappUrl } from '../lib/constants';
import { cloudinaryCharmNotEnoughTags } from '../lib/image';
import { useAuthContext } from '../contexts/AuthContext';

function FeedEmptyScreen(): ReactElement | null {
  const { user } = useAuthContext();

  if (!user) {
    return null;
  }

  return (
    <CharmEmptyState
      placement={CharmEmptyStatePlacement.Page}
      image={cloudinaryCharmNotEnoughTags}
      imageAlt="daily.dev charm holding tags"
      title="Let's fill up your feed"
      description="Follow a few more tags to see more posts."
      action={{
        label: 'Feed filters',
        href: `${webappUrl}feeds/${user.id}/edit`,
      }}
    />
  );
}

export default FeedEmptyScreen;
