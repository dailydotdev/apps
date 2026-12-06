import type { ReactElement } from 'react';
import React, { useEffect } from 'react';
import { useFeedbackModal, useLazyModal } from '../../hooks/useLazyModal';
import { lazyComponent, preloadOnIdle } from '../../lib/lazyComponent';

// The map of every lazy modal is a chunk of its own, loaded when the browser
// is idle, so the pages that never open a modal skip it.
const ActiveLazyModals = lazyComponent(() =>
  import(/* webpackChunkName: "activeLazyModals" */ './ActiveLazyModals').then(
    (mod) => mod.ActiveLazyModals,
  ),
);

export function LazyModalElement(): ReactElement | null {
  const { modal } = useLazyModal();
  const { modal: feedbackModal } = useFeedbackModal();

  useEffect(() => {
    preloadOnIdle(ActiveLazyModals);
  }, []);

  if (!modal && !feedbackModal) {
    return null;
  }

  return <ActiveLazyModals />;
}
