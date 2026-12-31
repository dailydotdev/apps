import { useCallback, useEffect } from 'react';
import type { Metric } from 'web-vitals';
import { useLogContext } from '../contexts/LogContext';
import { LogEvent } from '../lib/log';

const RESOURCE_BUFFER_SIZE = 1000;
// Time after the load event for lazy images and deferred queries to finish
const PAGE_WEIGHT_SETTLE_MS = 5000;

const onPageSettled = (callback: () => void): void => {
  const schedule = () =>
    setTimeout(() => {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(callback);
      } else {
        callback();
      }
    }, PAGE_WEIGHT_SETTLE_MS);

  if (document.readyState === 'complete') {
    schedule();
  } else {
    window.addEventListener('load', schedule, { once: true });
  }
};

export function useWebVitals(): void {
  const { logEvent } = useLogContext();

  const logMetric = useCallback(
    (metric: Metric) => {
      const { name, entries, id, ...rest } = metric;
      logEvent({ event_name: name, extra: JSON.stringify(rest) });
    },
    [logEvent],
  );

  // Have to wait for document to load and ensure it's not run on SSR
  useEffect(() => {
    // We apply sampling rate of 10%
    if (Math.random() < 0.1) {
      import(/* webpackChunkName: "webVitals" */ 'web-vitals')
        .then(({ onCLS, onFCP, onFID, onINP, onLCP, onTTFB }) => {
          onCLS(logMetric);
          onFID(logMetric);
          onINP(logMetric);
          onLCP(logMetric);
          onTTFB(logMetric);
          onFCP(logMetric);
        })
        .catch(() => undefined);

      if (typeof performance?.getEntriesByType === 'function') {
        performance.setResourceTimingBufferSize?.(RESOURCE_BUFFER_SIZE);
        const landingPath = window.location.pathname;
        onPageSettled(() => {
          // After a client-side navigation the event page and the resources
          // no longer describe the page that loaded
          if (window.location.pathname !== landingPath) {
            return;
          }
          const [navigation] = performance.getEntriesByType(
            'navigation',
          ) as PerformanceNavigationTiming[];
          const resources = performance.getEntriesByType(
            'resource',
          ) as PerformanceResourceTiming[];
          import(/* webpackChunkName: "webVitals" */ '../lib/pageWeight')
            .then(({ getPageWeight }) => {
              logEvent({
                event_name: LogEvent.PageWeight,
                extra: JSON.stringify(
                  getPageWeight(navigation, resources, RESOURCE_BUFFER_SIZE),
                ),
              });
            })
            .catch(() => undefined);
        });
      }
    }
    // @NOTE see https://dailydotdev.atlassian.net/l/cp/dK9h1zoM
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
