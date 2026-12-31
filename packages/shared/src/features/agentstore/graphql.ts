import { gql } from 'graphql-request';
import type { Author } from '../../graphql/comments';
import { gqlClient } from '../../graphql/common';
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
