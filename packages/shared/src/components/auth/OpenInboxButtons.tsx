import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { GmailIcon } from '../icons/Gmail';
import { OutlookIcon } from '../icons/Outlook';
import { useLogContext } from '../../contexts/LogContext';
import { useConditionalFeature } from '../../hooks/useConditionalFeature';
import { useViewSizeClient, ViewSize } from '../../hooks/useViewSize';
import type { IconProps } from '../Icon';
import { IconSize } from '../Icon';
import type { EmailInboxProvider } from '../../lib/emailInbox';
import { getVerificationInboxes } from '../../lib/emailInbox';
import { featureVerificationInboxLinks } from '../../lib/featureManagement';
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
  const isLaptop = useViewSizeClient(ViewSize.Laptop);
  const canShow = isLaptop && !!email;
  const { value: isEnabled } = useConditionalFeature({
    feature: featureVerificationInboxLinks,
    shouldEvaluate: canShow,
  });

  if (!canShow || !isEnabled) {
    return null;
  }

  return (
    <div className={classNames('flex w-full gap-2', className)}>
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
