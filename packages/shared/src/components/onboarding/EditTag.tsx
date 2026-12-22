import type { ReactElement } from 'react';
import React, { useState } from 'react';
import classNames from 'classnames';
import { FeedPreviewControls } from '../feeds';
import {
  OnboardingHeadline,
  OnboardingSubheadline,
  REQUIRED_TAGS_THRESHOLD,
} from './common';
import { Origin } from '../../lib/log';
import Feed from '../Feed';
import { OtherFeedPage, RequestKey } from '../../lib/query';
import { PREVIEW_FEED_QUERY } from '../../graphql/feed';
import type { FeedSettings } from '../../graphql/feedSettings';
import { TagSelection } from '../tags/TagSelection';
import { FeedLayoutProvider } from '../../contexts/FeedContext';
import useDebounceFn from '../../hooks/useDebounceFn';
import { useTagSearch } from '../../hooks/useTagSearch';
import { useViewSize, ViewSize } from '../../hooks/useViewSize';
import { SearchField } from '../fields/SearchField';
import { FunnelTargetId } from '../../features/onboarding/types/funnelEvents';

// The column cap needs a matching width cap: the feed only caps its own width
// above 2156px, so a capped preview would otherwise stretch its cards.
const PREVIEW_MAX_COLUMNS = 3;
// 3 × 21.25rem + 2 × 2rem of gutter.
const PREVIEW_MAX_WIDTH = 'tablet:max-w-[70.75rem]';

interface EditTagProps {
  feedSettings: FeedSettings;
  userId: string;
  headline?: string;
  requiredTags?: number;
  hidePreview?: boolean;
  featuredTags?: string[];
  isOnboarding?: boolean;
}
export const EditTag = ({
  feedSettings,
  userId,
  headline,
  requiredTags = REQUIRED_TAGS_THRESHOLD,
  hidePreview,
  featuredTags,
  isOnboarding,
}: EditTagProps): ReactElement => {
  const isMobile = useViewSize(ViewSize.MobileL);
  const [isPreviewVisible, setPreviewVisible] = useState(false);
  const tagsCount = feedSettings?.includeTags?.length || 0;
  const isPreviewEnabled = tagsCount >= requiredTags;

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onSearch] = useDebounceFn((value?: string) => {
    setSearchQuery(value ?? '');
  }, 350);

  const { data: searchResult } = useTagSearch({
    value: searchQuery,
    origin: Origin.EditTag,
  });
  const searchTags = searchResult?.searchTags.tags || [];

  const resolvedHeadline = headline || 'Pick tags that are relevant to you';
  const minimumCopy = `Pick at least ${requiredTags} to personalize your feed.`;

  return (
    <>
      {isOnboarding ? (
        <div className="flex w-full flex-col items-center gap-3">
          <OnboardingHeadline>{resolvedHeadline}</OnboardingHeadline>
          <OnboardingSubheadline>{minimumCopy}</OnboardingSubheadline>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 text-center">
          <h2 className="font-bold typo-large-title">{resolvedHeadline}</h2>
          <p className="text-text-secondary typo-body">{minimumCopy}</p>
        </div>
      )}
      <div className="flex w-full flex-col items-center">
        <TagSelection
          className={classNames('max-w-4xl', !isOnboarding && 'mt-10')}
          // `!` because TagSelection's own gap-4 sits later in the stylesheet.
          classNameTags={isOnboarding ? '!gap-2' : undefined}
          featuredTags={featuredTags}
          searchElement={
            <SearchField
              aria-label="Pick tags that are relevant to you"
              autoFocus={!isMobile}
              className={classNames(
                'mb-10 w-full',
                isOnboarding ? 'max-w-[27.5rem]' : 'tablet:max-w-xs',
              )}
              isFloating={isOnboarding}
              inputId="search-filters"
              placeholder="Search javascript, php, git, etc…"
              valueChanged={onSearch}
            />
          }
          searchQuery={searchQuery}
          searchTags={searchTags}
        />
      </div>
      {!hidePreview && (
        <FeedPreviewControls
          isTagStyle={isOnboarding}
          isOpen={isPreviewVisible}
          isDisabled={!isPreviewEnabled}
          textDisabled={`${tagsCount}/${requiredTags} to show feed preview`}
          origin={Origin.EditTag}
          onClick={setPreviewVisible}
          data-funnel-track={FunnelTargetId.FeedPreview}
        />
      )}
      {!hidePreview && isPreviewEnabled && isPreviewVisible && (
        <FeedLayoutProvider
          maxNumCards={isOnboarding ? PREVIEW_MAX_COLUMNS : undefined}
        >
          <p className="-mb-4 mt-6 text-center text-text-secondary typo-body">
            Change your tag selection until you&apos;re happy with your feed
            preview.
          </p>
          <Feed
            className={classNames(
              'relative mx-auto px-6 pt-14 tablet:left-1/2 tablet:w-screen tablet:-translate-x-1/2 laptop:pt-10',
              isOnboarding && PREVIEW_MAX_WIDTH,
            )}
            feedName={OtherFeedPage.Preview}
            feedQueryKey={[RequestKey.FeedPreview, userId]}
            query={PREVIEW_FEED_QUERY}
            showSearch={false}
            options={{ refetchOnMount: true }}
            allowPin
          />
        </FeedLayoutProvider>
      )}
    </>
  );
};
