import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { CardLink } from '../../../components/cards/common/Card';
import { IconSize } from '../../../components/Icon';
import { PlusIcon } from '../../../components/icons/Plus';
import { ShieldCheckIcon } from '../../../components/icons/ShieldCheck';
import type { NotificationItemProps } from '../../../components/notifications/NotificationItem';
import { NotificationType } from '../../../components/notifications/utils';
import { Tooltip } from '../../../components/tooltip/Tooltip';
import Link from '../../../components/utilities/Link';
import {
  getFullNotificationDate,
  publishTimeRelativeShort,
} from '../../../lib/dateFormat';
import { getResizedImageUrl } from '../../../lib/image';

/** News about an Agent: what happened to it, and one button. */
export const AgentNotification = ({
  type,
  title,
  avatars,
  attachments,
  isUnread,
  targetUrl,
  createdAt,
  onClick,
}: NotificationItemProps): ReactElement => {
  const isFixed = type === NotificationType.AgentstoreAgentFixed;
  const creator = avatars?.[0]?.image;
  const cover = attachments?.[0]?.image;
  const Icon = isFixed ? ShieldCheckIcon : PlusIcon;

  return (
    <div
      className={classNames(
        'relative flex items-center gap-4 p-4 hover:bg-surface-hover',
        isUnread && 'bg-surface-float',
      )}
    >
      <Link href={targetUrl} passHref>
        <CardLink
          aria-label="Open notification"
          data-testid="openNotification"
          onClick={onClick}
        />
      </Link>
      <span className="relative shrink-0">
        <img
          src={creator ?? (cover && getResizedImageUrl(cover, 320))}
          alt=""
          className="size-12 rounded-14 bg-surface-float object-cover"
        />
        <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-background-default bg-accent-cabbage-default">
          <Icon
            secondary={isFixed}
            size={IconSize.Size16}
            className="text-white"
          />
        </span>
      </span>
      <p className="min-w-0 flex-1 break-words typo-callout">
        {/* Cleaned by NotificationItem */}
        <span dangerouslySetInnerHTML={{ __html: title }} />
        {createdAt && (
          <Tooltip content={getFullNotificationDate(createdAt)}>
            <time className="relative ml-2 whitespace-nowrap text-text-quaternary typo-footnote">
              {publishTimeRelativeShort(createdAt)}
            </time>
          </Tooltip>
        )}
      </p>
      <Link href={targetUrl} passHref>
        <Button
          tag="a"
          size={ButtonSize.Small}
          variant={isUnread ? ButtonVariant.Primary : ButtonVariant.Subtle}
          onClick={(event: React.MouseEvent<HTMLAnchorElement>) =>
            onClick?.(event)
          }
        >
          {isFixed ? 'Open' : 'Get'}
        </Button>
      </Link>
    </div>
  );
};
