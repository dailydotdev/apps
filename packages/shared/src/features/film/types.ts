import type { Ad, Post } from '../../graphql/posts';

/** Something that plays: a story, an ad, or the end of a part. */
export type SceneId = string;

const adPrefix = 'ad:';
const endPrefix = 'end:';

export const getAdId = (slot: number): SceneId => `${adPrefix}${slot}`;
export const isAdId = (id: SceneId): boolean => id.startsWith(adPrefix);
export const getEndId = (part: number): SceneId => `${endPrefix}${part}`;
export const isEndId = (id: SceneId): boolean => id.startsWith(endPrefix);
export const isStoryId = (id: SceneId): boolean => !isAdId(id) && !isEndId(id);

/** A post, with the sentence the film says about it. */
export interface FilmStory {
  id: SceneId;
  headline: string;
  /** When it became news. */
  at: string;
  post: Post;
  logExtra?: Record<string, unknown>;
}

export interface FilmAd {
  ad: Ad;
  sentence: string;
  image: string;
  company: string;
  logo?: string;
  action: string;
  /** A page of ours, for a boosted post or squad. */
  path?: string;
  /** Its pixels can't be read, so it's shown as it is, without grains. */
  isPlain: boolean;
}

/** Plays from its first story to its end, which offers the part after it. */
export interface FilmPart {
  title: string;
  /** What the button says that starts it. */
  action: string;
  /** The sentence at its end. */
  ending: string;
  stories: FilmStory[];
}

export type UpdateFilmPost = (
  id: string,
  update: (post: Post) => Partial<Post>,
) => void;
