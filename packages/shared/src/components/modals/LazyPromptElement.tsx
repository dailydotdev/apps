import type { ReactElement } from 'react';
import React, { useEffect } from 'react';
import { usePrompt } from '../../hooks/usePrompt';
import { lazyComponent, preloadOnIdle } from '../../lib/lazyComponent';

const PromptElement = lazyComponent(() =>
  import(/* webpackChunkName: "promptElement" */ './Prompt').then(
    (mod) => mod.PromptElement,
  ),
);

// Prompts open from clicks all over the app, so the modal (and react-modal
// with it) loads when the browser is idle rather than with the page.
export function LazyPromptElement(): ReactElement | null {
  const { prompt } = usePrompt();

  useEffect(() => {
    preloadOnIdle(PromptElement);
  }, []);

  if (!prompt?.options) {
    return null;
  }

  return <PromptElement />;
}
