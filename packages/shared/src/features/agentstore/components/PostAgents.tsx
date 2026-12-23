import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { ButtonSize } from '../../../components/buttons/Button';
import { AgentstoreProvider } from '../AgentstoreContext';
import type { AgentstoreAgent } from '../graphql';
import { AgentCard, AgentRow } from './AgentCard';
import { Cover } from './Cover';
import { GetButton } from './GetButton';
import { Score } from './Rating';

/** Beside a post: the Agents that do what it talks about. */
export const RelatedAgents = ({
  agents,
}: {
  agents: AgentstoreAgent[];
}): ReactElement => (
  <AgentstoreProvider>
    <section className="flex flex-col rounded-16 border border-border-subtlest-tertiary p-3">
      <h2 className="py-1 font-bold typo-callout">Do this yourself</h2>
      {agents.map((agent, index) => (
        <AgentRow
          key={agent.id}
          agent={agent}
          place="post"
          position={index}
          isNarrow
        />
      ))}
    </section>
  </AgentstoreProvider>
);

/** Under a creator's post about their own Agent. */
export const PostCreatorAgent = ({
  agent,
  className,
}: {
  agent: AgentstoreAgent;
  className?: string;
}): ReactElement => (
  <AgentstoreProvider>
    <AgentCard
      agent={agent}
      place="post creator"
      className={classNames(
        'flex items-center gap-4 overflow-hidden rounded-16 border border-border-subtlest-tertiary pr-4',
        className,
      )}
    >
      <Cover
        agent={agent}
        width={320}
        className="h-24 w-24 shrink-0 tablet:w-32"
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <strong className="typo-callout tablet:typo-title3">
          {agent.promise}
        </strong>
        <span className="flex gap-2 text-text-tertiary typo-footnote">
          {agent.name}
          <Score agent={agent} />
        </span>
      </span>
      <span className="relative z-2">
        <GetButton
          agent={agent}
          place="post creator"
          size={ButtonSize.Medium}
        />
      </span>
    </AgentCard>
  </AgentstoreProvider>
);
