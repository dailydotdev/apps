import { useQuery } from '@tanstack/react-query';
import { useAuthContext } from '../../../contexts/AuthContext';
import type { AgentstoreAgent } from '../graphql';
import { agentstoreCreatorAgentsQueryOptions } from '../graphql';
import { useAgentstoreEnabled } from './useAgentstoreEnabled';

/** The Agents a person or a company made, and how many builders they helped. */
export const useCreatorAgents = (
  creatorId: string | undefined,
): { agents: AgentstoreAgent[]; helped: number } => {
  const { user } = useAuthContext();
  const isEnabled = useAgentstoreEnabled();
  const { data } = useQuery({
    ...agentstoreCreatorAgentsQueryOptions(user, creatorId ?? ''),
    enabled: isEnabled && !!creatorId,
  });
  const agents = isEnabled ? (data ?? []) : [];

  return {
    agents,
    helped: agents.reduce((sum, agent) => sum + agent.helped, 0),
  };
};
