import type { ReactElement } from 'react';
import React from 'react';
import { AgentstoreProvider } from '../AgentstoreContext';
import type { AgentstoreAgent } from '../graphql';
import { AgentCard, AgentTile } from './AgentCard';
import { Thumb } from './Cover';
import { GetButton } from './GetButton';
import { Score } from './Rating';

/** What someone made, on their profile. */
export const ProfileAgents = ({
  agents,
}: {
  agents: AgentstoreAgent[];
}): ReactElement => (
  <AgentstoreProvider>
    <section className="flex flex-col gap-4 py-6">
      <h2 className="flex min-h-8 items-center font-bold typo-body">Agents</h2>
      <div className="grid grid-cols-1 gap-x-6 gap-y-8 tablet:grid-cols-2">
        {agents.map((agent, index) => (
          <AgentTile
            key={agent.id}
            agent={agent}
            place="profile"
            position={index}
            isOwn
          />
        ))}
      </div>
    </section>
  </AgentstoreProvider>
);

/** What a company made, on its page. */
export const CompanyAgents = ({
  agents,
}: {
  agents: AgentstoreAgent[];
}): ReactElement => (
  <AgentstoreProvider>
    <section className="flex flex-col gap-4 border-t border-border-subtlest-tertiary px-4 py-6 tablet:px-6">
      <h2 className="flex min-h-8 items-center font-bold typo-body">Agents</h2>
      <ul className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        {agents.map((agent, index) => (
          <li key={agent.id}>
            <AgentCard
              agent={agent}
              place="company page"
              position={index}
              className="flex h-full items-start gap-3 rounded-16 border border-border-subtlest-tertiary p-3 hover:border-border-subtlest-secondary"
            >
              <Thumb agent={agent} className="w-16 rounded-10" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <strong className="typo-callout">{agent.promise}</strong>
                <span className="flex items-center gap-2 text-text-tertiary typo-footnote">
                  <span className="min-w-0 shrink truncate">{agent.name}</span>
                  <Score agent={agent} />
                </span>
              </span>
              <span className="relative z-2">
                <GetButton agent={agent} place="company page" />
              </span>
            </AgentCard>
          </li>
        ))}
      </ul>
    </section>
  </AgentstoreProvider>
);
