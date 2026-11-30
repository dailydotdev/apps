import type { ReactElement } from 'react';
import React, { useContext } from 'react';
import dynamic from 'next/dynamic';
import { PageWidgets } from '../utilities';
import type { ShareMobileProps } from '../ShareMobile';
import { ShareMobile } from '../ShareMobile';
import AuthContext from '../../contexts/AuthContext';
import ShareBar from '../ShareBar';
import FurtherReading from '../widgets/FurtherReading';
import type { PostHeaderActionsProps } from './common';
import { FooterLinks } from '../footer';
import type { UserShortProfile } from '../../lib/user';
import type { SourceTooltip } from '../../graphql/sources';
import { SourceType } from '../../graphql/sources';
import EntityCardSkeleton from '../cards/entity/EntityCardSkeleton';
import { PostSidebarAdWidget } from './PostSidebarAdWidget';
import { PostExcoPlayerWidget } from './PostExcoPlayerWidget';
import { FeaturedArchives } from '../widgets/FeaturedArchives';
import { MentionedToolsWidget } from '../brand/MentionedToolsWidget';
import { PostPluginsWidget } from './PostPluginsWidget';
import { PostSignupWidget } from './PostSignupWidget';
import { LfgRailPromo } from '../../features/lfg/components/LfgRailPromo';

const UserEntityCard = dynamic(
  /* webpackChunkName: "userEntityCard" */ () =>
    import('../cards/entity/UserEntityCard'),
  {
    loading: () => <EntityCardSkeleton />,
  },
);

const SourceEntityCard = dynamic(
  /* webpackChunkName: "sourceEntityCard" */ () =>
    import('../cards/entity/SourceEntityCard'),
  {
    loading: () => <EntityCardSkeleton />,
  },
);

const SquadEntityCard = dynamic(
  /* webpackChunkName: "squadEntityCard" */ () =>
    import('../cards/entity/SquadEntityCard'),
  {
    loading: () => <EntityCardSkeleton />,
  },
);

export type PostWidgetsProps = Omit<PostHeaderActionsProps, 'contextMenuId'> &
  Omit<ShareMobileProps, 'link'> & {
    /** The /read template optimises for impressions, not accounts. */
    hideSignupWidget?: boolean;
    hideToc?: boolean;
    /** Drops the internal sidebar ad and video player, for the /read template. */
    hideAdWidget?: boolean;
    hidePluginsWidget?: boolean;
    /**
     * The post_page_hybrid rail: the share card keeps its border like every
     * other card, and "Advertise here" sits at the start of the ad card.
     */
    isHybrid?: boolean;
  };

export function PostWidgets({
  onCopyPostLink,
  post,
  className,
  origin,
  hideSignupWidget = false,
  hideToc = false,
  hideAdWidget,
  hidePluginsWidget,
  isHybrid = false,
}: PostWidgetsProps): ReactElement {
  const { tokenRefreshed } = useContext(AuthContext);
  const { source } = post;

  const cardClasses = 'w-full bg-transparent';

  const creator = post.author || post.scout;
  let sourceCard = null;

  if (source?.type === SourceType.Squad) {
    sourceCard = (
      <SquadEntityCard
        className={{
          container: cardClasses,
        }}
        handle={source.handle}
        origin={origin}
      />
    );
  } else if (source) {
    sourceCard = (
      <SourceEntityCard
        className={{
          container: cardClasses,
        }}
        source={source as SourceTooltip}
      />
    );
  }

  return (
    <PageWidgets className={className}>
      {!hideSignupWidget && <PostSignupWidget post={post} />}
      {sourceCard}
      {creator && (
        <UserEntityCard
          className={{
            container: cardClasses,
          }}
          user={creator as UserShortProfile}
          postId={post.id}
        />
      )}
      {!hideAdWidget && (
        <PostSidebarAdWidget
          postId={post.id}
          source={post.source}
          className={{ container: cardClasses }}
          isAdvertiseLinkStart={isHybrid}
        />
      )}
      {!hideAdWidget && <PostExcoPlayerWidget post={post} placement="rail" />}
      <MentionedToolsWidget postTags={post.tags || []} />
      {!hidePluginsWidget && <PostPluginsWidget postTags={post.tags || []} />}
      <LfgRailPromo origin={origin} />
      <ShareBar post={post} isBordered={isHybrid} />
      <ShareMobile
        post={post}
        origin={origin}
        link={post.commentsPermalink}
        onCopyPostLink={onCopyPostLink}
      />
      {tokenRefreshed && (
        <FurtherReading currentPost={post} hideToc={hideToc} />
      )}
      <FeaturedArchives postId={post.id} />
      <FooterLinks />
    </PageWidgets>
  );
}
