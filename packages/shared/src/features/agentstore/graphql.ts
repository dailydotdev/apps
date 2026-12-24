import { gql } from 'graphql-request';
import type { Author } from '../../graphql/comments';
import type { Connection } from '../../graphql/common';
import { gqlClient } from '../../graphql/common';
import type { Source } from '../../graphql/sources';
import type { LoggedUser } from '../../lib/user';
import { generateQueryKey, RequestKey, StaleTime } from '../../lib/query';

export type AgentstoreCategoryId =
  | 'games'
  | 'marketing'
  | 'video'
  | 'apps'
  | 'engineering'
  | 'design'
  | 'product';

export type AgentstoreStage = 'new' | 'rated' | 'proven' | 'fix' | 'retired';

/** The coding agents that Agents work in today. */
export type AgentstoreTool = 'claude-code' | 'codex';

export interface AgentstoreNeed {
  name: string;
  cost: string;
}

export interface AgentstoreInstall {
  tool: AgentstoreTool;
  servicesConnectedAt: string | null;
  firstResultAt: string | null;
}

export interface AgentstoreUserRating {
  stars: number;
  text: string | null;
}

/** What a card shows. */
export interface AgentstoreAgent {
  id: string;
  name: string;
  promise: string;
  category: AgentstoreCategoryId;
  stage: AgentstoreStage;
  image: string;
  color: string | null;
  rating: number | null;
  ratings: number;
  helped: number;
  author: Pick<Author, 'id' | 'name' | 'image' | 'permalink' | 'bio'> | null;
  source: Pick<
    Source,
    'id' | 'name' | 'image' | 'permalink' | 'description'
  > | null;
  current: { prompts: string[]; needs: AgentstoreNeed[] };
  install: AgentstoreInstall | null;
}

export interface AgentstoreAgentDetails extends AgentstoreAgent {
  about: string;
  version: string;
  media: { type: 'image' | 'video'; url: string }[];
  ratingSplit: number[];
  current: AgentstoreAgent['current'] & {
    gets: string[];
    firstResult: string;
    minutes: number;
  };
  versions: { version: string; new: string | null; createdAt: string }[];
  userRating: AgentstoreUserRating | null;
}

export interface MyAgentstoreAgent extends AgentstoreAgent {
  /** What they call it, one name for each project where they named it. */
  userNames: string[] | null;
  userRating: AgentstoreUserRating | null;
}

export interface AgentstoreRating {
  user: Pick<Author, 'id' | 'name' | 'image' | 'permalink' | 'username'>;
  stars: number;
  text: string | null;
  createdAt: string;
}

export interface AgentstoreRequest {
  id: string;
  need: string;
  waiting: number;
  asked: boolean | null;
}

/** What a friend's page shows. Their name never reaches the server. */
export interface AgentstoreInvite {
  id: string;
  agent: Pick<
    AgentstoreAgentDetails,
    'id' | 'name' | 'promise' | 'about' | 'image' | 'color'
  > & { current: { needs: AgentstoreNeed[] } };
  sender: Pick<Author, 'name' | 'image'>;
}

export interface AgentstoreFile {
  name: string;
  text: string | null;
}

const AGENTSTORE_AGENT_FRAGMENT = gql`
  fragment AgentstoreAgentCard on AgentstoreAgent {
    id
    name
    promise
    category
    stage
    image
    color
    rating
    ratings
    helped
    author {
      id
      name
      image
      permalink
      bio
    }
    source {
      id
      name
      image
      permalink
      description
    }
    current {
      prompts
      needs {
        name
        cost
      }
    }
    install {
      tool
      servicesConnectedAt
      firstResultAt
    }
  }
`;

const AGENTSTORE_AGENTS_QUERY = gql`
  query AgentstoreAgents($query: String, $creatorId: ID) {
    agentstoreAgents(query: $query, creatorId: $creatorId) {
      ...AgentstoreAgentCard
    }
  }
  ${AGENTSTORE_AGENT_FRAGMENT}
`;

// What a link preview shows, for someone who isn't signed in.
const AGENTSTORE_PREVIEW_QUERY = gql`
  query AgentstorePreview($id: ID!) {
    agentstoreAgent(id: $id) {
      id
      name
      promise
      about
      image
      rating
      ratings
      helped
      author {
        name
        image
      }
      source {
        name
        image
      }
    }
  }
`;

const AGENTSTORE_OPEN_QUERY = gql`
  query AgentstoreOpen {
    agentstoreAgents(first: 1) {
      id
    }
  }
`;

const AGENTSTORE_POST_AGENTS_QUERY = gql`
  query AgentstorePostAgents(
    $postId: ID!
    $first: Int
    $authorId: ID
    $sourceId: ID
    $hasAuthor: Boolean!
    $hasSource: Boolean!
  ) {
    related: agentstoreAgents(postId: $postId, first: $first) {
      ...AgentstoreAgentCard
    }
    byAuthor: agentstoreAgents(creatorId: $authorId) @include(if: $hasAuthor) {
      ...AgentstoreAgentCard
    }
    bySource: agentstoreAgents(creatorId: $sourceId) @include(if: $hasSource) {
      ...AgentstoreAgentCard
    }
  }
  ${AGENTSTORE_AGENT_FRAGMENT}
`;

const AGENTSTORE_AGENT_QUERY = gql`
  query AgentstoreAgent($id: ID!) {
    agentstoreAgent(id: $id) {
      ...AgentstoreAgentCard
      about
      version
      media {
        type
        url
      }
      ratingSplit
      current {
        gets
        firstResult
        minutes
      }
      versions {
        version
        new
        createdAt
      }
      userRating {
        stars
        text
      }
    }
  }
  ${AGENTSTORE_AGENT_FRAGMENT}
`;

const AGENTSTORE_RATINGS_QUERY = gql`
  query AgentstoreRatings($id: ID!, $first: Int) {
    agentstoreRatings(id: $id, first: $first) {
      edges {
        node {
          stars
          text
          createdAt
          user {
            id
            name
            image
            permalink
            username
          }
        }
      }
    }
  }
`;

const AGENTSTORE_FILES_QUERY = gql`
  query AgentstoreAgentFiles($id: ID!) {
    agentstoreAgentFiles(id: $id) {
      name
      text
    }
  }
`;

const AGENTSTORE_REQUESTS_QUERY = gql`
  query AgentstoreRequests {
    agentstoreRequests {
      id
      need
      waiting
      asked
    }
  }
`;

const REQUEST_AGENTSTORE_AGENT_MUTATION = gql`
  mutation RequestAgentstoreAgent($need: String!) {
    requestAgentstoreAgent(need: $need) {
      _
    }
  }
`;

const JOIN_AGENTSTORE_REQUEST_MUTATION = gql`
  mutation JoinAgentstoreRequest($id: ID!) {
    joinAgentstoreRequest(id: $id) {
      _
    }
  }
`;

const LEAVE_AGENTSTORE_REQUEST_MUTATION = gql`
  mutation LeaveAgentstoreRequest($id: ID!) {
    leaveAgentstoreRequest(id: $id) {
      _
    }
  }
`;

const MY_AGENTSTORE_AGENTS_QUERY = gql`
  query MyAgentstoreAgents {
    myAgentstoreAgents {
      ...AgentstoreAgentCard
      userNames
      userRating {
        stars
        text
      }
    }
  }
  ${AGENTSTORE_AGENT_FRAGMENT}
`;

const AGENTSTORE_CONNECTED_TOOLS_QUERY = gql`
  query AgentstoreConnectedTools {
    agentstoreConnectedTools
  }
`;

const RATE_AGENTSTORE_AGENT_MUTATION = gql`
  mutation RateAgentstoreAgent($id: ID!, $stars: Int!, $text: String) {
    rateAgentstoreAgent(id: $id, stars: $stars, text: $text) {
      _
    }
  }
`;

const AGENTSTORE_INVITE_QUERY = gql`
  query AgentstoreInvite($id: ID!) {
    agentstoreInvite(id: $id) {
      id
      agent {
        id
        name
        promise
        about
        image
        color
        current {
          needs {
            name
            cost
          }
        }
      }
      sender {
        name
        image
      }
    }
  }
`;

const EMAIL_AGENTSTORE_INVITE_MUTATION = gql`
  mutation EmailAgentstoreInvite($id: ID!) {
    emailAgentstoreInvite(id: $id) {
      _
    }
  }
`;

type QueryUser = Pick<LoggedUser, 'id'> | undefined | null;

export const agentstoreKey = (user: QueryUser, ...parts: unknown[]) =>
  generateQueryKey(RequestKey.Agentstore, user ?? undefined, ...parts);

/** The whole store, the best first. Pages pick their own parts of it. */
export const agentstoreAgentsQueryOptions = (user: QueryUser) => ({
  queryKey: agentstoreKey(user, 'agents'),
  queryFn: async (): Promise<AgentstoreAgent[]> => {
    const { agentstoreAgents } = await gqlClient.request<{
      agentstoreAgents: AgentstoreAgent[];
    }>(AGENTSTORE_AGENTS_QUERY);
    return agentstoreAgents;
  },
  staleTime: StaleTime.Default,
});

export type AgentstorePreview = Pick<
  AgentstoreAgentDetails,
  | 'id'
  | 'name'
  | 'promise'
  | 'about'
  | 'image'
  | 'rating'
  | 'ratings'
  | 'helped'
  | 'author'
  | 'source'
>;

export const getAgentstorePreview = async (
  id: string,
): Promise<AgentstorePreview> => {
  const { agentstoreAgent } = await gqlClient.request<{
    agentstoreAgent: AgentstorePreview;
  }>(AGENTSTORE_PREVIEW_QUERY, { id });
  return agentstoreAgent;
};

/** Fails until the store is open to people who aren't signed in. */
export const checkAgentstoreOpen = (): Promise<unknown> =>
  gqlClient.request(AGENTSTORE_OPEN_QUERY);

export const agentstoreSearchQueryOptions = (
  user: QueryUser,
  query: string,
) => ({
  queryKey: agentstoreKey(user, 'search', query),
  queryFn: async (): Promise<AgentstoreAgent[]> => {
    const { agentstoreAgents } = await gqlClient.request<{
      agentstoreAgents: AgentstoreAgent[];
    }>(AGENTSTORE_AGENTS_QUERY, { query });
    return agentstoreAgents;
  },
  staleTime: StaleTime.Default,
  enabled: !!query,
});

export const agentstoreCreatorAgentsQueryOptions = (
  user: QueryUser,
  creatorId: string,
) => ({
  queryKey: agentstoreKey(user, 'creator', creatorId),
  queryFn: async (): Promise<AgentstoreAgent[]> => {
    const { agentstoreAgents } = await gqlClient.request<{
      agentstoreAgents: AgentstoreAgent[];
    }>(AGENTSTORE_AGENTS_QUERY, { creatorId });
    return agentstoreAgents;
  },
  staleTime: StaleTime.Default,
});

export interface AgentstorePostAgents {
  /** Agents that do what the post talks about. */
  related: AgentstoreAgent[];
  /** Agents made by whoever wrote the post. */
  own: AgentstoreAgent[];
}

/** How many Agents a post shows next to it. */
const POST_AGENTS_LIMIT = 3;

export const agentstorePostAgentsQueryOptions = (
  user: QueryUser,
  post: { id: string; authorId?: string; sourceId?: string },
) => ({
  queryKey: agentstoreKey(user, 'post', post.id, post.authorId, post.sourceId),
  queryFn: async (): Promise<AgentstorePostAgents> => {
    const { related, byAuthor, bySource } = await gqlClient.request<{
      related: AgentstoreAgent[];
      byAuthor?: AgentstoreAgent[];
      bySource?: AgentstoreAgent[];
    }>(AGENTSTORE_POST_AGENTS_QUERY, {
      postId: post.id,
      first: POST_AGENTS_LIMIT,
      authorId: post.authorId,
      sourceId: post.sourceId,
      hasAuthor: !!post.authorId,
      hasSource: !!post.sourceId,
    });
    return { related, own: [...(byAuthor ?? []), ...(bySource ?? [])] };
  },
  staleTime: StaleTime.Default,
});

export const agentstoreAgentQueryOptions = (user: QueryUser, id: string) => ({
  queryKey: agentstoreKey(user, 'agent', id),
  queryFn: async (): Promise<AgentstoreAgentDetails> => {
    const { agentstoreAgent } = await gqlClient.request<{
      agentstoreAgent: AgentstoreAgentDetails;
    }>(AGENTSTORE_AGENT_QUERY, { id });
    return agentstoreAgent;
  },
  staleTime: StaleTime.Default,
  enabled: !!id,
});

export const agentstoreRatingsQueryOptions = (user: QueryUser, id: string) => ({
  queryKey: agentstoreKey(user, 'ratings', id),
  queryFn: async (): Promise<AgentstoreRating[]> => {
    const { agentstoreRatings } = await gqlClient.request<{
      agentstoreRatings: Connection<AgentstoreRating>;
    }>(AGENTSTORE_RATINGS_QUERY, { id, first: 6 });
    return agentstoreRatings.edges.map(({ node }) => node);
  },
  staleTime: StaleTime.Default,
});

export const agentstoreFilesQueryOptions = (user: QueryUser, id: string) => ({
  queryKey: agentstoreKey(user, 'files', id),
  queryFn: async (): Promise<AgentstoreFile[]> => {
    const { agentstoreAgentFiles } = await gqlClient.request<{
      agentstoreAgentFiles: AgentstoreFile[];
    }>(AGENTSTORE_FILES_QUERY, { id });
    return agentstoreAgentFiles;
  },
  staleTime: StaleTime.OneHour,
});

export const agentstoreRequestsQueryOptions = (user: QueryUser) => ({
  queryKey: agentstoreKey(user, 'requests'),
  queryFn: async (): Promise<AgentstoreRequest[]> => {
    const { agentstoreRequests } = await gqlClient.request<{
      agentstoreRequests: AgentstoreRequest[];
    }>(AGENTSTORE_REQUESTS_QUERY);
    return agentstoreRequests;
  },
  staleTime: StaleTime.Default,
});

export const myAgentstoreAgentsQueryOptions = (user: QueryUser) => ({
  queryKey: agentstoreKey(user, 'mine'),
  queryFn: async (): Promise<MyAgentstoreAgent[]> => {
    const { myAgentstoreAgents } = await gqlClient.request<{
      myAgentstoreAgents: MyAgentstoreAgent[];
    }>(MY_AGENTSTORE_AGENTS_QUERY);
    return myAgentstoreAgents;
  },
  staleTime: StaleTime.Default,
});

export const agentstoreConnectedToolsQueryOptions = (user: QueryUser) => ({
  queryKey: agentstoreKey(user, 'connected'),
  queryFn: async (): Promise<string[]> => {
    const { agentstoreConnectedTools } = await gqlClient.request<{
      agentstoreConnectedTools: string[];
    }>(AGENTSTORE_CONNECTED_TOOLS_QUERY);
    return agentstoreConnectedTools;
  },
});

export const rateAgentstoreAgent = (variables: {
  id: string;
  stars: number;
  text?: string;
}): Promise<unknown> =>
  gqlClient.request(RATE_AGENTSTORE_AGENT_MUTATION, variables);

export const requestAgentstoreAgent = (need: string): Promise<unknown> =>
  gqlClient.request(REQUEST_AGENTSTORE_AGENT_MUTATION, { need });

export const joinAgentstoreRequest = (id: string): Promise<unknown> =>
  gqlClient.request(JOIN_AGENTSTORE_REQUEST_MUTATION, { id });

export const leaveAgentstoreRequest = (id: string): Promise<unknown> =>
  gqlClient.request(LEAVE_AGENTSTORE_REQUEST_MUTATION, { id });

export const getAgentstoreInvite = async (
  id: string,
): Promise<AgentstoreInvite> => {
  const { agentstoreInvite } = await gqlClient.request<{
    agentstoreInvite: AgentstoreInvite;
  }>(AGENTSTORE_INVITE_QUERY, { id });
  return agentstoreInvite;
};

export const emailAgentstoreInvite = (id: string): Promise<unknown> =>
  gqlClient.request(EMAIL_AGENTSTORE_INVITE_MUTATION, { id });
