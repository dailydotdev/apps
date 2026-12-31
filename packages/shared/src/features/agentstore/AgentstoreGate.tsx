import type { ReactElement, ReactNode } from 'react';
import React, { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuthContext } from '../../contexts/AuthContext';
import { useSettingsContext } from '../../contexts/SettingsContext';
import { useConditionalFeature } from '../../hooks/useConditionalFeature';
import { featureAgentstoreChat } from '../../lib/featureManagement';
import { agentsHighlightsPath } from '../../lib/links';
import { forgetOpened, rememberOpened, stopForcingLight } from './firstPaint';

/**
 * The same flag opens Agentstore in ChatGPT and Claude, so turning it off
 * closes both. The page then sends people to the vibes highlights.
 */
export const AgentstoreGate = ({
  children,
}: {
  children: ReactNode;
}): ReactElement | null => {
  const router = useRouter();
  const { isAuthReady } = useAuthContext();
  const { applyThemeMode } = useSettingsContext();
  const { value: isOpen, isLoading } = useConditionalFeature({
    feature: featureAgentstoreChat,
    shouldEvaluate: isAuthReady,
  });
  const isClosed = !isLoading && !isOpen;

  useEffect(() => {
    if (isClosed) {
      forgetOpened();
      stopForcingLight();
      applyThemeMode();
      router.replace(agentsHighlightsPath);
    }
    // The router changes identity on every navigation, and the theme can't
    // bring a closed gate back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClosed]);

  useEffect(() => {
    if (isOpen) {
      rememberOpened();
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return <>{children}</>;
};
