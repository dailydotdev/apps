import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { ButtonSize } from '../../../components/buttons/Button';
import { AgentstoreProvider } from '../AgentstoreContext';
import type { AgentstoreAgent } from '../graphql';
import { getAgentCreator } from '../lib';
import { AgentCard } from './AgentCard';
import { Cover } from './Cover';
import { CreatorAvatar } from './CreatorAvatar';
import { GetButton } from './GetButton';
import { Score } from './Rating';

const Card = ({
  agent,
  position,
  coverClassName,
}: {
  agent: AgentstoreAgent;
  position: number;
  coverClassName: string;
}): ReactElement => {
  const creator = getAgentCreator(agent);

  return (
    <AgentstoreProvider>
      <AgentCard
        agent={agent}
        place="feed"
        position={position}
        className="flex min-h-card flex-col overflow-hidden rounded-16 border border-border-subtlest-tertiary bg-background-subtle hover:border-border-subtlest-secondary"
      >
        <span className={classNames('relative w-full', coverClassName)}>
          <Cover
            agent={agent}
            width={720}
            className="absolute inset-0 size-full"
          />
        </span>
        <span className="flex flex-col gap-3 p-4">
          <strong className="typo-title3">{agent.promise}</strong>
          <span className="flex items-center gap-2 text-text-tertiary typo-footnote">
            <CreatorAvatar creator={creator} size="xs" />
            <span className="min-w-0 shrink truncate">{creator.name}</span>
            <Score agent={agent} className="ml-auto shrink-0" />
          </span>
        </span>
        <span className="relative z-2 px-4 pb-4">
          <GetButton
            agent={agent}
            place="feed"
            size={ButtonSize.Medium}
            isWide
            className="w-full"
          />
        </span>
      </AgentCard>
    </AgentstoreProvider>
  );
};

/** An Agent between the posts: what you get from it, and one button. */
export const AgentFeedCard = ({
  agent,
  position,
  isList,
}: {
  agent: AgentstoreAgent;
  position: number;
  isList: boolean;
}): ReactElement =>
  isList ? (
    <div className="w-full border-t border-border-subtlest-tertiary p-4">
      <Card agent={agent} position={position} coverClassName="aspect-[4/3]" />
    </div>
  ) : (
    <Card agent={agent} position={position} coverClassName="flex-1" />
  );
