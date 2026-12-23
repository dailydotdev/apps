import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { GmailIcon } from '../icons/Gmail';
import { OutlookIcon } from '../icons/Outlook';
import { useLogContext } from '../../contexts/LogContext';
import type { IconProps } from '../Icon';
import { IconSize } from '../Icon';
import type { EmailInboxProvider } from '../../lib/emailInbox';
import { getVerificationInboxes } from '../../lib/emailInbox';
import { LogEvent, TargetType } from '../../lib/log';
import { anchorDefaultRel } from '../../lib/strings';

const providerIcons: Record<EmailInboxProvider, ReactElement<IconProps>> = {
  gmail: <GmailIcon size={IconSize.XSmall} />,
  outlook: <OutlookIcon size={IconSize.XSmall} />,
};

interface OpenInboxButtonsProps {
  email?: string;
  className?: string;
}

// Laptop and up only: on phones these links can land in a signed-out mobile
// site, or in the mail app without the search
export const OpenInboxButtons = ({
  email,
  className,
}: OpenInboxButtonsProps): ReactElement | null => {
  const { logEvent } = useLogContext();

  if (!email) {
    return null;
  }

  return (
    <div className={classNames('hidden w-full gap-2 laptop:flex', className)}>
      {getVerificationInboxes(email).map(({ provider, label, url }) => (
        <Button
          key={provider}
          tag="a"
          href={url}
          target="_blank"
          rel={anchorDefaultRel}
          className="flex-1"
          size={ButtonSize.Medium}
          variant={ButtonVariant.Float}
          icon={providerIcons[provider]}
          onClick={() =>
            logEvent({
              event_name: LogEvent.Click,
              target_type: TargetType.OpenEmailInbox,
              target_id: provider,
            })
          }
        >
          {label}
        </Button>
      ))}
    </div>
  );
};
