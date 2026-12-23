import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import classNames from 'classnames';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { ArrowIcon } from '../../../components/icons/Arrow';
import { MiniCloseIcon } from '../../../components/icons/MiniClose';
import { Modal } from '../../../components/modals/common/Modal';
import { ModalSize } from '../../../components/modals/common/types';

const Bar = ({
  onBack,
  onClose,
}: {
  onBack?: () => void;
  onClose: () => void;
}): ReactElement => (
  <div className="pointer-events-none absolute inset-x-3 top-3 z-1 flex justify-between">
    {onBack ? (
      <Button
        type="button"
        size={ButtonSize.Small}
        variant={ButtonVariant.Tertiary}
        icon={<ArrowIcon className="-rotate-90" />}
        aria-label="Back"
        className="pointer-events-auto"
        onClick={onBack}
      />
    ) : (
      <span />
    )}
    <Button
      type="button"
      size={ButtonSize.Small}
      variant={ButtonVariant.Tertiary}
      icon={<MiniCloseIcon />}
      aria-label="Close"
      className="pointer-events-auto"
      onClick={onClose}
    />
  </div>
);

/** A card on wide screens, a sheet on a phone. */
export const AgentstoreModal = ({
  label,
  isWide,
  onBack,
  onClose,
  children,
}: {
  label: string;
  isWide?: boolean;
  onBack?: () => void;
  onClose: () => void;
  children: ReactNode;
}): ReactElement => (
  <Modal
    isOpen
    isDrawerOnMobile
    drawerProps={{ className: { drawer: 'px-0' } }}
    size={ModalSize.Small}
    contentLabel={label}
    onRequestClose={onClose}
    className={classNames(
      '!bg-background-default tablet:!max-h-[calc(100vh-5rem)] tablet:!rounded-24',
      isWide ? 'tablet:!w-[32rem]' : 'tablet:!w-[28rem]',
    )}
  >
    <Bar onBack={onBack} onClose={onClose} />
    <Modal.Body className="!p-0">{children}</Modal.Body>
  </Modal>
);
