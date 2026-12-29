import type { ReactElement } from 'react';
import React, { useEffect, useMemo } from 'react';
import classNames from 'classnames';
import { useRouter } from 'next/router';
import { StreakSection } from './StreakSection';
import { DayStreak } from './DayStreak';
import { StreakFreezeRow } from './StreakFreezeRow';
import {
  getStreak,
  getStreakDays,
  useReadingStreak30Days,
  useStreakFreezeDates,
} from '../../../hooks/streaks/useStreakDays';
import type { UserStreak } from '../../../graphql/users';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useActions, useViewSize, ViewSize } from '../../../hooks';
import { ActionType } from '../../../graphql/actions';
import { Button, ButtonSize, ButtonVariant } from '../../buttons/Button';
import { SettingsIcon, VIcon, WarningIcon } from '../../icons';
import {
  DEFAULT_TIMEZONE,
  getTimezoneOffsetLabel,
  isSameDayInTimezone,
} from '../../../lib/timezones';
import { timezoneSettingsUrl, webappUrl } from '../../../lib/constants';
import { useStreakTimezoneOk } from '../../../hooks/streaks/useStreakTimezoneOk';
import { useStreakResetReason } from '../../../hooks/streaks/useStreakResetReason';
import { StreakResetReason } from '../StreakResetReason';
import { useActiveStreakPause } from '../../../hooks/streaks/useStreakPause';
import { StreakPauseBanner } from '../StreakPauseBanner';
import { useStreakGoal } from '../../../hooks/streaks/useStreakGoal';
import { StreakGoalProgress } from '../StreakGoalProgress';
import { useStreakSoftBreak } from '../../../hooks/streaks/useStreakSoftBreak';
import {
  StreakSoftBreakHero,
  StreakSoftBreakSurface,
} from '../StreakSoftBreakHero';
import { usePrompt } from '../../../hooks/usePrompt';
import { useLogContext } from '../../../contexts/LogContext';
import {
  LogEvent,
  NotificationCategory,
  NotificationChannel,
  NotificationPromptSource,
  StreakTimezonePromptAction,
  TargetId,
} from '../../../lib/log';
import { useSettingsContext } from '../../../contexts/SettingsContext';
import Link from '../../utilities/Link';
import usePersistentContext, {
  PersistentContextKeys,
} from '../../../hooks/usePersistentContext';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '../../typography/Typography';
import { usePushNotificationMutation } from '../../../hooks/notifications';
import { NotificationSvg } from '../../notifications/NotificationSvg';
import { usePushNotificationContext } from '../../../contexts/PushNotificationContext';
import { IconSize } from '../../Icon';
import { Tooltip } from '../../tooltip/Tooltip';

interface ReadingStreakPopupProps {
  streak: UserStreak;
  fullWidth?: boolean;
  surface?: StreakSoftBreakSurface;
  onClose?: () => void;
}

export function ReadingStreakPopup({
  streak,
  fullWidth,
  surface = StreakSoftBreakSurface.Popup,
  onClose,
}: ReadingStreakPopupProps): ReactElement | null {
  const router = useRouter();
  const { flags, updateFlag } = useSettingsContext();
  const isMobile = useViewSize(ViewSize.MobileL);
  const { user } = useAuthContext();
  const { completeAction } = useActions();
  const timezone = user?.timezone ?? DEFAULT_TIMEZONE;
  const history = useReadingStreak30Days();
  const freezeDates = useStreakFreezeDates();
  const isTimezoneOk = useStreakTimezoneOk();
  const { progress: goalProgress } = useStreakGoal(streak?.current);
  const { missedDate, timezone: missedDateTimezone } =
    useStreakResetReason(streak);
  const { pause } = useActiveStreakPause(streak);
  const { isSoftBreak } = useStreakSoftBreak(streak);
  const { showPrompt } = usePrompt();
  const { logEvent } = useLogContext();

  const { isSubscribed, isInitialized, isPushSupported } =
    usePushNotificationContext();
  const [isAlertShown, setIsAlertShown] = usePersistentContext<boolean>(
    PersistentContextKeys.StreakAlertPushKey,
    true,
  );
  const { onTogglePermission, acceptedJustNow } = usePushNotificationMutation();

  const showAlert =
    isPushSupported &&
    isAlertShown &&
    isInitialized &&
    (!isSubscribed || acceptedJustNow);

  const streaks = useMemo(() => {
    const today = new Date();
    const streakDays = getStreakDays(today);

    return streakDays.map((value) => {
      const isToday = isSameDayInTimezone(value, today, timezone);

      const streakDef = getStreak({
        value,
        today,
        history,
        startOfWeek: streak.weekStart,
        timezone,
        freezeDates,
        missedDate,
        missedDateTimezone,
        pause,
        lastViewAt: streak.lastViewAt,
      });

      return (
        <DayStreak
          key={value.getTime()}
          streak={streakDef}
          date={value}
          shouldShowArrow={isToday}
        />
      );
    });
  }, [
    history,
    streak.weekStart,
    streak.lastViewAt,
    timezone,
    freezeDates,
    missedDate,
    missedDateTimezone,
    pause,
  ]);

  const onTogglePush = async () => {
    logEvent({
      event_name: LogEvent.EnableNotification,
      extra: JSON.stringify({
        channel: NotificationChannel.Web,
        category: NotificationCategory.Product,
      }),
    });

    return onTogglePermission(NotificationPromptSource.NotificationsPage);
  };

  useEffect(() => {
    if ([streak.max, streak.current].some((value) => value >= 2)) {
      completeAction(ActionType.StreakMilestone);
    }
  }, [completeAction, streak]);

  if (!streak) {
    return null;
  }

  return (
    <div className="flex flex-col tablet:max-w-[21.75rem]">
      <div className="flex flex-col p-0 tablet:p-4">
        {isSoftBreak ? (
          <>
            <StreakSoftBreakHero
              max={streak.max}
              surface={surface}
              onStartAgain={onClose}
            />
            <div className="mt-4 flex flex-row">
              <StreakSection streak={streak.max} label="Longest streak 🏆" />
            </div>
          </>
        ) : (
          <div className="flex flex-row">
            <StreakSection streak={streak.current} label="Current streak" />
            <StreakSection streak={streak.max} label="Longest streak 🏆" />
          </div>
        )}
        <StreakGoalProgress progress={goalProgress} className="mt-4" />
        <div
          className={classNames(
            'mt-6 flex flex-row gap-2',
            fullWidth && 'justify-between',
          )}
        >
          {streaks}
        </div>
        <StreakResetReason streak={streak} origin={surface} className="mt-4" />
        <StreakPauseBanner streak={streak} className="mt-4" />
        <div className="mt-4 flex flex-col items-center tablet:flex-row">
          <div
            className={classNames(
              'flex w-full flex-row flex-wrap justify-center gap-2 font-bold text-text-tertiary tablet:w-auto tablet:flex-col tablet:items-start tablet:gap-1',
              isMobile && 'my-4 flex-1 text-center',
            )}
          >
            <div className="m-auto tablet:m-0">
              Total reading days: {streak.total}
            </div>
            <Tooltip
              side="bottom"
              content={
                <div className="min-w-0 text-center">
                  {isTimezoneOk ? (
                    <>
                      We are showing your reading streak in your selected
                      timezone.
                      <br />
                      Click to adjust your timezone if needed or traveling.
                    </>
                  ) : (
                    <>Click for more info</>
                  )}
                </div>
              }
            >
              <div className="m-auto flex min-w-0 items-center tablet:m-0">
                {!isTimezoneOk && (
                  <WarningIcon className="text-raw-cheese-40" secondary />
                )}
                <div className="flex min-w-0 shrink justify-center font-normal !text-text-quaternary underline decoration-raw-pepper-10 tablet:m-0 tablet:justify-start">
                  <Link href={timezoneSettingsUrl}>
                    <a
                      href={timezoneSettingsUrl}
                      className="min-w-0 truncate"
                      onClick={async (event) => {
                        const deviceTimezone =
                          Intl.DateTimeFormat().resolvedOptions().timeZone;
                        const eventExtra = {
                          device_timezone: deviceTimezone,
                          user_timezone: user?.timezone,
                          timezone_ok: isTimezoneOk,
                          timezone_ignore: flags?.timezoneMismatchIgnore,
                        };

                        logEvent({
                          event_name: LogEvent.Click,
                          target_type: TargetId.StreakTimezoneLabel,
                          extra: JSON.stringify(eventExtra),
                        });

                        if (isTimezoneOk) {
                          return;
                        }

                        event.preventDefault();

                        const promptResult = await showPrompt({
                          title: 'Streak timezone mismatch',
                          description: `We detected your current timezone setting ${getTimezoneOffsetLabel(
                            timezone,
                          )} does not match your current device timezone ${getTimezoneOffsetLabel(
                            deviceTimezone,
                          )}. You can update your timezone in settings.`,
                          okButton: {
                            title: 'Go to settings',
                          },
                          cancelButton: {
                            title: 'Ignore',
                          },
                          shouldCloseOnOverlayClick: false,
                        });

                        logEvent({
                          event_name: LogEvent.Click,
                          target_type: TargetId.StreakTimezoneMismatchPrompt,
                          extra: JSON.stringify({
                            ...eventExtra,
                            action: promptResult
                              ? StreakTimezonePromptAction.Settings
                              : StreakTimezonePromptAction.Ignore,
                          }),
                        });

                        if (!promptResult) {
                          updateFlag('timezoneMismatchIgnore', deviceTimezone);

                          return;
                        }

                        router.push(timezoneSettingsUrl);
                      }}
                    >
                      {isTimezoneOk ? timezone : 'Timezone mismatch'}
                    </a>
                  </Link>
                </div>
              </div>
            </Tooltip>
          </div>
          <Link href={`${webappUrl}account/customization/streaks`} passHref>
            <Button
              tag="a"
              variant={ButtonVariant.Float}
              icon={<SettingsIcon />}
              className={isMobile ? 'w-full' : 'ml-auto'}
            >
              {isMobile ? 'Settings' : null}
            </Button>
          </Link>
        </div>
      </div>
      <StreakFreezeRow />
      {showAlert && (
        <div className="mt-3 flex flex-wrap gap-4 border-t border-border-subtlest-tertiary px-4 py-3">
          {!isSubscribed && (
            <>
              <div className="flex w-full flex-1 justify-between gap-3">
                <Typography
                  bold
                  type={TypographyType.Callout}
                  className="flex-1"
                >
                  Get notified to keep your streak
                </Typography>

                <div className="h-12 w-22 shrink-0 overflow-hidden">
                  <NotificationSvg />
                </div>
              </div>

              <div className="flex w-full justify-between gap-3">
                <Button
                  size={ButtonSize.Small}
                  variant={ButtonVariant.Primary}
                  onClick={onTogglePush}
                >
                  Enable notification
                </Button>
                <Button
                  size={ButtonSize.Small}
                  variant={ButtonVariant.Tertiary}
                  onClick={() => {
                    setIsAlertShown(false);
                  }}
                >
                  Dismiss
                </Button>
              </div>
            </>
          )}
          {acceptedJustNow && (
            <div className="mt-3 flex flex-wrap gap-4 border-t border-border-subtlest-tertiary px-4 py-3">
              <VIcon size={IconSize.Small} />
              <div className="flex flex-1 flex-col gap-2">
                <Typography bold type={TypographyType.Callout}>
                  Push notifications successfully enabled
                </Typography>

                <Typography
                  type={TypographyType.Footnote}
                  color={TypographyColor.Tertiary}
                >
                  Changing your{' '}
                  <Link passHref href={`${webappUrl}account/notifications`}>
                    <a className="underline">notification settings</a>
                  </Link>{' '}
                  can be done anytime through account details
                </Typography>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
