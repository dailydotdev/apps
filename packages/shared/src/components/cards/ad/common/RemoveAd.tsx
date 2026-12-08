import React from 'react';
import classNames from 'classnames';
import type { ReactElement } from 'react';
import type {
  AllowedTags,
  ButtonPropsWithoutColor,
} from '../../../buttons/Button';
import {
  Button,
  ButtonColor,
  ButtonSize,
  ButtonVariant,
} from '../../../buttons/Button';
import type { ButtonVariantWithColor } from '../../../buttons/common';
import { buttonVariantColor } from '../../../buttons/common';
import { plusUrl } from '../../../../lib/constants';
import Link from '../../../utilities/Link';
import { LogEvent, TargetId } from '../../../../lib/log';
import { usePlusSubscription } from '../../../../hooks';

type Props = {
  iconOnly?: boolean;
  variant?: ButtonVariantWithColor<typeof ButtonColor.Bacon>;
} & ButtonPropsWithoutColor<AllowedTags>;

export const RemoveAd = ({
  className,
  size = ButtonSize.Medium,
  iconOnly,
  variant = ButtonVariant.Float,
  ...props
}: Props): ReactElement => {
  const { logSubscriptionEvent } = usePlusSubscription();
  return (
    <Link passHref href={plusUrl}>
      <Button
        tag="a"
        {...buttonVariantColor(variant, ButtonColor.Bacon)}
        size={size}
        className={classNames('ml-auto', className)}
        onClick={() => {
          logSubscriptionEvent({
            event_name: LogEvent.UpgradeSubscription,
            target_id: TargetId.Ads,
          });
        }}
        {...props}
      >
        {!iconOnly ? 'Remove' : undefined}
      </Button>
    </Link>
  );
};
