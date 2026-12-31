import type { ReactElement } from 'react';
import React from 'react';
import type { PixelsContextData } from '@dailydotdev/shared/src/contexts/PixelsContext';
import { PixelsContext } from '@dailydotdev/shared/src/contexts/PixelsContext';
import {
  messageHandlerExists,
  postWebKitMessage,
  WebKitMessageHandlers,
} from '@dailydotdev/shared/src/lib/ios';
import { trackCoreSignup } from '@dailydotdev/shared/src/lib/coreAdEvents';
import { lazyComponent } from '@dailydotdev/shared/src/lib/lazyComponent';
import { CoreAdEvents } from '../components/CoreAdEvents';
import { EXPERIENCE_TO_SENIORITY, hashEmailForMeta } from '../lib/pixels';

// Each pixel waits for the page to be interactive anyway, and events wait for
// the pixels (`whenPixelLoads`).
const Pixels = lazyComponent(() =>
  import('../components/Pixels').then((mod) => mod.Pixels),
);

type Tracker = (...args: unknown[]) => void;

const pixels = globalThis as typeof globalThis & {
  gtag?: Tracker;
  fbq?: Tracker;
  updateFbUserData?: (userId: string, emailHash?: string) => void;
  twq?: Tracker;
  rdt?: Tracker;
  ttq?: { track?: Tracker };
};

// The pixel scripts load once the page is interactive, so an event fired on
// page load can arrive before them
const PIXEL_WAIT_MS = 500;
const PIXEL_WAIT_TRIES = 20;

// Each pixel loads on its own, so each one waits for its own script
const whenPixelLoads = (
  getTracker: () => Tracker | undefined,
  send: (tracker: Tracker) => void,
  triesLeft = PIXEL_WAIT_TRIES,
) => {
  const tracker = getTracker();
  if (typeof tracker === 'function') {
    send(tracker);
    return;
  }

  if (triesLeft > 0) {
    setTimeout(
      () => whenPixelLoads(getTracker, send, triesLeft - 1),
      PIXEL_WAIT_MS,
    );
  }
};

interface PixelsContextProviderProps {
  children: ReactElement;
}

const sendEvent: PixelsContextData['trackEvent'] = (
  eventName,
  params,
  options,
) => {
  whenPixelLoads(
    () => pixels.gtag,
    (gtag) => gtag('event', eventName.replace(/ /g, '_').toLowerCase()),
  );
  whenPixelLoads(
    () => pixels.fbq,
    (fbq) =>
      fbq(
        options?.custom ? 'trackCustom' : 'track',
        eventName,
        params,
        options?.eventId ? { eventID: options.eventId } : undefined,
      ),
  );
  if (options?.xEventId) {
    const xParams: Record<string, unknown> = {};
    if (typeof params?.value === 'number') {
      xParams.value = params.value;
    }
    if (params?.currency) {
      xParams.currency = params.currency;
    }
    if (options.eventId) {
      xParams.conversion_id = options.eventId;
    }
    if (options.email) {
      xParams.email_address = options.email;
    }
    whenPixelLoads(
      () => pixels.twq,
      (twq) => twq('event', options.xEventId, xParams),
    );
  }
};

function WebPixelsProvider({
  children,
}: PixelsContextProviderProps): ReactElement {
  const context: PixelsContextData = {
    trackSignup({ id, email, experienceLevel }) {
      const urlParams = new URLSearchParams(window.location.search);
      const isExtension = urlParams.get('ref') === 'install';

      const isEngineer =
        !!experienceLevel && experienceLevel !== 'NOT_ENGINEER';
      if (typeof pixels.gtag === 'function') {
        pixels.gtag('event', 'signup');
        if (isEngineer) {
          pixels.gtag('event', 'engineer_signup');
        }
        if (isExtension) {
          pixels.gtag('event', 'extension_signup');
        }
      }

      if (typeof pixels.fbq === 'function') {
        const { fbq } = pixels;
        hashEmailForMeta(email).then((emailHash) => {
          pixels.updateFbUserData?.(id, emailHash);
          fbq('track', 'signup');
          const seniority =
            experienceLevel && EXPERIENCE_TO_SENIORITY[experienceLevel];
          if (seniority) {
            fbq('track', `signup3_${seniority}`);
          }
          if (isEngineer) {
            fbq('track', 'engineer signup');
          }
          if (isExtension) {
            fbq('track', 'extension_signup');
          }
        });
      }

      // The pixel copy of daily-api's server signup event, with the same ids,
      // once the Meta pixel has the user's details
      hashEmailForMeta(email)
        .then((emailHash) => pixels.updateFbUserData?.(id, emailHash))
        .finally(() => trackCoreSignup(sendEvent, { id, email }));

      if (typeof pixels.rdt === 'function') {
        pixels.rdt('track', 'SignUp');
      }

      if (typeof pixels.ttq?.track === 'function') {
        pixels.ttq.track('CompletePayment', { value: 1 });
      }
    },
    trackPayment() {
      // if (typeof pixels.gtag === 'function') {
      //   pixels.gtag('event', 'purchase', {
      //     transaction_id: transactionId,
      //     value,
      //     currency,
      //   });
      // }
      //
      // if (typeof pixels.fbq === 'function') {
      //   pixels.fbq('track', 'Purchase', {
      //     value,
      //     currency,
      //   });
      // }
    },
    trackEvent(eventName, params, options) {
      sendEvent(eventName, params, options);
    },
  };

  return (
    <PixelsContext.Provider value={context}>
      <Pixels />
      <CoreAdEvents />
      {children}
    </PixelsContext.Provider>
  );
}

function IOSPixelsProvider({
  children,
}: PixelsContextProviderProps): ReactElement {
  const context: PixelsContextData = {
    trackSignup({ id, email }) {
      postWebKitMessage(WebKitMessageHandlers.TrackEvent, {
        eventName: 'signup',
        email,
        userId: id,
      });
    },
    trackPayment() {},
    trackEvent(eventName: string) {
      postWebKitMessage(WebKitMessageHandlers.TrackEvent, {
        eventName,
      });
    },
  };

  return (
    <PixelsContext.Provider value={context}>
      <Pixels />
      {children}
    </PixelsContext.Provider>
  );
}

export function PixelsProvider(
  props: PixelsContextProviderProps,
): ReactElement {
  if (messageHandlerExists(WebKitMessageHandlers.TrackEvent)) {
    return <IOSPixelsProvider {...props} />;
  }
  return <WebPixelsProvider {...props} />;
}
