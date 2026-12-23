import type { ReactElement } from 'react';
import React, { useMemo } from 'react';
import classNames from 'classnames';
import { useRouter } from 'next/router';
import Feed from '../../../components/Feed';
import type { FeedProps } from '../../../components/Feed';
import {
  SEARCH_SOURCE_POSTS_QUERY,
  SOURCE_FEED_QUERY,
  baseFeedSupportedTypes,
} from '../../../graphql/feed';
import { FeedLayoutProvider } from '../../../contexts/FeedContext';
import { NoEngagementAdsProvider } from '../../../contexts/EngagementAdsContext';
import { useSearchContextProvider } from '../../../contexts/search/SearchContext';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useFeedLayout } from '../../../hooks/useFeedLayout';
import { useConditionalFeature } from '../../../hooks/useConditionalFeature';
import { useSearchId } from '../../../hooks/search/useSearchId';
import { feature } from '../../../lib/featureManagement';
import { OtherFeedPage } from '../../../lib/query';
import { CompanyAgentsShelf } from '../../agentstore/AgentstorePlaces';
import { useSquadPageContext } from '../SquadPageContext';
import { isSourceAdFree } from '../../../lib/ads';
import { useSpotlightPageSource } from '../../../components/spotlight/SpotlightContext';
import { getSquadSpotlightSource } from '../lib/spotlight';
import { SquadPageLayout } from './SquadPageLayout';
import { SquadProfileHeader } from './header/SquadProfileHeader';
import { SquadComposer } from './feed/SquadComposer';
import { SquadCompanyValue } from './valuePanel/SquadCompanyValue';
import { SquadSetupWidget } from './widgets/SquadSetupWidget';
import { SquadPlanWidget } from './widgets/SquadPlanWidget';
import { SquadPinnedPosts } from './feed/SquadPinnedPosts';
import { SquadEmptyFeed, SquadSearchEmpty } from './feed/SquadEmptyFeed';
import { SquadSearchHeader } from './feed/SquadSearchHeader';
import { SquadProductsShelf } from './products/SquadProductsShelf';
import { SquadJoinSuggestionsInline } from './joinSuggestions/SquadJoinSuggestionsInline';
import { SquadJobsTab } from './jobs/SquadJobs';
import { useSquadJobs } from '../hooks/useSquadJobs';
import { SourcePermissions } from '../../../graphql/sources';
import { verifyPermission } from '../../../graphql/squads';

// Two cards a row at most: the feed shares the page with the right column.
const MAX_FEED_COLUMNS = 2;

interface SquadHomeProps {
  searchQuery: string;
  onClearSearch: () => void;
}

export const SquadHome = ({
  searchQuery,
  onClearSearch,
}: SquadHomeProps): ReactElement => {
  const router = useRouter();
  const { squad, isViewerKnown } = useSquadPageContext();
  const { user } = useAuthContext();
  const {
    jobs,
    isEnabled: isJobsEnabled,
    isPending: isJobsPending,
  } = useSquadJobs(squad);
  // Editors see the tab empty too, as a nudge to add a role. A tab asked for
  // in the address shows while the roles load, so the feed never mounts just
  // to be swapped out.
  const isJobsRequested = /\/jobs$/.test(
    (router?.asPath ?? '').split(/[?#]/)[0],
  );
  const hasJobsTab =
    isJobsEnabled &&
    (!!jobs.length ||
      (isViewerKnown && verifyPermission(squad, SourcePermissions.Edit)) ||
      (isJobsPending && isJobsRequested));
  const { shouldUseListFeedLayout } = useFeedLayout();
  const { postTypesFilter } = useSearchContextProvider();
  const isSearching = searchQuery.length > 0;
  const isAdFree = isSourceAdFree(squad);
  useSpotlightPageSource(getSquadSpotlightSource(squad), {
    query: searchQuery || undefined,
  });
  const { value: searchVersion } = useConditionalFeature({
    feature: feature.searchVersion,
    shouldEvaluate: isSearching,
  });
  const searchId = useSearchId(
    isSearching
      ? [squad.id, searchQuery, searchVersion, postTypesFilter.join(',')].join(
          '|',
        )
      : '',
  );

  const feedProps = useMemo<FeedProps<unknown>>(() => {
    if (isSearching) {
      return {
        feedName: OtherFeedPage.SearchSquad,
        feedQueryKey: [
          'searchSourcePosts',
          user?.id ?? 'anonymous',
          squad.id,
          searchQuery,
          postTypesFilter,
        ],
        query: SEARCH_SOURCE_POSTS_QUERY,
        variables: {
          source: squad.id,
          query: searchQuery,
          supportedTypes: baseFeedSupportedTypes,
          postTypes: postTypesFilter,
          version: searchVersion,
        },
        searchId,
        searchVersion,
        emptyScreen: <SquadSearchEmpty query={searchQuery} />,
      };
    }

    const variables = {
      source: squad.id,
      ranking: 'TIME',
      supportedTypes: baseFeedSupportedTypes,
    };

    return {
      feedName: OtherFeedPage.Squads,
      feedQueryKey: [
        'sourceFeed',
        user?.id ?? 'anonymous',
        Object.values(variables),
      ],
      query: SOURCE_FEED_QUERY,
      variables,
      emptyScreen: <SquadEmptyFeed />,
      excludePinnedPosts: true,
    };
  }, [
    isSearching,
    postTypesFilter,
    searchId,
    searchQuery,
    searchVersion,
    squad.id,
    user?.id,
  ]);

  const feedLayout = (
    <FeedLayoutProvider maxNumCards={MAX_FEED_COLUMNS}>
      <Feed
        {...feedProps}
        className={classNames(
          'pb-6 pt-4',
          !shouldUseListFeedLayout && 'px-4 tablet:px-6',
        )}
        disableAds={isAdFree}
        disableListFrame
        showSearch={false}
        options={{ refetchOnMount: true }}
        allowPin
      />
    </FeedLayoutProvider>
  );
  const feed = isAdFree ? (
    <NoEngagementAdsProvider>{feedLayout}</NoEngagementAdsProvider>
  ) : (
    feedLayout
  );

  if (isSearching) {
    return (
      <SquadPageLayout
        header={
          <SquadSearchHeader query={searchQuery} onClear={onClearSearch} />
        }
      >
        {feed}
      </SquadPageLayout>
    );
  }

  return (
    <SquadPageLayout
      header={<SquadProfileHeader />}
      belowHeader={
        <>
          <SquadJoinSuggestionsInline squad={squad} />
          <CompanyAgentsShelf sourceId={squad.id} />
          <SquadProductsShelf />
        </>
      }
      hasAboutTab
      jobs={hasJobsTab ? <SquadJobsTab /> : undefined}
    >
      <div className="flex flex-col gap-4 border-border-subtlest-tertiary pt-4 tablet:px-6 tablet:pt-6 laptop:border-t">
        <SquadCompanyValue />
        {/* The side column is the About tab below laptop */}
        <div className="mx-4 flex flex-col gap-4 empty:hidden tablet:mx-0 laptop:hidden">
          <SquadSetupWidget />
          <SquadPlanWidget />
        </div>
        <SquadComposer />
        <SquadPinnedPosts />
      </div>
      {feed}
    </SquadPageLayout>
  );
};
