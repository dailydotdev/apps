import type { ReactElement, ReactNode } from 'react';
import React, { useCallback, useEffect, useMemo } from 'react';
import classNames from 'classnames';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthContext } from '../../contexts/AuthContext';
import { useIsLightTheme } from '../../hooks/utils/useThemedAsset';
import {
  Film,
  filmClassName,
  filmTabsClassName,
} from '../../features/film/Film';
import type {
  FilmPart,
  FilmStory,
  UpdateFilmPost,
} from '../../features/film/types';
import type {
  ChannelConfiguration,
  FilmHighlight,
  HighlightsFilmData,
} from '../../graphql/highlights';
import { highlightsFilmQueryOptions } from '../../graphql/highlights';
import type { PostHighlightSignificance } from '../../graphql/types';
import { ONE_DAY } from '../../lib/time';
import { Origin } from '../../lib/log';
import { Loader } from '../Loader';
import { DigestCTA } from './DigestCTA';

/** Enough to be worth a film, and short enough to see its end. */
const fewestStories = 8;
const mostStories = 12;

const toStory = ({
  id,
  headline,
  highlightedAt,
  significance,
  post,
}: FilmHighlight): FilmStory => ({
  id,
  headline,
  at: highlightedAt,
  post,
  logExtra: {
    highlight_id: id,
    ...(significance && { highlight_significance: significance }),
  },
});

const caughtUp = "You're all caught up.";

/** The last day first, and then everything before it. */
export const getParts = (
  highlights: FilmHighlight[],
  now = Date.now(),
): FilmPart[] => {
  const fresh = highlights.filter(
    ({ highlightedAt }) => now - new Date(highlightedAt).getTime() < ONE_DAY,
  ).length;
  const count = Math.min(mostStories, Math.max(fewestStories, fresh));
  const stories = highlights.map(toStory);
  const isDay = fresh >= fewestStories && fresh <= mostStories;

  return [
    {
      title: 'Happening Now',
      action: 'Play again',
      ending: isDay ? 'That was the last day in tech.' : caughtUp,
      stories: stories.slice(0, count),
    },
    {
      title: 'Earlier',
      action: 'Play earlier stories',
      ending: caughtUp,
      stories: stories.slice(count),
    },
  ].filter(({ stories: { length } }) => length);
};

interface HighlightsFilmProps {
  channel?: ChannelConfiguration;
  significance?: PostHighlightSignificance[];
  startId?: string;
  onFail: () => void;
  /** On a phone these stand over the film, in place of the page's header. */
  tabs?: ReactNode;
  /** Goes to the list. */
  viewButton?: ReactNode;
}

export const HighlightsFilm = ({
  channel,
  significance,
  startId,
  onFail,
  tabs,
  viewButton,
}: HighlightsFilmProps): ReactElement => {
  const { user, isAuthReady } = useAuthContext();
  const client = useQueryClient();
  const isLight = useIsLightTheme();
  const options = highlightsFilmQueryOptions({
    channel: channel?.channel,
    significance,
    userId: user?.id,
  });
  const { queryKey } = options;
  const feedKey = queryKey.join();
  const { data, isError } = useQuery({
    ...options,
    enabled: isAuthReady,
    refetchOnWindowFocus: false,
  });
  const parts = useMemo(
    () =>
      data && getParts(data.postHighlightsFeed.edges.map(({ node }) => node)),
    [data],
  );
  const hasNothing = isError || parts?.length === 0;

  useEffect(() => {
    if (hasNothing) {
      onFail();
    }
  }, [hasNothing, onFail]);

  const onUpdatePost: UpdateFilmPost = useCallback(
    (id, update) =>
      client.setQueryData<HighlightsFilmData>(
        queryKey,
        (current) =>
          current && {
            postHighlightsFeed: {
              ...current.postHighlightsFeed,
              edges: current.postHighlightsFeed.edges.map((edge) =>
                edge.node.post.id === id
                  ? {
                      ...edge,
                      node: {
                        ...edge.node,
                        post: { ...edge.node.post, ...update(edge.node.post) },
                      },
                    }
                  : edge,
              ),
            },
          },
      ),
    // The key is an array of strings, new in every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client, feedKey],
  );

  if (!parts?.length) {
    return (
      // On a phone it's as tall as the film, so the browser's bars stay away.
      <div
        className={classNames(
          'relative flex items-center justify-center tablet:h-[60vh]',
          tabs
            ? [
                filmClassName,
                'mb-[calc(-1*var(--shell-bottom,0px))] h-lvh bg-background-default text-text-primary',
                isLight && 'invert',
              ]
            : 'h-[calc(100lvh-var(--shell-bottom,0px))]',
        )}
      >
        {tabs && <div className={filmTabsClassName}>{tabs}</div>}
        <Loader />
      </div>
    );
  }

  return (
    <Film
      key={feedKey}
      title="Happening Now"
      parts={parts}
      feedName={
        channel
          ? `highlights-${channel.channel}`
          : `highlights${significance ? '' : '-all'}`
      }
      origin={Origin.HappeningNow}
      startId={startId}
      onUpdatePost={onUpdatePost}
      onFail={onFail}
      tabs={tabs}
      viewButton={viewButton}
      listHeader={
        channel?.digest && (
          <DigestCTA
            digest={channel.digest}
            displayName={channel.displayName}
          />
        )
      }
    />
  );
};
