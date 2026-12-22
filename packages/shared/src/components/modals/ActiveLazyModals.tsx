import type { ReactElement } from 'react';
import React from 'react';
import {
  useActiveModal,
  useFeedbackModal,
  useLazyModal,
} from '../../hooks/useLazyModal';
import type { LazyPropTypes } from './common';
import { modals } from './common';
import { LazyModal } from './common/types';

export function ActiveLazyModals(): ReactElement {
  const modal = useActiveModal();
  const { closeModal } = useLazyModal();
  const { modal: feedbackModal, closeModal: closeFeedbackModal } =
    useFeedbackModal();

  const ActiveModal = modal
    ? (modals[modal.type] as React.FC<LazyPropTypes>)
    : null;
  const FeedbackModal = modals[LazyModal.Feedback];

  return (
    <>
      {ActiveModal && (
        <ActiveModal isOpen onRequestClose={closeModal} {...modal.props} />
      )}
      {feedbackModal && (
        <FeedbackModal
          isOpen
          onRequestClose={closeFeedbackModal}
          {...feedbackModal.props}
        />
      )}
    </>
  );
}
