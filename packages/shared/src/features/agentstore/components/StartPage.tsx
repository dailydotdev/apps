import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { useLogContext } from '../../../contexts/LogContext';
import { LogEvent } from '../../../lib/log';
import { AgentMark } from '../../squads/components/checkout/AgentMark';
import { chatApps, comingSoonApps, getStartMessage } from '../chatApps';
import { AddToClaude } from './AddToClaude';
import { AgentstoreStage } from './AgentstoreStage';

/** Opens a chat that starts the onboarding by itself. */
const StartButtons = ({ invite }: { invite?: string }): ReactElement => {
  const { logEvent } = useLogContext();

  return (
    <div className="flex w-full flex-col items-center gap-6 tablet:gap-10">
      <div className="flex w-full max-w-[22rem] flex-col gap-3 tablet:max-w-[34rem] tablet:flex-row">
        {chatApps.map(({ id, name, mark, getUrl }) => (
          <Button
            key={id}
            tag="a"
            href={getUrl(getStartMessage(invite))}
            size={ButtonSize.XLarge}
            variant={ButtonVariant.Primary}
            icon={
              <AgentMark
                mark={mark}
                className="size-7 rounded-8"
                glyphClassName="size-4"
              />
            }
            className="w-full tablet:flex-1"
            onClick={() =>
              logEvent({
                event_name: LogEvent.StartAgentstore,
                target_id: id,
                extra: JSON.stringify({ invite_id: invite }),
              })
            }
          >
            Start in {name}
          </Button>
        ))}
      </div>
      <section className="flex flex-col items-center gap-3">
        <h2 className="text-text-tertiary typo-footnote">Coming soon</h2>
        <ul className="flex gap-6">
          {comingSoonApps.map(({ name, logo }) => (
            <li key={name} className="flex flex-col items-center gap-1.5">
              <span className="flex size-10 items-center justify-center rounded-12 bg-white">
                <img src={logo} alt="" className="size-6" />
              </span>
              <span className="text-text-tertiary typo-caption1">{name}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};

export const StartPage = ({
  title,
  invite,
}: {
  title: ReactNode;
  invite?: string;
}): ReactElement => {
  const { query } = useRouter();

  // Where the guide sends people once they picked their Agents
  if (query.add === 'claude') {
    return <AddToClaude invite={invite} agents={query.agents} />;
  }

  return (
    <AgentstoreStage title={title}>
      <StartButtons invite={invite} />
    </AgentstoreStage>
  );
};
