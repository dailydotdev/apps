import type { ReactElement } from 'react';
import React from 'react';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { useLogContext } from '../../../contexts/LogContext';
import { LogEvent } from '../../../lib/log';
import { AgentMark } from '../../squads/components/checkout/AgentMark';
import {
  chatApps,
  claudeAddUrl,
  getSaveMessage,
  getStartMessage,
} from '../chatApps';

const claude = chatApps.find(({ id }) => id === 'claude')!;

/** Only ids of Agents: this ends up in a message, and a link is easy to change. */
const getAgentIds = (agents: unknown): string | undefined =>
  String(agents ?? '').match(/^[a-z-]{1,24}(,[a-z-]{1,24}){0,9}$/)?.[0];

/**
 * Claude's own window, filled in. People go back to the chat where they picked
 * their Agents, or open a new one if that chat can't find Agentstore.
 */
export const ClaudeSteps = ({
  invite,
  agents,
}: {
  invite?: string;
  agents?: string | string[];
}): ReactElement => {
  const picked = getAgentIds(agents);
  const { logEvent } = useLogContext();
  const log = (event: LogEvent) =>
    logEvent({
      event_name: event,
      target_id: claude.id,
      extra: JSON.stringify({ invite_id: invite }),
    });

  return (
    <div className="flex w-full max-w-[22rem] flex-col gap-4">
      <Button
        tag="a"
        href={claudeAddUrl}
        target="_blank"
        rel="noopener"
        size={ButtonSize.XLarge}
        variant={ButtonVariant.Primary}
        icon={
          <AgentMark
            mark={claude.mark}
            className="size-7 rounded-8"
            glyphClassName="size-4"
          />
        }
        onClick={() => log(LogEvent.AddAgentstore)}
      >
        Add to Claude
      </Button>
      <p className="text-balance text-center text-text-secondary typo-callout">
        Tap Add, then Connect, and sign in. Then go back to your chat and say
        &quot;done&quot;.
      </p>
      <Button
        tag="a"
        href={claude.getUrl(
          picked ? getSaveMessage(picked, invite) : getStartMessage(invite),
        )}
        size={ButtonSize.Medium}
        variant={ButtonVariant.Tertiary}
        onClick={() => log(LogEvent.OpenAgentstoreChat)}
      >
        Start in a new chat
      </Button>
    </div>
  );
};
