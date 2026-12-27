import type { ReactElement } from 'react';
import React from 'react';
import useLogEventOnce from '../../../hooks/log/useLogEventOnce';
import { LogEvent } from '../../../lib/log';
import type { AgentstoreInviteSender } from '../graphql';
import { usePrivateHash } from '../hooks/usePrivateHash';
import { AgentstoreStage } from './AgentstoreStage';
import { StartButtons } from './StartButtons';

/** Only a name: the link is easy to change, and this goes in the headline. */
const getFriendName = (hash?: string): string | undefined =>
  hash?.trim().match(/^[\p{L}\p{M}'’. -]{1,30}$/u)?.[0];

export const InvitePage = ({
  id,
  sender,
}: {
  id: string;
  sender: AgentstoreInviteSender;
}): ReactElement => {
  const friend = getFriendName(usePrivateHash(`agentstore_invite:${id}`));
  const [senderName] = sender.name.trim().split(/\s+/);

  useLogEventOnce(() => ({
    event_name: LogEvent.ViewAgentstoreInvite,
    target_id: id,
  }));

  return (
    <AgentstoreStage
      title={
        <>
          {friend && `${friend}, `}
          {senderName} invited you to Agentstore
        </>
      }
    >
      <StartButtons invite={id} />
    </AgentstoreStage>
  );
};
