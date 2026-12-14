import type { ReactElement } from 'react';
import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { InAppNotification } from '../../hooks/useInAppNotification';
import { IN_APP_NOTIFICATION_KEY } from '../../hooks/useInAppNotification';
import { lazyComponent } from '../../lib/lazyComponent';

const InAppNotificationElement = lazyComponent(() =>
  import(
    /* webpackChunkName: "inAppNotification" */ './InAppNotification'
  ).then((mod) => mod.InAppNotificationElement),
);

// Real-time notifications arrive over the socket long after the page loads,
// so the element (and DOMPurify with it) loads with the first one.
export function LazyInAppNotification(): ReactElement | null {
  const client = useQueryClient();
  const { data: payload } = useQuery<InAppNotification | null>({
    queryKey: IN_APP_NOTIFICATION_KEY,
    queryFn: () =>
      client.getQueryData<InAppNotification | null>(IN_APP_NOTIFICATION_KEY) ??
      null,
    initialData: () =>
      client.getQueryData<InAppNotification | null>(IN_APP_NOTIFICATION_KEY) ??
      null,
  });

  if (!payload?.notification) {
    return null;
  }

  return <InAppNotificationElement />;
}
