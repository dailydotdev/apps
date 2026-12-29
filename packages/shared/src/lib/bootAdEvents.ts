import type { PixelsContextData } from '../contexts/PixelsContext';
import { storageWrapper } from './storageWrapper';

/**
 * The browser copy of a server ad event, from the boot response. daily-api
 * decides every one and sends its own copy with the same id, so Meta and X
 * count each conversion once; the web app only sends what boot gives it.
 */
export interface BootAdEvent {
  name: string;
  eventId: string;
  params: Record<string, string>;
  xEventId: string;
  custom?: boolean;
}

const getSentKey = (eventId: string): string => `boot_ad_event:${eventId}`;

// Marks an event so it goes out once per browser; false when it already had
const markOnce = (eventId: string): boolean => {
  try {
    if (storageWrapper.getItem(getSentKey(eventId))) {
      return false;
    }

    storageWrapper.setItem(getSentKey(eventId), '1');
    return true;
  } catch {
    // Storage blocked: the server event still counts
    return false;
  }
};

/**
 * Sends each event once per browser, as they stay on the cached boot data
 * until the next refetch.
 */
export const trackBootAdEvents = (
  trackEvent: PixelsContextData['trackEvent'],
  events: BootAdEvent[],
  email?: string,
): void => {
  events.forEach(({ name, eventId, params, xEventId, custom }) => {
    if (!markOnce(eventId)) {
      return;
    }

    trackEvent(name, params, { eventId, xEventId, email, custom });
  });
};
