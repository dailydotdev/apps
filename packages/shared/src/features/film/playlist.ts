import { getEndId, isAdId, isEndId, isStoryId } from './types';
import type { SceneId } from './types';

/** How far somebody got. */
export interface Progress {
  /** The list that plays. */
  part: number;
  /** What is on the stage. */
  id: SceneId;
  /** Stopped, with all there is to read. */
  isReading: boolean;
  seen: SceneId[];
}

/** What plays in every list, in order. */
export type Playlist = SceneId[][];

export const start = (
  playlist: Playlist,
  part = 0,
  seen: SceneId[] = [],
): Progress => ({
  part,
  id: playlist[part]?.[0] ?? getEndId(part),
  isReading: false,
  seen,
});

/** Down the list, one by one. An ad plays only once. */
export const getNext = (
  playlist: Playlist,
  { part, id, seen }: Progress,
): SceneId | undefined =>
  isEndId(id)
    ? undefined
    : (playlist[part]
        .slice(playlist[part].indexOf(id) + 1)
        .find((other) => !isAdId(other) || !seen.includes(other)) ??
      getEndId(part));

/** The stories from here to the end of the list, with this one. */
export const countLeft = (playlist: Playlist, { part, id }: Progress): number =>
  isEndId(id)
    ? 0
    : playlist[part].slice(playlist[part].indexOf(id)).filter(isStoryId).length;

export const markSeen = (progress: Progress, id: SceneId): Progress =>
  progress.seen.includes(id) || isEndId(id)
    ? progress
    : { ...progress, seen: [...progress.seen, id] };

export const goOn = (playlist: Playlist, progress: Progress): Progress => {
  const next = getNext(playlist, progress);

  return next
    ? { ...markSeen(progress, progress.id), id: next, isReading: false }
    : progress;
};

/** Up the list, to the story before, and never to an ad. */
export const goBack = (playlist: Playlist, progress: Progress): Progress => {
  const { part, id, isReading } = progress;
  const list = playlist[part];
  const above = isEndId(id) ? list : list.slice(0, list.indexOf(id));
  const before = above.filter(isStoryId).pop();

  return before
    ? { ...markSeen(progress, id), id: before, isReading }
    : progress;
};

/** To any row of any list, which goes on from there. A story opens, to read it. */
export const jumpTo = (
  progress: Progress,
  id: SceneId,
  part = progress.part,
): Progress => ({
  ...(id === progress.id ? progress : markSeen(progress, progress.id)),
  part,
  id,
  isReading: isStoryId(id),
});
