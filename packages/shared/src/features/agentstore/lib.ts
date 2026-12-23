import type { CSSProperties } from 'react';
import { ContentPreferenceType } from '../../graphql/contentPreference';
import { webappUrl } from '../../lib/constants';
import type { Post } from '../../graphql/posts';
import type { AgentstoreAgent, AgentstoreCategoryId } from './graphql';

export const agentstoreUrl = `${webappUrl}agents`;

export const getAgentUrl = (id: string): string => `${agentstoreUrl}/${id}`;

export const getAgentstoreCategoryUrl = (id: AgentstoreCategoryId): string =>
  `${agentstoreUrl}/category/${id}`;

export const myAgentsUrl = `${agentstoreUrl}/yours`;

export const getAgentstoreSearchUrl = (query?: string): string =>
  query
    ? `${agentstoreUrl}/search?q=${encodeURIComponent(query)}`
    : `${agentstoreUrl}/search`;

export const getAssetUrl = (path: string): string =>
  `/app/assets/agentstore/${path}`;

export interface AgentstoreCategory {
  id: AgentstoreCategoryId;
  label: string;
  /** Ends "Make your AI great at". */
  skill: string;
  /** What someone comes here to do. */
  promise: string;
}

export const agentstoreCategories: AgentstoreCategory[] = [
  {
    id: 'games',
    label: 'Games',
    skill: 'making games',
    promise: 'Make a game, even if you can’t draw or code',
  },
  {
    id: 'marketing',
    label: 'Marketing',
    skill: 'marketing',
    promise: 'Get people to find it and buy it',
  },
  {
    id: 'video',
    label: 'Video & audio',
    skill: 'video & audio',
    promise: 'Make videos without learning to edit',
  },
  {
    id: 'apps',
    label: 'Apps & websites',
    skill: 'apps & websites',
    promise: 'Build an app without reading the code',
  },
  {
    id: 'engineering',
    label: 'Engineering',
    skill: 'engineering',
    promise: 'Ship more code and break less of it',
  },
  {
    id: 'design',
    label: 'Design',
    skill: 'design',
    promise: 'Make it look like a designer did it',
  },
  {
    id: 'product',
    label: 'Product',
    skill: 'product',
    promise: 'Know what to build before you build it',
  },
];

export const getAgentstoreCategory = (
  id: string,
): AgentstoreCategory | undefined =>
  agentstoreCategories.find((category) => category.id === id);

/** The average shows once this many people rated it. */
export const MIN_RATINGS_FOR_SCORE = 20;

export interface AgentstoreCreator {
  id: string;
  name: string;
  image: string;
  permalink: string;
  about?: string;
  type: ContentPreferenceType.User | ContentPreferenceType.Source;
}

export const getAgentCreator = ({
  author,
  source,
}: Pick<AgentstoreAgent, 'author' | 'source'>): AgentstoreCreator => {
  if (source) {
    return {
      ...source,
      id: source.id ?? '',
      about: source.description ?? undefined,
      type: ContentPreferenceType.Source,
    };
  }

  return {
    id: author?.id ?? '',
    name: author?.name ?? 'daily.dev',
    image: author?.image ?? '',
    permalink: author?.permalink ?? webappUrl,
    about: author?.bio,
    type: ContentPreferenceType.User,
  };
};

/** Everyone who made one of these, in the Agents' own order. */
export const getAgentCreators = (
  agents: AgentstoreAgent[],
): { creator: AgentstoreCreator; agents: AgentstoreAgent[] }[] => {
  const byCreator = new Map<
    string,
    { creator: AgentstoreCreator; agents: AgentstoreAgent[] }
  >();
  agents.forEach((agent) => {
    const creator = getAgentCreator(agent);
    const known = byCreator.get(creator.id);
    if (known) {
      known.agents.push(agent);
      return;
    }
    byCreator.set(creator.id, { creator, agents: [agent] });
  });

  return [...byCreator.values()];
};

const DEFAULT_TONE = '#2a1f6b';

/** The Agent's own color, taken from its picture, for the light around it. */
export const getAgentTone = ({
  color,
}: Pick<AgentstoreAgent, 'color'>): CSSProperties =>
  ({ '--agent-tone': color ?? DEFAULT_TONE }) as CSSProperties;

/** What a builder says once daily.dev is connected, in any coding agent. */
export const getSetupLine = ({ name }: Pick<AgentstoreAgent, 'name'>): string =>
  `Set up ${name} from daily.dev`;

export const getInviteUrl = (id: string): string =>
  `${agentstoreUrl}/invite/${id}`;

/** What a friend says to their own AI. Their name stays on their computer. */
export const getInviteLine = (id: string, friend?: string): string =>
  `Set this up for me: ${getInviteUrl(id)}${
    friend ? `#${encodeURIComponent(friend)}` : ''
  }`;

export const hasScore = ({
  ratings,
  rating,
}: Pick<AgentstoreAgent, 'ratings' | 'rating'>): boolean =>
  ratings >= MIN_RATINGS_FOR_SCORE && rating !== null;

/** Someone has an Agent once it gave them a first result. */
export const hasAgent = ({ install }: Pick<AgentstoreAgent, 'install'>) =>
  !!install?.firstResultAt;

/** Whether the post links to the Agent or calls it by its name. */
export const isPostAboutAgent = (
  post: Pick<Post, 'title' | 'summary' | 'content' | 'permalink'>,
  { id, name }: Pick<AgentstoreAgent, 'id' | 'name'>,
): boolean => {
  const text = [post.title, post.summary, post.content, post.permalink]
    .filter(Boolean)
    .join('\n');
  const [link, word] = [`/agents/${id}`, name].map((value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  );

  return new RegExp(`(?:${link}|(?:^|[^\\w-])${word})(?![\\w-])`).test(text);
};

/** Where on daily.dev an Agent was seen, for analytics. */
export type AgentstorePlace =
  | 'home poster'
  | 'home new'
  | 'home top rated'
  | 'category'
  | 'category related'
  | 'search'
  | 'agent page'
  | 'agent creator'
  | 'agent related'
  | 'creator link'
  | 'yours'
  | 'feed'
  | 'post'
  | 'post creator'
  | 'profile'
  | 'company page';
