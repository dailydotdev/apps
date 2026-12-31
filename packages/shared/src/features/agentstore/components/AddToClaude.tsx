import type { MouseEvent, ReactElement } from 'react';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { useLogContext } from '../../../contexts/LogContext';
import { LogEvent } from '../../../lib/log';
import {
  chatApps,
  claudeAddUrl,
  getSaveMessage,
  getStartMessage,
} from '../chatApps';
import { agentstoreAgentsQueryOptions } from '../graphql';
import { useClaudeApp } from '../hooks/useClaudeApp';
import { AgentstoreStage } from './AgentstoreStage';
import { AppButton } from './AppButton';
import { ClaudeWebsiteLink } from './ClaudeWebsiteLink';

const claude = chatApps.find(({ id }) => id === 'claude')!;

/** Only ids of Agents: this ends up in a message, and a link is easy to change. */
const getAgentIds = (agents: unknown): string | undefined =>
  String(agents ?? '').match(/^[a-z0-9-]{1,40}(,[a-z0-9-]{1,40}){0,9}$/)?.[0];

/** The Agents they picked, without any that don't exist. */
const PickedAgents = ({ ids }: { ids: string[] }): ReactElement => {
  const { data: agents, isPending } = useQuery(agentstoreAgentsQueryOptions());

  return (
    <ul className="flex flex-wrap justify-center gap-x-2 gap-y-4">
      {ids.map((id) => {
        const agent = agents?.find((item) => item.id === id);

        if (!agent && !isPending) {
          return null;
        }

        return (
          <li
            key={id}
            className="flex w-24 flex-col items-center gap-2 tablet:w-32"
          >
            <span className="size-20 overflow-hidden rounded-full bg-surface-float tablet:size-28">
              {agent && <img src={agent.image} alt="" className="size-full" />}
            </span>
            <span className="min-h-[1lh] text-center font-bold typo-footnote tablet:typo-callout">
              {agent?.name}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

/**
 * Claude's own window, filled in. People go back to the chat where they picked
 * their Agents, or open a new one if that chat can't find Agentstore.
 */
export const AddToClaude = ({
  invite,
  agents,
}: {
  invite?: string;
  agents?: string | string[];
}): ReactElement => {
  const picked = getAgentIds(agents);
  const { logEvent } = useLogContext();
  const { openInApp, websiteUrl } = useClaudeApp();
  const log = (event: LogEvent) =>
    logEvent({
      event_name: event,
      target_id: claude.id,
      extra: JSON.stringify({ invite_id: invite }),
    });

  return (
    <AgentstoreStage
      title={picked ? 'Add your Agents to Claude' : 'Add Agentstore to Claude'}
      top={picked && <PickedAgents ids={picked.split(',')} />}
    >
      <div className="flex w-full max-w-[22rem] flex-col items-center gap-4 tablet:max-w-[40rem] tablet:gap-6">
        <AppButton
          app={claude}
          href={claudeAddUrl}
          target="_blank"
          rel="noopener"
          onClick={(event) => {
            log(LogEvent.AddAgentstore);
            openInApp(event);
          }}
        >
          Add to Claude
        </AppButton>
        <p className="text-balance text-center text-text-secondary typo-callout tablet:typo-title3">
          In Claude, tap Continue, then Confirm and add, and sign in. Then go
          back to your chat and say &quot;done&quot;.
        </p>
        <Button
          tag="a"
          href={claude.getUrl(
            picked ? getSaveMessage(picked, invite) : getStartMessage(invite),
          )}
          size={ButtonSize.Medium}
          variant={ButtonVariant.Tertiary}
          onClick={(event: MouseEvent<HTMLAnchorElement>) => {
            log(LogEvent.OpenAgentstoreChat);
            openInApp(event);
          }}
        >
          Start in a new chat
        </Button>
        {websiteUrl && <ClaudeWebsiteLink url={websiteUrl} />}
      </div>
    </AgentstoreStage>
  );
};
