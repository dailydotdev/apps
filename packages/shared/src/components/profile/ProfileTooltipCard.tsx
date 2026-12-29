import type { ReactElement } from 'react';
import React from 'react';
import UserEntityCard from '../cards/entity/UserEntityCard';
import { LfgHoverCardStrip } from '../../features/lfg/components/LfgLookingStrip';
import { Origin } from '../../lib/log';
import type { UserShortProfile } from '../../lib/user';

interface ProfileTooltipCardProps {
  user: UserShortProfile;
}

export function ProfileTooltipCard({
  user,
}: ProfileTooltipCardProps): ReactElement {
  return (
    <UserEntityCard
      user={user}
      footer={
        <LfgHoverCardStrip
          userId={user.id}
          kind={user.lfgKind}
          origin={Origin.LfgHoverCard}
        />
      }
    />
  );
}
