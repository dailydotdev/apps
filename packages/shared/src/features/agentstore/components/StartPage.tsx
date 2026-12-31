import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import { useLogContext } from '../../../contexts/LogContext';
import { LogEvent } from '../../../lib/log';
import { agentstoreTile } from '../../../styles/custom';
import { chatApps, comingSoonApps, getStartMessage } from '../chatApps';
import { useClaudeApp } from '../hooks/useClaudeApp';
import { AddToClaude } from './AddToClaude';
import { AgentstoreStage } from './AgentstoreStage';
import { AppButton } from './AppButton';
import { ClaudeWebsiteLink } from './ClaudeWebsiteLink';

/** Opens a chat that starts the onboarding by itself. */
const StartButtons = ({ invite }: { invite?: string }): ReactElement => {
  const { logEvent } = useLogContext();
  const { openInApp, websiteUrl } = useClaudeApp();

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div className="flex flex-col gap-3">
        {chatApps.map((app) => (
          <AppButton
            key={app.id}
            app={app}
            href={app.getUrl(getStartMessage(invite))}
            onClick={(event) => {
              logEvent({
                event_name: LogEvent.StartAgentstore,
                target_id: app.id,
                extra: JSON.stringify({ invite_id: invite }),
              });
              openInApp(event);
            }}
          >
            Start in {app.name}
          </AppButton>
        ))}
      </div>
      {websiteUrl && <ClaudeWebsiteLink url={websiteUrl} />}
      <section className="flex flex-col items-center gap-3 tablet:flex-row tablet:gap-5">
        <h2 className="text-text-tertiary typo-footnote">Coming soon</h2>
        <ul className="flex gap-6 tablet:gap-5">
          {comingSoonApps.map(({ name, logo }) => (
            <li
              key={name}
              className="flex flex-col items-center gap-1.5 tablet:flex-row tablet:gap-2"
            >
              <span
                style={{ background: agentstoreTile }}
                className="flex size-10 items-center justify-center rounded-12 border border-border-subtlest-tertiary tablet:size-8 tablet:rounded-10"
              >
                <img src={logo} alt="" className="size-6 tablet:size-5" />
              </span>
              <span className="text-text-tertiary typo-caption1 tablet:typo-footnote">
                {name}
              </span>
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
