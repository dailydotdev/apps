import type { Source } from '../../graphql/sources';
import { UNKNOWN_SOURCE_ID } from '../../lib/utils';
import { getSubject } from './reel';
import type { FilmStory } from './types';

/** As much of a summary as somebody reads in ten seconds. */
const longestStart = 280;
const longestTitle = 40;

/** The first sentences of it, up to a full stop. */
const getStart = (text: string): string => {
  const sentences = text.split(/(?<=[a-z0-9)][.!?]) (?=[A-Z])/);
  const end = sentences.findIndex(
    (_, index) => sentences.slice(0, index + 1).join(' ').length > longestStart,
  );

  return (end < 0 ? sentences : sentences.slice(0, Math.max(1, end))).join(' ');
};

/** What there is to read, which is the full title if there is no summary. */
export const getBody = ({ post, headline }: FilmStory): string => {
  const { summary, title } = getSubject(post);
  const text = summary?.trim() || title?.trim() || '';

  return text === headline ? '' : getStart(text);
};

/** Where it came from, which is whoever shared it if nobody knows. */
export const getSource = ({ post }: FilmStory): Source | undefined => {
  const { source } = getSubject(post);

  return source && source.id !== UNKNOWN_SOURCE_ID ? source : post.source;
};

/** The name of a story in the list. */
export const getShortTitle = ({ post, headline }: FilmStory): string =>
  getSubject(post).film?.shortTitle ||
  (headline.length > longestTitle
    ? `${headline.slice(0, longestTitle).replace(/\s+\S*$/, '')}...`
    : headline);
