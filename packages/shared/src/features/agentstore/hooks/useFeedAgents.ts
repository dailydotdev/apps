import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthContext } from '../../../contexts/AuthContext';
import { oneDay } from '../../../lib/dateFormat';
import type { AgentstoreAgent } from '../graphql';
import { agentstoreAgentsQueryOptions } from '../graphql';
import { hasAgent } from '../lib';
import { useAgentstoreEnabled } from './useAgentstoreEnabled';

/** Where the cards go: in the first rows of the feed, away from its ad. */
const FEED_AGENT_INDEXES = [3, 9];

export interface FeedAgent {
  agent: AgentstoreAgent;
  index: number;
}

/** Agents to show between the posts, other ones every day. */
export const useFeedAgents = (shouldShow: boolean): FeedAgent[] | undefined => {
  const { user } = useAuthContext();
  const isEnabled = useAgentstoreEnabled(shouldShow);
  const { data } = useQuery({
    ...agentstoreAgentsQueryOptions(user),
    enabled: isEnabled,
  });

  return useMemo(() => {
    const agents = data?.filter(
      (agent) =>
        !hasAgent(agent) && agent.stage !== 'fix' && agent.stage !== 'retired',
    );

    if (!isEnabled || !agents?.length) {
      return undefined;
    }

    const today = Math.floor(Date.now() / (oneDay * 1000));

    return FEED_AGENT_INDEXES.slice(0, agents.length).map((index, slot) => ({
      agent: agents[(today * FEED_AGENT_INDEXES.length + slot) % agents.length],
      index,
    }));
  }, [data, isEnabled]);
};
