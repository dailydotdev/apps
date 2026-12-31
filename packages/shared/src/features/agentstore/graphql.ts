import { gql } from 'graphql-request';
import type { Author } from '../../graphql/comments';
import { gqlClient } from '../../graphql/common';
import type { LoggedUser } from '../../lib/user';
import { generateQueryKey, RequestKey, StaleTime } from '../../lib/query';

export type AgentstoreInviteSender = Pick<Author, 'name'>;

const AGENTSTORE_INVITE_SENDER_QUERY = gql`
  query AgentstoreInviteSender($id: ID!) {
    agentstoreInviteSender(id: $id) {
      name
    }
  }
`;

export const getAgentstoreInviteSender = async (
  id: string,
): Promise<AgentstoreInviteSender> => {
  const { agentstoreInviteSender } = await gqlClient.request<{
    agentstoreInviteSender: AgentstoreInviteSender;
  }>(AGENTSTORE_INVITE_SENDER_QUERY, { id });
  return agentstoreInviteSender;
};

export interface AgentstoreAgent {
  id: string;
  name: string;
  image: string;
}

export const AGENTSTORE_AGENTS_QUERY = gql`
  query AgentstoreAgents {
    agentstoreAgents {
      id
      name
      image
    }
  }
`;

export const agentstoreAgentsQueryOptions = () => ({
  queryKey: generateQueryKey(RequestKey.AgentstoreAgents),
  queryFn: async (): Promise<AgentstoreAgent[]> => {
    const { agentstoreAgents } = await gqlClient.request<{
      agentstoreAgents: AgentstoreAgent[];
    }>(AGENTSTORE_AGENTS_QUERY);
    return agentstoreAgents;
  },
  staleTime: StaleTime.OneHour,
});

export interface AgentstoreAgentDetails extends AgentstoreAgent {
  promise: string;
  outcomes: { ask: string; get: string }[];
}

const AGENTSTORE_AGENT_QUERY = gql`
  query AgentstoreAgent($id: ID!) {
    agentstoreAgent(id: $id) {
      id
      name
      image
      promise
      outcomes {
        ask
        get
      }
    }
  }
`;

export const getAgentstoreAgent = async (
  id: string,
): Promise<AgentstoreAgentDetails> => {
  const { agentstoreAgent } = await gqlClient.request<{
    agentstoreAgent: AgentstoreAgentDetails;
  }>(AGENTSTORE_AGENT_QUERY, { id });
  return agentstoreAgent;
};

export type AgentstoreSubmissionStatus =
  | 'draft'
  | 'review'
  | 'needs_changes'
  | 'live'
  | 'rejected'
  | 'paused';

export interface AgentstoreSubmission extends AgentstoreAgent {
  status: AgentstoreSubmissionStatus;
  /** Also while an update waits. */
  isLive: boolean;
  title: string;
  note: string | null;
  text: string;
  /** The latest first. */
  history: { status: AgentstoreSubmissionStatus; createdAt: string }[];
}

export const AGENTSTORE_SUBMISSIONS_QUERY = gql`
  query AgentstoreSubmissions {
    agentstoreSubmissions {
      id
      name
      image
      status
      isLive
      title
      note
      text
      history {
        status
        createdAt
      }
    }
  }
`;

export const agentstoreSubmissionsQueryOptions = (
  user?: Pick<LoggedUser, 'id'>,
) => ({
  queryKey: generateQueryKey(RequestKey.AgentstoreSubmissions, user),
  queryFn: async (): Promise<AgentstoreSubmission[]> => {
    const { agentstoreSubmissions } = await gqlClient.request<{
      agentstoreSubmissions: AgentstoreSubmission[];
    }>(AGENTSTORE_SUBMISSIONS_QUERY);
    return agentstoreSubmissions;
  },
  enabled: !!user,
});
