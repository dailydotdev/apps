import type { ReactElement, ReactNode } from 'react';
import React, { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuthContext } from '../../contexts/AuthContext';
import { useConditionalFeature } from '../../hooks/useConditionalFeature';
import { featureAgentstore } from '../../lib/featureManagement';
import { agentsHighlightsPath } from '../../lib/links';
import { AgentstoreProvider } from './AgentstoreContext';

/** Until launch, everyone else goes where these addresses went before. */
export const AgentstoreGate = ({
  children,
}: {
  children: ReactNode;
}): ReactElement | null => {
  const router = useRouter();
  const { isAuthReady } = useAuthContext();
  const { value: isOpen, isLoading } = useConditionalFeature({
    feature: featureAgentstore,
    shouldEvaluate: isAuthReady,
  });
  const isClosed = !isLoading && !isOpen;

  useEffect(() => {
    if (isClosed) {
      router.replace(agentsHighlightsPath);
    }
    // The router changes identity on every navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClosed]);

  if (!isOpen) {
    return null;
  }

  return <AgentstoreProvider>{children}</AgentstoreProvider>;
};
