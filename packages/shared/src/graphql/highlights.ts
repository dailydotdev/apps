import { gql } from 'graphql-request';
import { gqlClient } from './common';
import type { Connection } from './common';
import type { PostHighlightSignificance } from './types';
import type { Source } from './sources';
import type { Post } from './posts';
import { ONE_MINUTE } from '../lib/time';

export interface PostHighlight {
  id: string;
  channel: string;
  headline: string;
  highlightedAt: string;
  post: {
    id: string;
    commentsPermalink: string;
  };
}

type HighlightFeedSource = Pick<Source, 'name' | 'image'>;

export interface PostHighlightFeed {
  id: string;
  channel: string;
  headline: string;
  highlightedAt: string;
  significance?: string | null;
  post: {
    id: string;
    slug?: string;
    type: string;
    commentsPermalink: string;
    title?: string;
    summary?: string;
    domain?: string;
    source?: HighlightFeedSource & Pick<Source, 'id'>;
    sharedPost?: {
      title?: string;
      summary?: string;
      domain?: string;
      source?: HighlightFeedSource;
    };
  };
}

export interface MajorHeadlinesData {
  majorHeadlines: Connection<PostHighlight>;
}

export const HIGHLIGHTS_PAGE_QUERY_KEY = ['highlights-page'];

type HighlightIdentity = Pick<PostHighlight, 'id'>;

export const getHighlightIds = (highlights: HighlightIdentity[]): string[] =>
  highlights.map(({ id }) => id);

export const getHighlightIdsKey = (highlights: HighlightIdentity[]): string =>
  getHighlightIds(highlights).join('-');

export const POST_HIGHLIGHT_FRAGMENT = gql`
  fragment PostHighlightCard on PostHighlight {
    id
    channel
    headline
    highlightedAt
    post {
      id
      commentsPermalink
    }
  }
`;

export const POST_HIGHLIGHTS_QUERY = gql`
  query PostHighlights($channel: String!) {
    postHighlights(channel: $channel) {
      ...PostHighlightCard
    }
  }
  ${POST_HIGHLIGHT_FRAGMENT}
`;

export const MAJOR_HEADLINES_QUERY = gql`
  query MajorHeadlines($first: Int, $after: String) {
    majorHeadlines(first: $first, after: $after) {
      pageInfo {
        endCursor
        hasNextPage
      }
      edges {
        node {
          ...PostHighlightCard
        }
      }
    }
  }
  ${POST_HIGHLIGHT_FRAGMENT}
`;

export const MAJOR_HEADLINES_MAX_FIRST = 50;

export const majorHeadlinesQueryOptions = ({
  first = MAJOR_HEADLINES_MAX_FIRST,
  after,
}: {
  first?: number;
  after?: string;
}) => ({
  queryKey: ['major-headlines', first, after ?? ''],
  queryFn: () =>
    gqlClient.request<MajorHeadlinesData>(MAJOR_HEADLINES_QUERY, {
      first,
      after,
    }),
  staleTime: ONE_MINUTE,
});

export const POST_HIGHLIGHT_FEED_FRAGMENT = gql`
  fragment PostHighlightFeedCard on PostHighlight {
    id
    channel
    headline
    highlightedAt
    significance
    post {
      id
      slug
      type
      commentsPermalink
      title
      summary
      domain
      source {
        id
        name
        image
      }
      sharedPost {
        title
        summary
        domain
        source {
          name
          image
        }
      }
    }
  }
`;

export interface PostHighlightsFeedData {
  postHighlights: PostHighlightFeed[];
}

export const getChannelHighlightsFeedQueryKey = (channel: string) => [
  'channel-highlights-feed',
  channel,
];

export const POST_HIGHLIGHTS_FEED_QUERY = gql`
  query PostHighlightsFeed($channel: String!) {
    postHighlights(channel: $channel) {
      ...PostHighlightFeedCard
    }
  }
  ${POST_HIGHLIGHT_FEED_FRAGMENT}
`;

interface PostHighlightsFeedPageData {
  postHighlightsFeed: Connection<PostHighlightFeed>;
}

const POST_HIGHLIGHTS_FEED_PAGE_QUERY = gql`
  query PostHighlightsFeedPage(
    $channel: String
    $significance: [String!]
    $first: Int
    $after: String
  ) {
    postHighlightsFeed(
      channel: $channel
      significance: $significance
      first: $first
      after: $after
    ) {
      pageInfo {
        endCursor
        hasNextPage
      }
      edges {
        node {
          ...PostHighlightFeedCard
        }
      }
    }
  }
  ${POST_HIGHLIGHT_FEED_FRAGMENT}
`;

export const postHighlightsFeedQueryOptions = ({
  channel,
  significance,
  first = MAJOR_HEADLINES_MAX_FIRST,
  after,
}: {
  channel?: string;
  significance?: PostHighlightSignificance[];
  first?: number;
  after?: string;
} = {}) => ({
  queryKey: [
    'post-highlights-feed',
    channel ?? '',
    [...(significance ?? [])].sort().join(','),
    first,
    after ?? '',
  ],
  queryFn: () =>
    gqlClient.request<PostHighlightsFeedPageData>(
      POST_HIGHLIGHTS_FEED_PAGE_QUERY,
      {
        channel: channel ?? null,
        significance: significance ?? null,
        first,
        after,
      },
    ),
  staleTime: ONE_MINUTE,
});

export interface ChannelDigestConfiguration {
  frequency: string;
  source?: {
    id: string;
    name: string;
    image: string;
    handle: string;
    permalink: string;
  };
}

export interface ChannelConfiguration {
  channel: string;
  displayName: string;
  color: string;
  digest?: ChannelDigestConfiguration | null;
}

export interface HighlightsPageData {
  majorHeadlines: Connection<PostHighlightFeed>;
  channelConfigurations: ChannelConfiguration[];
}

export const HIGHLIGHTS_PAGE_QUERY = gql`
  query HighlightsPage($first: Int, $after: String) {
    majorHeadlines(first: $first, after: $after) {
      pageInfo {
        endCursor
        hasNextPage
      }
      edges {
        node {
          ...PostHighlightFeedCard
        }
      }
    }
    channelConfigurations {
      channel
      displayName
      digest {
        frequency
        source {
          id
          name
          image
          handle
          permalink
        }
      }
    }
  }
  ${POST_HIGHLIGHT_FEED_FRAGMENT}
`;

export interface ChannelConfigurationsData {
  channelConfigurations: ChannelConfiguration[];
}

export const CHANNEL_CONFIGURATIONS_QUERY_KEY = ['channel-configurations'];

export const CHANNEL_CONFIGURATIONS_QUERY = gql`
  query ChannelConfigurations {
    channelConfigurations {
      channel
      displayName
      color
      digest {
        frequency
        source {
          id
          name
          image
          handle
          permalink
        }
      }
    }
  }
`;

export const channelConfigurationsQueryOptions = () => ({
  queryKey: CHANNEL_CONFIGURATIONS_QUERY_KEY,
  queryFn: () =>
    gqlClient.request<ChannelConfigurationsData>(CHANNEL_CONFIGURATIONS_QUERY),
  staleTime: ONE_MINUTE,
});

export const highlightsPageQueryOptions = ({
  first = MAJOR_HEADLINES_MAX_FIRST,
  after,
}: {
  first?: number;
  after?: string;
} = {}) => ({
  queryKey: HIGHLIGHTS_PAGE_QUERY_KEY,
  queryFn: () =>
    gqlClient.request<HighlightsPageData>(HIGHLIGHTS_PAGE_QUERY, {
      first,
      after,
    }),
  staleTime: ONE_MINUTE,
});

export const channelHighlightsFeedQueryOptions = (channel: string) => ({
  queryKey: getChannelHighlightsFeedQueryKey(channel),
  queryFn: () =>
    gqlClient.request<PostHighlightsFeedData>(POST_HIGHLIGHTS_FEED_QUERY, {
      channel,
    }),
  staleTime: ONE_MINUTE,
});

export interface FilmHighlight extends Omit<PostHighlightFeed, 'post'> {
  post: Post;
}

export interface HighlightsFilmData {
  postHighlightsFeed: Connection<FilmHighlight>;
}

const HIGHLIGHTS_FILM_QUERY = gql`
  query HighlightsFilm(
    $channel: String
    $significance: [String!]
    $first: Int
  ) {
    postHighlightsFeed(
      channel: $channel
      significance: $significance
      first: $first
    ) {
      pageInfo {
        endCursor
        hasNextPage
      }
      edges {
        node {
          id
          channel
          headline
          highlightedAt
          significance
          post {
            ...FilmPost
            slug
            permalink
            commentsPermalink
            createdAt
            readTime
            tags
            numUpvotes
            numComments
            commented
            bookmarked
            userState {
              vote
            }
            sharedPost {
              ...FilmPost
            }
          }
        }
      }
    }
  }
  fragment FilmPost on Post {
    id
    type
    title
    image
    summary
    source {
      id
      name
      image
      type
    }
    film {
      shortTitle
      picture
      focusX
      focusY
      hasBand
      isLight
      image
      figure
      act
    }
  }
`;

/** A day of a busy channel, and the days before it. */
const HIGHLIGHTS_FILM_FIRST = 36;

export const highlightsFilmQueryOptions = ({
  channel,
  significance,
  userId,
}: {
  channel?: string;
  significance?: PostHighlightSignificance[];
  /** Votes and bookmarks are the reader's own. */
  userId?: string;
}) => ({
  queryKey: [
    'highlights-film',
    userId ?? 'anonymous',
    channel ?? '',
    significance?.join(',') ?? '',
  ],
  queryFn: () =>
    gqlClient.request<HighlightsFilmData>(HIGHLIGHTS_FILM_QUERY, {
      channel: channel ?? null,
      significance: significance ?? null,
      first: HIGHLIGHTS_FILM_FIRST,
    }),
  staleTime: ONE_MINUTE,
});
