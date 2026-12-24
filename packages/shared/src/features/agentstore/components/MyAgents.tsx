import type { ReactElement } from 'react';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useAgentstoreContext } from '../AgentstoreContext';
import type { MyAgentstoreAgent } from '../graphql';
import {
  agentstoreAgentsQueryOptions,
  myAgentstoreAgentsQueryOptions,
} from '../graphql';
import { getAgentCreator, hasAgent } from '../lib';
import { AgentCard, AgentTile } from './AgentCard';
import { AgentstoreHeader } from './AgentstoreHeader';
import { CreatorAvatar } from './CreatorAvatar';
import { StarsInput } from './Rating';
import { Stage } from './Stage';
import { ToolMark } from './ToolMark';

const FIRST_PICKS = 3;
const nameList = new Intl.ListFormat('en');

/** People name their Agents, one name per project. */
const UserNames = ({ names }: { names: string[] }): ReactElement => (
  <span className="min-w-0 flex-1 break-words">
    You call it {nameList.format(names)}
  </span>
);

const MineRow = ({
  agent,
  position,
}: {
  agent: MyAgentstoreAgent;
  position: number;
}): ReactElement => {
  const { rateAgent } = useAgentstoreContext();

  return (
    <AgentCard
      agent={agent}
      place="yours"
      position={position}
      className="flex items-center gap-4 rounded-16 py-3"
    >
      <CreatorAvatar creator={getAgentCreator(agent)} size="lg" />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <strong className="truncate typo-callout tablet:typo-title3">
          {agent.name}
        </strong>
        <span className="flex items-center gap-2 text-text-tertiary typo-footnote">
          {agent.install && <ToolMark id={agent.install.tool} size="xs" />}
          {agent.userNames?.length ? (
            <UserNames names={agent.userNames} />
          ) : (
            <span className="min-w-0 flex-1 truncate">
              {agent.current.prompts[0]}
            </span>
          )}
        </span>
      </span>
      <span className="relative z-2">
        <StarsInput
          value={agent.userRating?.stars ?? 0}
          onRate={(stars) => rateAgent(agent, stars)}
        />
      </span>
    </AgentCard>
  );
};

/** Setup stopped halfway: the row is the way back in. */
const Unfinished = ({ agent }: { agent: MyAgentstoreAgent }): ReactElement => {
  const { getAgent } = useAgentstoreContext();
  const need =
    !agent.install?.servicesConnectedAt &&
    agent.current.needs.find(({ cost }) => cost !== 'Free');

  return (
    <article className="flex items-center gap-4 rounded-16 bg-surface-float p-4">
      <CreatorAvatar creator={getAgentCreator(agent)} size="lg" />
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <strong className="typo-callout tablet:typo-title3">
          Finish setting up {agent.name}
        </strong>
        {!!agent.userNames?.length && (
          <span className="flex text-text-tertiary typo-footnote">
            <UserNames names={agent.userNames} />
          </span>
        )}
        {need && (
          <span className="text-text-tertiary typo-footnote">
            Still needed: {need.name}, {need.cost}
          </span>
        )}
      </span>
      <Button
        type="button"
        size={ButtonSize.Medium}
        variant={ButtonVariant.Primary}
        onClick={() => getAgent(agent, 'yours')}
      >
        Finish
      </Button>
    </article>
  );
};

/** Nothing here yet: jobs people often start with. */
const FirstPick = (): ReactElement => {
  const { user } = useAuthContext();
  const { data: agents = [] } = useQuery(agentstoreAgentsQueryOptions(user));

  return (
    <Stage scene="start" show="big" className="w-full flex-1">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-10 px-4 pb-16 pt-40 tablet:px-6 laptop:pt-0">
        <h1 className="flex items-center text-center font-black typo-title1 [text-wrap:balance] tablet:typo-mega1 laptop:h-56 laptop:max-w-lg laptopL:h-80 laptopL:max-w-2xl laptopL:typo-giga3">
          What do you want to get done first?
        </h1>
        <div className="flex w-full flex-wrap justify-center gap-6">
          {agents.slice(0, FIRST_PICKS).map((agent, index) => (
            <AgentTile
              key={agent.id}
              agent={agent}
              place="yours"
              position={index}
              className="w-full tablet:w-[calc((100%-3rem)/3)]"
            />
          ))}
        </div>
      </div>
    </Stage>
  );
};

export const MyAgents = (): ReactElement => {
  const { user } = useAuthContext();
  const { data: agents } = useQuery(myAgentstoreAgentsQueryOptions(user));

  return (
    <>
      <AgentstoreHeader active="yours" />
      {agents?.length === 0 && <FirstPick />}
      {!!agents?.length && (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 pb-16 pt-4 tablet:px-6 tablet:pt-8">
          {agents
            .filter((agent) => !hasAgent(agent))
            .map((agent) => (
              <Unfinished key={agent.id} agent={agent} />
            ))}
          <section className="flex flex-col">
            {agents.filter(hasAgent).map((agent, index) => (
              <MineRow key={agent.id} agent={agent} position={index} />
            ))}
          </section>
        </div>
      )}
    </>
  );
};
