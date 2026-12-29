import type { ReactElement } from 'react';
import React, { useContext, useMemo, useState } from 'react';
import classNames from 'classnames';
import { useQuery } from '@tanstack/react-query';
import { FeedSettingsEditContext } from '../FeedSettingsEditContext';
import { Origin } from '../../../../lib/log';
import { SearchField } from '../../../fields/SearchField';
import { useModalContext } from '../../../modals/common/types';
import { ShellField } from '../../../shell/ShellField';
import { suggestedTagsQueryOptions } from '../../../../graphql/feedSettings';
import { tagDirectoryQueryOptions } from '../../../../graphql/keywords';
import {
  Typography,
  TypographyColor,
  TypographyTag,
  TypographyType,
} from '../../../typography/Typography';
import useFeedSettings from '../../../../hooks/useFeedSettings';
import useTagAndSource from '../../../../hooks/useTagAndSource';
import { FeedType } from '../../../../graphql/feed';
import { TagDirectory } from '../../../tags/TagDirectory';
import { TagDirectoryFilter } from '../../../tags/TagDirectoryFilter';
import { TagCategorySection } from '../../../tags/TagCategorySection';
import { TagDirectoryListItem } from '../../../tags/TagDirectoryListItem';
import { ClickableText } from '../../../buttons/ClickableText';
import {
  TagLetterGridPlaceholder,
  TagSectionsPlaceholder,
} from '../../../tags/TagDirectoryPlaceholder';
import { TutorialVideoButton } from '../../../video/TutorialVideoButton';
import { feedTagsTutorialVideoId } from '../../../../lib/video';
import { feedTagsTutorialVideo } from '../../../../lib/constants';
import { Divider } from '../../../utilities/Divider';
import { useForYouControls } from '../../../../features/feedExplain/useFeedExplainMode';
import { ForYouTopics } from '../../../../features/feedExplain/components/ForYouTopics';
import { BlockedNote } from '../../../../features/feedExplain/components/SettingsList';

const columns = 'columns-1 gap-x-6 @xs:columns-2 @xl:columns-3';
const maxBlockedNames = 3;

const BlockedTopicsNote = ({ tags }: { tags: string[] }): ReactElement => {
  const names = tags.slice(0, maxBlockedNames).map((tag) => `#${tag}`);
  const more = tags.length - names.length;

  return (
    <BlockedNote>
      {`You blocked ${new Intl.ListFormat('en-US').format(
        more ? [...names, `${more} more`] : names,
      )}, so posts about ${tags.length === 1 ? 'it' : 'them'} never show.`}
    </BlockedNote>
  );
};

export const FeedSettingsTagsSection = (): ReactElement => {
  const isInModal = !!useModalContext().onRequestClose;
  const { feed, editFeedSettings } = useContext(FeedSettingsEditContext);
  const { feedSettings } = useFeedSettings({ feedId: feed?.id });
  const { onFollowTags, onUnfollowTags } = useTagAndSource({
    origin:
      feed?.type === FeedType.Main ? Origin.TagsFilter : Origin.CustomFeed,
    feedId: feed?.id,
    shouldFilterLocally: false,
    shouldUpdateAlerts: false,
  });
  const { isAvailable: hasForYouControls } = useForYouControls();
  const isMainFeed = feed?.type === FeedType.Main;
  // For You lists its topics with their boosts where its ranking takes them.
  const hasForYouTopics = isMainFeed && hasForYouControls;
  const blockedTags = feedSettings?.blockedTags ?? [];
  const [searchQuery, setSearchQuery] = useState('');
  const [activeLetter, setActiveLetter] = useState<string | null>(null);
  const {
    data: directory,
    isPending,
    isError,
    refetch,
  } = useQuery({
    ...tagDirectoryQueryOptions(),
  });
  const { data: suggested } = useQuery({ ...suggestedTagsQueryOptions() });
  const followedTags = useMemo(
    () => new Set(feedSettings?.includeTags ?? []),
    [feedSettings?.includeTags],
  );
  const tagTitles = useMemo(
    () =>
      Object.fromEntries(
        (directory?.tags ?? []).flatMap(({ value, flags }) =>
          flags?.title ? [[value, flags.title]] : [],
        ),
      ),
    [directory?.tags],
  );
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const myTags = useMemo(
    () =>
      [...followedTags]
        .filter(
          (tag) =>
            tag.toLowerCase().includes(normalizedSearch) ||
            tagTitles[tag]?.toLowerCase().includes(normalizedSearch),
        )
        .sort((a, b) => a.localeCompare(b)),
    [followedTags, normalizedSearch, tagTitles],
  );
  const featuredLists = useMemo(
    () => [
      {
        id: 'recommended-tags',
        title: 'Recommended tags',
        emoji: '',
        tags: (suggested?.onboardingTags.tags ?? []).flatMap(({ name }) =>
          name && !followedTags.has(name) ? [name] : [],
        ),
      },
      {
        id: 'popular-tags',
        title: 'Popular tags',
        emoji: '',
        tags: directory?.popularTags.map(({ value }) => value) ?? [],
      },
      {
        id: 'recently-added-tags',
        title: 'Recently added tags',
        emoji: '',
        tags:
          directory?.tags
            .slice()
            .sort(
              (a, b) =>
                +new Date(b.createdAt ?? 0) - +new Date(a.createdAt ?? 0),
            )
            .slice(0, 10)
            .map(({ value }) => value) ?? [],
      },
    ],
    [directory, suggested, followedTags],
  );

  const onToggleFollow = (tag: string): void => {
    editFeedSettings(() =>
      followedTags.has(tag)
        ? onUnfollowTags({ tags: [tag] })
        : onFollowTags({ tags: [tag] }),
    );
  };

  return (
    <div
      className={classNames(
        'flex w-full flex-col gap-6 @container',
        isInModal && 'pb-16 tablet:pb-0',
      )}
      aria-busy={isPending || undefined}
    >
      {hasForYouTopics && (
        // Phones search from the field at the bottom, so while a search is
        // on, the lists step aside and the results start at the top.
        <div
          className={classNames(
            'flex flex-col gap-6',
            normalizedSearch && 'hidden tablet:flex',
          )}
        >
          <ForYouTopics
            followedTags={followedTags}
            onToggleFollow={onToggleFollow}
          />
          {blockedTags.length > 0 && <BlockedTopicsNote tags={blockedTags} />}
          <Divider className="my-1 bg-border-subtlest-tertiary" />
          <Typography
            tag={TypographyTag.H2}
            type={TypographyType.Body}
            className="tablet:typo-title3"
            bold
          >
            Follow more topics
          </Typography>
        </div>
      )}
      <SearchField
        aria-label="Search tags"
        className="hidden border-none !bg-background-subtle tablet:flex"
        inputId="search-filters"
        placeholder="Search all tags"
        valueChanged={setSearchQuery}
      />
      {!normalizedSearch && isPending && (
        <div className="border-b border-border-subtlest-tertiary pb-6">
          <TagLetterGridPlaceholder />
        </div>
      )}
      <ShellField
        overModal={isInModal}
        placeholder="Search tags"
        value={searchQuery}
        onChange={setSearchQuery}
      />
      {!normalizedSearch && !!directory?.tags.length && (
        <div className="border-b border-border-subtlest-tertiary pb-6">
          <TagDirectoryFilter
            tags={directory.tags}
            activeLetter={activeLetter}
            onSelectLetter={setActiveLetter}
          />
        </div>
      )}
      {!hasForYouTopics && (
        <div className="flex flex-col items-start gap-2">
          <Typography
            color={TypographyColor.Tertiary}
            type={TypographyType.Callout}
          >
            Tags are a great way to tell the system what you&apos;re interested
            in. They&apos;re a strong starting signal for your feed, and as you
            engage with content over time, their weight gradually decreases in
            favor of stronger signals based on your actual activity.
          </Typography>
          <TutorialVideoButton
            videoId={feedTagsTutorialVideoId}
            videoUrl={feedTagsTutorialVideo}
            title="Make your feed your own"
          />
        </div>
      )}
      {!hasForYouTopics && (
        <section aria-label="My tags" className="flex flex-col gap-3">
          <Typography
            tag={TypographyTag.H2}
            type={TypographyType.Body}
            className="tablet:typo-title3"
            bold
          >
            My tags
          </Typography>
          {myTags.length ? (
            <ul className={classNames('-mx-2 tablet:mx-0', columns)}>
              {myTags.map((tag) => (
                <TagDirectoryListItem
                  key={tag}
                  tag={tag}
                  title={tagTitles[tag]}
                  isFollowed
                  onToggleFollow={onToggleFollow}
                  selectable
                />
              ))}
            </ul>
          ) : (
            <Typography
              type={TypographyType.Callout}
              color={TypographyColor.Tertiary}
            >
              {followedTags.size
                ? 'None of your tags match this search.'
                : 'Follow tags below to personalize your feed.'}
            </Typography>
          )}
          {isMainFeed && blockedTags.length > 0 && (
            <BlockedTopicsNote tags={blockedTags} />
          )}
        </section>
      )}
      {!normalizedSearch && isPending && (
        <TagSectionsPlaceholder className="gap-6 @xl:grid-cols-3" />
      )}
      {!normalizedSearch && !isPending && (
        <div className="grid grid-cols-1 gap-6 @xl:grid-cols-3">
          {featuredLists.map((category) => (
            <TagCategorySection
              key={category.id}
              category={category}
              followedTags={followedTags}
              onToggleFollow={onToggleFollow}
              tagTitles={tagTitles}
              selectable
              className="!mb-0 min-w-0"
            />
          ))}
        </div>
      )}
      {isError && (
        <div className="flex flex-col items-start gap-2" role="alert">
          <Typography
            type={TypographyType.Callout}
            color={TypographyColor.Tertiary}
          >
            We couldn&apos;t load the tag directory.
          </Typography>
          <ClickableText tag="button" type="button" onClick={() => refetch()}>
            Try again
          </ClickableText>
        </div>
      )}
      {directory && (
        <TagDirectory
          tags={directory.tags}
          followedTags={followedTags}
          onToggleFollow={onToggleFollow}
          search={searchQuery}
          activeLetter={activeLetter}
          selectable
          classNameColumns={columns}
        />
      )}
    </div>
  );
};
