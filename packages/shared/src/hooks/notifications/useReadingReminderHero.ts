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
 * last-seen stamp, so a card sharing the top strip can land in the same
 * commit instead of being squeezed aside when this one arrives. The stamp and
 * the sign-up date can rule the hero out before the subscriptions load.
 */
export const useReadingReminderHeroSettled = (): boolean => {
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
