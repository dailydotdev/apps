import type { Client } from 'graphql-ws';
import { createClient } from 'graphql-ws';
import { whenPageVisible } from '../lib/pageVisibility';

const MAX_RETRY_DELAY = 30 * 1000;

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

interface SubscriptionClientOptions {
  getToken: () => string | undefined;
  /** Runs before every reconnect; the server reads the token only then. */
  refreshToken: () => Promise<void>;
}

export function createSubscriptionClient({
  getToken,
  refreshToken,
}: SubscriptionClientOptions): Client {
  return createClient({
    url: process.env.NEXT_PUBLIC_SUBS_URL ?? '',
    lazy: false,
    connectionParams: () => ({ token: getToken() }),
    // By default a failed attempt (an error event, e.g. while offline) is
    // final, and live updates stop until the page reloads.
    shouldRetry: () => true,
    retryAttempts: Infinity,
    retryWait: async (retries) => {
      if (document.visibilityState === 'visible') {
        await wait(
          Math.min(1000 * 2 ** retries, MAX_RETRY_DELAY) +
            300 +
            Math.random() * 2700,
        );
      }
      // The API sends no push to a connected member, so a page out of view
      // stays disconnected once its connection is gone.
      await whenPageVisible();
      await refreshToken();
    },
  });
}
