import type { ReactElement } from 'react';
import React, { useState } from 'react';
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
  getAvatar,
  getSaveMessage,
  getStartMessage,
} from '../chatApps';
import { AgentstoreStage } from './AgentstoreStage';
import { AppButton } from './AppButton';

const claude = chatApps.find(({ id }) => id === 'claude')!;

/** Only ids of Agents: this ends up in a message, and a link is easy to change. */
const getAgentIds = (agents: unknown): string | undefined =>
  String(agents ?? '').match(/^[a-z-]{1,24}(,[a-z-]{1,24}){0,9}$/)?.[0];

const getAgentName = (id: string): string =>
  id
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

/** One Agent they picked, or nothing if the link has one that doesn't exist. */
const PickedAgent = ({ id }: { id: string }): ReactElement | null => {
  const [isUnknown, setIsUnknown] = useState(false);

  if (isUnknown) {
    return null;
  }

  return (
    <li className="flex w-24 flex-col items-center gap-2 tablet:w-32">
      <img
        src={getAvatar(id)}
        alt=""
        className="size-20 rounded-full tablet:size-28"
        onError={() => setIsUnknown(true)}
      />
      <span className="text-center font-bold typo-footnote tablet:typo-callout">
        {getAgentName(id)}
      </span>
    </li>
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
  const log = (event: LogEvent) =>
    logEvent({
      event_name: event,
      target_id: claude.id,
      extra: JSON.stringify({ invite_id: invite }),
    });

  return (
    <AgentstoreStage
      title={picked ? 'Add your Agents to Claude' : 'Add Agentstore to Claude'}
      top={
        picked && (
          <ul className="flex flex-wrap justify-center gap-x-2 gap-y-4">
            {picked.split(',').map((id) => (
              <PickedAgent key={id} id={id} />
            ))}
          </ul>
        )
      }
    >
      <div className="flex w-full max-w-[22rem] flex-col items-center gap-4 tablet:max-w-[40rem] tablet:gap-6">
        <AppButton
          app={claude}
          href={claudeAddUrl}
          target="_blank"
          rel="noopener"
          onClick={() => log(LogEvent.AddAgentstore)}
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
          onClick={() => log(LogEvent.OpenAgentstoreChat)}
        >
          Start in a new chat
        </Button>
      </div>
    </AgentstoreStage>
  );
};
