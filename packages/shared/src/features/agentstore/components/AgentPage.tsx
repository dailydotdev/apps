import type { ReactElement } from 'react';
import React from 'react';
import useLogEventOnce from '../../../hooks/log/useLogEventOnce';
import { useLogContext } from '../../../contexts/LogContext';
import { LogEvent } from '../../../lib/log';
import { agentstoreTile } from '../../../styles/custom';
import { chatApps } from '../chatApps';
import type { AgentstoreAgentDetails } from '../graphql';
import { agentstorePath } from '../paths';
import { AgentPicture } from './AgentPicture';
import { AgentstoreStage } from './AgentstoreStage';
import { AppButton } from './AppButton';

/** What one Agent does, for everyone who gets its link. */
export const AgentPage = ({
  agent,
}: {
  agent: AgentstoreAgentDetails;
}): ReactElement => {
  const { logEvent } = useLogContext();
  const { id, name, promise, outcomes } = agent;

  useLogEventOnce(() => ({
    event_name: LogEvent.ViewAgentstoreAgent,
    target_id: id,
  }));

  return (
    <AgentstoreStage
      title={name}
      top={
        <AgentPicture
          agent={agent}
          className="size-36 typo-mega1 tablet:size-48"
        />
      }
    >
      <p className="max-w-[40rem] text-balance text-center text-text-secondary typo-body tablet:typo-title3">
        {promise}
      </p>
      {chatApps.map((app) => (
        <AppButton
          key={app.id}
          app={app}
          href={`${agentstorePath}?add=${app.id}&agents=${id}`}
          onClick={() =>
            logEvent({
              event_name: LogEvent.StartAgentstore,
              target_id: app.id,
              extra: JSON.stringify({ agent_id: id }),
            })
          }
        >
          Start in {app.name}
        </AppButton>
      ))}
      <section className="flex w-full max-w-[56rem] flex-col gap-4 pb-6 pt-4 tablet:gap-6 tablet:pb-12">
        <h2 className="text-center font-bold typo-title3 tablet:typo-title2">
          What you can ask
        </h2>
        <ul className="grid gap-3 tablet:grid-cols-2">
          {outcomes.map(({ ask, get }) => (
            <li
              key={ask}
              style={{ background: agentstoreTile }}
              className="flex flex-col gap-1 rounded-16 p-4 tablet:p-5 tablet:last:odd:col-span-2"
            >
              <h3 className="font-bold typo-callout tablet:typo-body">{ask}</h3>
              <p className="text-text-secondary typo-callout">{get}</p>
            </li>
          ))}
        </ul>
      </section>
    </AgentstoreStage>
  );
};
