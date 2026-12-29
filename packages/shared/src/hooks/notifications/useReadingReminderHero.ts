import { isToday } from 'date-fns';
import { useCallback, useEffect, useState } from 'react';
import { isTodayStamp } from '../../lib/dateFormat';
import { useAuthContext } from '../../contexts/AuthContext';
import { useLogContext } from '../../contexts/LogContext';
import { UserPersonalizedDigestType } from '../../graphql/users';
import { SendType, usePersonalizedDigest } from '../usePersonalizedDigest';
import usePersistentContext, {
  PersistentContextKeys,
} from '../usePersistentContext';
import { useViewSize, ViewSize } from '../useViewSize';
import { usePushNotificationMutation } from './usePushNotificationMutation';
import { LogEvent, NotificationPromptSource } from '../../lib/log';
import { featureReadingReminderHeroCopy } from '../../lib/featureManagement';
import { useConditionalFeature } from '../useConditionalFeature';

interface UseReadingReminderHero {
  shouldShow: boolean;
  title: string;
  subtitle: string;
  onEnable: () => Promise<void>;
  onDismiss: () => Promise<void>;
}

interface UseReadingReminderHeroProps {
  requireMobile?: boolean;
  enabled?: boolean;
}

const DEFAULT_READING_REMINDER_HOUR = 9;
const READING_REMINDER_DISMISSED = 'dismissed';
/** How long the feed waits to learn whether the reading reminder shows. */
const READING_REMINDER_WAIT_MS = 1000;

const isDismissedValue = (lastSeen: string | null): boolean =>
  lastSeen === READING_REMINDER_DISMISSED;

const getHasSeenToday = (lastSeen: string | null): boolean =>
  !isDismissedValue(lastSeen) && isTodayStamp(lastSeen);

const getIsRegisteredToday = (createdAt?: string | Date): boolean => {
  if (!createdAt) {
    return false;
  }

  const parsedDate = new Date(createdAt);
  if (Number.isNaN(parsedDate.getTime())) {
    return false;
  }

  return isToday(parsedDate);
};

/**
 * Whether the hero has what it decides on, the digest subscriptions and the
 * last-seen stamp. The stamp and the sign-up date can rule the hero out before
 * the subscriptions load.
 */
const useReadingReminderHeroSettled = (): boolean => {
  const { isLoggedIn, user } = useAuthContext();
  const { isSettled } = usePersonalizedDigest();
  const [lastSeen, , isFetched] = usePersistentContext<string | null>(
    PersistentContextKeys.ReadingReminderLastSeen,
    null,
  );
  const isRuledOut =
    isDismissedValue(lastSeen) ||
    getHasSeenToday(lastSeen) ||
    getIsRegisteredToday(user?.createdAt);

  return !isLoggedIn || (isFetched && (isSettled || isRuledOut));
};

/**
 * Whether the home feed should stay hidden while the reading reminder, which
 * would push it down, is being decided. Released once per home visit, and
 * never held for longer than the wait.
 */
export const useReadingReminderFeedHold = (enabled: boolean): boolean => {
  const { isLoggedIn, isAuthReadyOrCached } = useAuthContext();
  const isSettled = useReadingReminderHeroSettled();
  const [isReleased, setIsReleased] = useState(false);
  const isAuthKnown = isLoggedIn || isAuthReadyOrCached;
  const isAwaited = enabled && isAuthKnown && !isReleased;

  // The layout stays mounted across the main feeds, so the next return to the
  // home feed decides again.
  useEffect(() => {
    if (!enabled) {
      setIsReleased(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!isAwaited) {
      return undefined;
    }
    if (isSettled) {
      setIsReleased(true);
      return undefined;
    }
    const timer = setTimeout(
      () => setIsReleased(true),
      READING_REMINDER_WAIT_MS,
    );
    return () => clearTimeout(timer);
  }, [isAwaited, isSettled]);

  return enabled && !isReleased && !(isAuthKnown && isSettled);
};

export const useReadingReminderHero = ({
  requireMobile = true,
  enabled = true,
}: UseReadingReminderHeroProps = {}): UseReadingReminderHero => {
  const { isLoggedIn, user } = useAuthContext();
  const { logEvent } = useLogContext();
  const { onEnablePush } = usePushNotificationMutation();
  const {
    getPersonalizedDigest,
    isLoading: isDigestLoading,
    subscribePersonalizedDigest,
  } = usePersonalizedDigest({ enabled });
  const [lastSeen, setLastSeen, isFetched] = usePersistentContext<
    string | null
  >(PersistentContextKeys.ReadingReminderLastSeen, null);

  const readingReminderDigest = getPersonalizedDigest(
    UserPersonalizedDigestType.ReadingReminder,
  );
  const isSubscribedToReadingReminder = !!readingReminderDigest;

  const isRegisteredToday = getIsRegisteredToday(user?.createdAt);
  const isDismissed = isDismissedValue(lastSeen);

  const isMobile = useViewSize(ViewSize.MobileL);
  const isEligibleViewSize = !requireMobile || isMobile;
  const shouldEvaluate =
    enabled &&
    isEligibleViewSize &&
    isLoggedIn &&
    !isDigestLoading &&
    !isSubscribedToReadingReminder &&
    !isRegisteredToday &&
    !isDismissed;
  const { value: copy } = useConditionalFeature({
    feature: featureReadingReminderHeroCopy,
    shouldEvaluate,
  });

  const hasSeenToday = getHasSeenToday(lastSeen);
  const [hasShownInSession, setHasShownInSession] = useState(false);
  const shouldShowBase = shouldEvaluate && !hasSeenToday && isFetched;

  useEffect(() => {
    if (!shouldShowBase || hasShownInSession) {
      return;
    }

    setHasShownInSession(true);
    setLastSeen(new Date().toISOString());
  }, [hasShownInSession, setLastSeen, shouldShowBase]);

  const onEnable = useCallback(async () => {
    const timezone =
      user?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

    await subscribePersonalizedDigest({
      type: UserPersonalizedDigestType.ReadingReminder,
      sendType: SendType.Daily,
      hour: DEFAULT_READING_REMINDER_HOUR,
    });

    await onEnablePush(NotificationPromptSource.ReadingReminder);
    await setLastSeen(new Date().toISOString());

    logEvent({
      event_name: LogEvent.ScheduleReadingReminder,
      extra: JSON.stringify({
        hour: DEFAULT_READING_REMINDER_HOUR,
        timezone,
      }),
    });
  }, [logEvent, onEnablePush, setLastSeen, subscribePersonalizedDigest, user]);

  const onDismiss = useCallback(async () => {
    await setLastSeen(READING_REMINDER_DISMISSED);
  }, [setLastSeen]);

  const shouldShow =
    !isSubscribedToReadingReminder &&
    !isDismissed &&
    (shouldShowBase || hasShownInSession);

  return {
    shouldShow,
    title: copy.title,
    subtitle: copy.subtitle,
    onEnable,
    onDismiss,
  };
};
