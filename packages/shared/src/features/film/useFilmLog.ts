import { useCallback, useEffect, useRef } from 'react';
import { useLogContext } from '../../contexts/LogContext';
import { adLogEvent, feedLogExtra, postLogEvent } from '../../lib/feed';
import type { Origin } from '../../lib/log';
import { LogEvent } from '../../lib/log';
import { AdActions } from '../../lib/ads';
import type { Ad } from '../../graphql/posts';
import type { Reel } from './reel';
import { isAdId, isEndId, isStoryId } from './types';
import type { FilmStory, SceneId } from './types';

/** How somebody moved through the film. */
export type FilmInput = 'button' | 'click' | 'keyboard' | 'list' | 'swipe';

interface FilmLogOptions {
  feedName: string;
  origin: Origin;
  reel: Reel;
  id: SceneId;
  part: number;
  seen: SceneId[];
}

export interface FilmLog {
  logStory: (
    event: LogEvent,
    story: FilmStory,
    extra?: Record<string, unknown>,
  ) => void;
  logAd: (action: AdActions, ad: Ad, extra?: Record<string, unknown>) => void;
  logMove: (
    action: 'next' | 'previous' | 'jump' | 'restart',
    input: FilmInput,
  ) => void;
  /** What a post event says about where it happened. */
  getExtra: (story: FilmStory) => Record<string, unknown>;
}

/**
 * The events a feed sends, with how long every story was on, and a few about
 * the film itself.
 */
export const useFilmLog = ({
  feedName,
  origin,
  reel,
  id,
  part,
  seen,
}: FilmLogOptions): FilmLog => {
  const { logEvent, logEventStart, logEventEnd } = useLogContext();
  const logged = useRef(new Set<SceneId>());
  const progress = useRef({ id, part, seen });
  progress.current = { id, part, seen };

  const getFeedExtra = useCallback(
    () => feedLogExtra(feedName, undefined, undefined, origin, 'film').extra,
    [feedName, origin],
  );
  const getExtra = useCallback(
    ({ logExtra }: FilmStory) => ({ ...getFeedExtra(), ...logExtra }),
    [getFeedExtra],
  );
  const logFilm = useCallback(
    (event: LogEvent, extra?: Record<string, unknown>) => {
      const now = progress.current;
      logEvent({
        event_name: event,
        extra: JSON.stringify({
          ...getFeedExtra(),
          part: now.part,
          stories_seen: now.seen.filter(isStoryId).length,
          ...extra,
        }),
      });
    },
    [getFeedExtra, logEvent],
  );

  useEffect(() => {
    logFilm(LogEvent.StartFilm);
  }, [logFilm]);

  useEffect(() => {
    if (logged.current.has(id)) {
      return undefined;
    }
    logged.current.add(id);

    if (isEndId(id)) {
      logFilm(LogEvent.FinishFilm);
      return undefined;
    }

    const key = `film-${feedName}-${id}`;
    const story = reel.stories.get(id);
    const ad = isAdId(id) ? reel.ads.get(id)?.ad : undefined;

    if (story) {
      logEventStart(
        key,
        postLogEvent(LogEvent.Impression, story.post, {
          index: logged.current.size - 1,
          extra: getExtra(story),
        }),
      );
    } else if (ad) {
      logEventStart(
        key,
        adLogEvent(AdActions.Impression, ad, { extra: getFeedExtra() }),
      );
    }

    return () => logEventEnd(key);
  }, [
    feedName,
    getExtra,
    getFeedExtra,
    id,
    logEventEnd,
    logEventStart,
    logFilm,
    reel,
  ]);

  return {
    getExtra,
    logStory: (event, story, extra) =>
      logEvent(
        postLogEvent(event, story.post, {
          extra: { ...getExtra(story), ...extra },
        }),
      ),
    logAd: (action, ad, extra) =>
      logEvent(
        adLogEvent(action, ad, { extra: { ...getFeedExtra(), ...extra } }),
      ),
    logMove: (action, input) =>
      logFilm(LogEvent.NavigateFilm, { action, input, from: id }),
  };
};
