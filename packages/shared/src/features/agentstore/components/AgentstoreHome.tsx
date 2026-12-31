import type { ReactElement } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import { StartPage } from './StartPage';

export const AgentstoreHome = (): ReactElement | null => {
  const { isReady } = useRouter();

  // The link decides which page this is
  if (!isReady) {
    return null;
  }

  return <StartPage title="Get the most out of your AI" />;
};
