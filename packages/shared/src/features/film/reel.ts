import type { Post, PostFilm } from '../../graphql/posts';
import { PostType } from '../../graphql/posts';
import type { FilmAd, FilmStory, SceneId } from './types';

export interface Word {
  text: string;
  /** The first one after a line of its own. */
  isNewLine?: boolean;
  /** Seconds into the beat. */
  at: number;
}

/** One stop of the film. */
export interface Beat {
  id: SceneId;
  kind: 'story' | 'ad' | 'end';
  length: number;
  words: Word[];
  /** When everything under the headline comes in. */
  then: number;
  /** The time the picture shows while somebody reads. */
  rest: number;
  /** The time that makes the best small picture. */
  look: number;
  /** The moments the picture acts on, and how, read by the shader. */
  cues: number[];
}

/** What a scene is drawn from. */
export type Picture =
  | {
      kind: 'photo';
      src: string;
      /** The point that has to stay in sight, 0 to 1. */
      focus: [x: number, y: number];
      hasBand: boolean;
      isLight: boolean;
    }
  | { kind: 'figure'; text: string; act: PostFilm['act'] }
  | { kind: 'ad'; src: string; sentence: string };

/** Nobody has to hurry: every sentence is up for this long per word. */
const secondsPerWord = 0.45;
const wordsPerSecond = 7.1;
const firstWord = 0.15;
const leaving = 0.18;
const shortest = 7;
/** Every advertiser gets the same time, however long the sentence is. */
const adSeconds = 6;
/** What fits next to the list. */
const longestLine = 52;

const getWeight = (word: string): number => {
  const pause = (/[,:]$/.test(word) && 0.9) || (/[.]$/.test(word) && 1.4) || 0;

  return 0.62 + word.length * 0.075 + pause;
};

/** Two sentences get a line each, if they fit. */
const getLines = (text: string): string[] => {
  const sentences = text.split(/(?<=[a-z]\.) (?=[A-Z])/);

  return sentences.length === 2 &&
    sentences.every(({ length }) => length <= longestLine)
    ? sentences
    : [text];
};

const sayWords = (text: string): Word[] => {
  let at = firstWord;

  return getLines(text.trim()).flatMap((line, index) =>
    line.split(/\s+/).map((word, place) => {
      const current = { text: word, at, isNewLine: index > 0 && place === 0 };
      at += getWeight(word) / wordsPerSecond;

      return current;
    }),
  );
};

const getEnd = (words: Word[]): number => words[words.length - 1].at + 0.2;

/** Nothing ever happens to it. */
const stillCues = [0, 1, 1e4, 0];

/** In the order the shader knows them. */
const acts = ['holds', 'breaks', 'copied', 'gone', 'grows', 'shrinks'];
/** Where a figure stops for a reader, in seconds after it began to act. */
const rests: Record<string, number> = { breaks: 0.5, copied: 0.9, gone: 0.25 };

/** A share is about the post it shares. */
export const getSubject = (post: Post): Post =>
  post.type === PostType.Share && post.sharedPost ? post.sharedPost : post;

export const getStoryPicture = ({ post }: FilmStory): Picture => {
  const { film, image: ownImage } = getSubject(post);
  const image = film?.image || ownImage;

  // Until the film of a new post is made, its image is the best guess.
  if (image && (!film || film.picture === 'photo')) {
    return {
      kind: 'photo',
      src: image,
      focus: [film?.focusX ?? 0.5, film?.focusY ?? 0.5],
      hasBand: !!film?.hasBand,
      isLight: !!film?.isLight,
    };
  }

  return {
    kind: 'figure',
    text: film?.figure ?? '',
    act: film?.act ?? 'holds',
  };
};

export const getAdPicture = ({ image, sentence, isPlain }: FilmAd): Picture =>
  isPlain
    ? // Nothing but dust, because the image itself lies over it.
      { kind: 'figure', text: ' ', act: 'holds' }
    : { kind: 'ad', src: image, sentence };

export const buildStory = (story: FilmStory): Beat => {
  const words = sayWords(story.headline);
  const picture = getStoryPicture(story);
  const end = getEnd(words);
  const length = Math.max(
    shortest,
    firstWord + words.length * secondsPerWord + leaving,
  );
  const act = picture.kind === 'figure' ? picture.act : undefined;
  // It can be read first, and acts while the sentence ends.
  const acting = act === 'grows' ? 0.7 : Math.max(1.7, end - 0.5);
  const rest = act && act in rests ? acting + rests[act] : length - 0.25;

  return {
    id: story.id,
    kind: 'story',
    words,
    then: end + 0.1,
    // A photo that fails to load becomes a figure, which needs them too.
    cues: [0.7, 1.5, acting, Math.max(0, acts.indexOf(act ?? 'holds'))],
    rest,
    look: act ? rest : 0,
    length,
  };
};

export const buildAd = (id: SceneId, { sentence }: FilmAd): Beat => {
  const words = sayWords(sentence);

  return {
    id,
    kind: 'ad',
    words,
    then: getEnd(words),
    cues: stillCues,
    rest: adSeconds,
    look: 0,
    length: adSeconds,
  };
};

export const buildEnd = (id: SceneId, sentence: string): Beat => {
  const words = sayWords(sentence);

  return {
    id,
    kind: 'end',
    words,
    then: getEnd(words),
    cues: stillCues,
    rest: 3,
    look: 3,
    length: 3,
  };
};

/** Everything that can play, by its id. */
export interface Reel {
  stories: Map<SceneId, FilmStory>;
  ads: Map<SceneId, FilmAd>;
  endings: Map<SceneId, string>;
  /** The same object every time, so nothing that plays starts over. */
  getBeat: (id: SceneId) => Beat;
  getPicture: (id: SceneId) => Picture;
}

export const createReel = (): Reel => {
  const beats = new Map<SceneId, Beat>();
  const reel: Reel = {
    stories: new Map(),
    ads: new Map(),
    endings: new Map(),
    getBeat: (id) => {
      const story = reel.stories.get(id);
      const ad = reel.ads.get(id);
      const beat =
        beats.get(id) ??
        (story && buildStory(story)) ??
        (ad && buildAd(id, ad)) ??
        buildEnd(id, reel.endings.get(id) ?? '');
      beats.set(id, beat);

      return beat;
    },
    getPicture: (id) => {
      const story = reel.stories.get(id);
      const ad = reel.ads.get(id);

      return (
        (story && getStoryPicture(story)) ??
        (ad && getAdPicture(ad)) ?? { kind: 'figure', text: '', act: 'holds' }
      );
    },
  };

  return reel;
};
