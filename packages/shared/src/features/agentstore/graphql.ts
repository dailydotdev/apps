import { gql } from 'graphql-request';
import type { Author } from '../../graphql/comments';
import { gqlClient } from '../../graphql/common';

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
