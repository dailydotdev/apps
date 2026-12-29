import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import type { ButtonProps } from '../buttons/Button';
import type { ButtonVariantWithColor } from '../buttons/common';
import { buttonVariantColor } from '../buttons/common';
import {
  Button,
  ButtonColor,
  ButtonSize,
  ButtonVariant,
} from '../buttons/Button';
import { MedalBadgeIcon } from '../icons';
import { AuthTriggers } from '../../lib/auth';
import { LazyModal } from '../modals/common/types';
import { useAuthContext } from '../../contexts/AuthContext';
import { useLazyModal } from '../../hooks/useLazyModal';
import type {
  AwardEntity,
  AwardTypes,
} from '../../contexts/GiveAwardModalContext';
import type { Post } from '../../graphql/posts';
import { Tooltip } from '../tooltip/Tooltip';

type AwardButtonProps = {
  type: AwardTypes;
  className?: string;
  entity: AwardEntity;
  flags?: Record<string, string>;
  post?: Post;
  copy?: string;
  variant?: ButtonVariantWithColor<typeof ButtonColor.Cabbage>;
} & Pick<ButtonProps<'button'>, 'pressed' | 'size'>;
export const AwardButton = ({
  type,
  className,
  entity,
  pressed,
  variant = ButtonVariant.Tertiary,
  size = ButtonSize.Small,
  post,
  flags,
  copy,
}: AwardButtonProps): ReactElement | null => {
  const { user, showLogin } = useAuthContext();
  const { openModal } = useLazyModal();

  const openGiveAwardModal = () => {
    if (!user) {
      return showLogin({ trigger: AuthTriggers.GiveAward });
    }

    return openModal({
      type: LazyModal.GiveAward,
      props: {
        type,
        entity,
        post,
        flags,
      },
    });
  };

  if (user && entity.receiver?.id === user.id) {
    return null;
  }

  const label = pressed
    ? `You already awarded this ${type.toLowerCase()}!`
    : `Award this ${type.toLowerCase()}`;

  return (
    <Tooltip content={label}>
      {/* flex, not the default block: the wrapper the tooltip needs otherwise
          picks up a line box under the button and stands 3px taller than it,
          which knocks it out of line with any button beside it. The unset
          aria-label keeps the tooltip's name off it: the button has it. */}
      <div className="flex" aria-label={undefined}>
        <Button
          aria-label={label}
          pressed={pressed}
          size={size}
          icon={<MedalBadgeIcon secondary />}
          className={classNames(className, pressed && 'pointer-events-none')}
          {...buttonVariantColor(variant, ButtonColor.Cabbage)}
          onClick={openGiveAwardModal}
        >
          {copy}
        </Button>
      </div>
    </Tooltip>
  );
};
