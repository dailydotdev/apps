import type { ReactElement } from 'react';
import React from 'react';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { GoogleIcon } from '../icons/Google';
import { MicrosoftIcon } from '../icons/Microsoft';
import { useLogContext } from '../../contexts/LogContext';
import type { IconProps } from '../Icon';
import type { EmailInboxProvider } from '../../lib/emailInbox';
import { getVerificationInbox } from '../../lib/emailInbox';
import { LogEvent, TargetType } from '../../lib/log';
import { anchorDefaultRel } from '../../lib/strings';

const providerIcons: Record<EmailInboxProvider, ReactElement<IconProps>> = {
  gmail: <GoogleIcon secondary />,
  outlook: <MicrosoftIcon />,
};

interface OpenInboxButtonProps {
  email?: string;
}

// Laptop and up only: on phones these links can land in a signed-out mobile
// site, or in the mail app without the search
export const OpenInboxButton = ({
  email,
}: OpenInboxButtonProps): ReactElement | null => {
  const { logEvent } = useLogContext();
  const inbox = getVerificationInbox(email);

  if (!inbox) {
    return null;
  }

  return (
    <Button
      tag="a"
      href={inbox.url}
      target="_blank"
      rel={anchorDefaultRel}
      className="hidden laptop:flex"
      size={ButtonSize.Medium}
      variant={ButtonVariant.Float}
      icon={providerIcons[inbox.provider]}
      onClick={() =>
        logEvent({
          event_name: LogEvent.Click,
          target_type: TargetType.OpenEmailInbox,
          target_id: inbox.provider,
        })
      }
    >
      {inbox.label}
    </Button>
  );
};
