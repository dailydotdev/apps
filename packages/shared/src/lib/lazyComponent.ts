import type { Attributes, ComponentType } from 'react';
import { createElement, useState } from 'react';
import dynamic from 'next/dynamic';
import { requestIdleCallback } from './idleCallback';

const RETRY_DELAY_MS = 1000;
const RETRIES = 2;

const Empty = (): null => null;

export const retryImport = <T>(
  load: () => Promise<T>,
  retries = RETRIES,
): Promise<T> =>
  load().catch((error) => {
    if (retries <= 0) {
      throw error;
    }

    return new Promise<void>((resolve) => {
      setTimeout(resolve, RETRY_DELAY_MS);
    }).then(() => retryImport(load, retries - 1));
  });

export type LazyComponent<P> = ComponentType<P> & { preload: () => void };

// A client-only component whose chunk stays out of the initial JS. `preload`
// fetches it ahead of the interaction that renders it. A chunk that still
// fails after the retries (offline, or a deploy removed it) renders nothing
// instead of throwing to the app error boundary. Once the chunk has loaded,
// new mounts render the component in the same pass instead of an empty first
// render.
export const lazyComponent = <P>(
  load: () => Promise<ComponentType<P>>,
): LazyComponent<P> => {
  let loading: Promise<ComponentType<P>> | undefined;
  let loaded: ComponentType<P> | undefined;
  const preload = (): Promise<ComponentType<P>> => {
    loading ??= retryImport(load)
      .then((component) => {
        loaded = component;
        return component;
      })
      .catch(() => {
        loading = undefined;
        return Empty as ComponentType<P>;
      });

    return loading;
  };

  const Loaded = dynamic(
    () => preload().then((component) => ({ default: component })),
    { ssr: false },
  ) as ComponentType<P>;
  const Component = ((props: P) => {
    const [Rendered] = useState(() => loaded ?? Loaded);

    return createElement(
      Rendered as ComponentType<P & Attributes>,
      props as P & Attributes,
    );
  }) as LazyComponent<P>;
  Component.preload = () => {
    preload();
  };

  return Component;
};

export const preloadOnIdle = (
  ...components: Pick<LazyComponent<unknown>, 'preload'>[]
): void => {
  requestIdleCallback(() => components.forEach(({ preload }) => preload()), {
    timeout: 5000,
  });
};
