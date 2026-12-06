import type { ReactElement } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import classnames from 'classnames';
import type { ButtonIconPosition } from '../buttons/Button';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { ReadingStreakIcon, WarningIcon } from '../icons';
import { SimpleTooltip } from '../tooltips';
import type { UserStreak } from '../../graphql/users';
import { useViewSize, ViewSize } from '../../hooks';
import { useIsPhone } from '../../hooks/useViewSize';
import { isTesting } from '../../lib/constants';
import { useLogContext } from '../../contexts/LogContext';
import { LogEvent, TargetType } from '../../lib/log';
import { RootPortal } from '../tooltips/Portal';
import { Drawer } from '../drawers';
import ConditionalWrapper from '../ConditionalWrapper';
import type { TooltipPosition } from '../tooltips/BaseTooltipContainer';
import { useAuthContext } from '../../contexts/AuthContext';
import { isSameDayInTimezone } from '../../lib/timezones';
import { IconSize, IconWrapper } from '../Icon';
import { useStreakTimezoneOk } from '../../hooks/streaks/useStreakTimezoneOk';
import { useLaptopLayout } from '../../hooks/layout/useLaptopLayout';
import { StreakQuestsSection } from '../sidebar/sections/StreakQuestsSection';
import { StreakSoftBreakSurface } from './StreakSoftBreakHero';
import {
  PatchyHeaderIcon,
  PatchyStreakQuestsSection,
} from '../../features/patchy/PatchyHeaderIcon';
import { usePatchyEnabled } from '../../features/patchy/usePatchyEnabled';
import { lazyComponent, preloadOnIdle } from '../../lib/lazyComponent';

// Opens on click, so it loads once the browser is idle, or on hover.
const ReadingStreakPopup = lazyComponent(() =>
  import(
    /* webpackChunkName: "readingStreakPopup" */ './popup/ReadingStreakPopup'
  ).then((mod) => mod.ReadingStreakPopup),
);

interface ReadingStreakButtonProps {
  streak: UserStreak;
  isLoading: boolean;
  compact?: boolean;
  iconPosition?: ButtonIconPosition;
  className?: string;
  // Portal the popup to <body> so it escapes parents with `overflow:hidden`
  // (e.g. the sidebar panel). Pair with `zIndex` so it stacks above the
  // sidebar surface.
  appendTooltipToBody?: boolean;
  zIndex?: number;
  // Patchy takes the flame's spot. Only the phone header passes it, so he
  // has one deterministic place below the laptop rail.
  withPatchy?: boolean;
}

interface CustomStreaksTooltipProps {
  streak: UserStreak;
  children?: ReactElement;
  shouldShowStreaks?: boolean;
  setShouldShowStreaks?: (value: boolean) => void;
  placement: TooltipPosition;
  appendTooltipToBody?: boolean;
  zIndex?: number;
}

function CustomStreaksTooltip({
  streak,
  children,
  shouldShowStreaks,
  setShouldShowStreaks,
  placement,
  appendTooltipToBody,
  zIndex,
}: CustomStreaksTooltipProps): ReactElement {
  return (
    <SimpleTooltip
      interactive
      showArrow={false}
      placement={placement}
      visible={shouldShowStreaks}
      forceLoad={!isTesting}
      appendTo={appendTooltipToBody ? () => document.body : undefined}
      zIndex={zIndex}
      container={{
        paddingClassName: 'p-0',
        bgClassName: 'bg-accent-pepper-subtlest',
        textClassName: 'text-text-primary typo-callout',
        className: 'border border-border-subtlest-tertiary rounded-16',
      }}
      content={
        <ReadingStreakPopup
          streak={streak}
          onClose={() => setShouldShowStreaks(false)}
        />
      }
      onClickOutside={() => setShouldShowStreaks(false)}
    >
      {children}
    </SimpleTooltip>
  );
}

export function ReadingStreakButton({
  streak,
  isLoading,
  compact,
  iconPosition,
  className,
  appendTooltipToBody,
  zIndex,
  withPatchy = false,
}: ReadingStreakButtonProps): ReactElement {
  const { logEvent } = useLogContext();
  const { user } = useAuthContext();
  const isLaptop = useViewSize(ViewSize.Laptop);
  const isMobile = useViewSize(ViewSize.MobileL);
  const isPhone = useIsPhone();
  const isLaptopLayout = useLaptopLayout();
  const [shouldShowStreaks, setShouldShowStreaks] = useState(false);
  const hasReadToday =
    streak?.lastViewAt &&
    isSameDayInTimezone(new Date(streak.lastViewAt), new Date(), user.timezone);
  const isTimezoneOk = useStreakTimezoneOk();
  const isPatchyEnabled = usePatchyEnabled({
    shouldEvaluate: withPatchy && !isLaptopLayout && !!streak,
  });

  const handleToggle = useCallback(() => {
    setShouldShowStreaks((state) => !state);

    if (!shouldShowStreaks) {
      logEvent({
        event_name: LogEvent.OpenStreaks,
      });
      if (isPatchyEnabled) {
        logEvent({
          event_name: LogEvent.Click,
          target_type: TargetType.Patchy,
          extra: JSON.stringify({ origin: 'header' }),
        });
      }
    }
  }, [shouldShowStreaks, logEvent, isPatchyEnabled]);

  const closeStreaks = useCallback(() => setShouldShowStreaks(false), []);
  const hasStreak = !!streak;
  const showsPopup = hasStreak && !isPhone;

  useEffect(() => {
    if (showsPopup) {
      preloadOnIdle(ReadingStreakPopup);
    }
  }, [showsPopup]);

  const Tooltip = shouldShowStreaks ? CustomStreaksTooltip : SimpleTooltip;

  if (isLoading) {
    return <div className="h-8 w-14 rounded-12 bg-surface-float" />;
  }

  if (!streak) {
    return null;
  }

  return (
    <>
      <ConditionalWrapper
        condition={!isMobile}
        wrapper={(children: ReactElement) => (
          <Tooltip
            content="Current streak"
            streak={streak}
            shouldShowStreaks={shouldShowStreaks}
            setShouldShowStreaks={setShouldShowStreaks}
            placement={!isMobile && !isLaptop ? 'bottom-start' : 'bottom-end'}
            appendTooltipToBody={appendTooltipToBody}
            zIndex={zIndex}
          >
            {children}
          </Tooltip>
        )}
      >
        <Button
          id="reading-streak-header-button"
          type="button"
          iconPosition={iconPosition}
          icon={
            compact ? (
              <div
                className={classnames(
                  'relative flex h-6 w-6 items-center justify-center',
                  isPatchyEnabled && 'mx-1',
                )}
              >
                {isPatchyEnabled ? (
                  <PatchyHeaderIcon />
                ) : (
                  <IconWrapper
                    size={IconSize.XSmall}
                    wrapperClassName="flex h-full w-full items-center justify-center"
                  >
                    <ReadingStreakIcon secondary={hasReadToday} />
                  </IconWrapper>
                )}
                {!isTimezoneOk && (
                  <WarningIcon
                    size={IconSize.Size16}
                    className="!absolute -bottom-1.5 -left-1.5 text-raw-cheese-40"
                    secondary
                  />
                )}
              </div>
            ) : (
              <IconWrapper wrapperClassName="relative flex items-center gap-2">
                <ReadingStreakIcon secondary={hasReadToday} />
                {!isTimezoneOk && (
                  <WarningIcon className="!mr-0 text-raw-cheese-40" secondary />
                )}
              </IconWrapper>
            )
          }
          variant={
            compact || isLaptop || isMobile
              ? ButtonVariant.Tertiary
              : ButtonVariant.Float
          }
          onClick={handleToggle}
          onPointerEnter={showsPopup ? ReadingStreakPopup.preload : undefined}
          className={classnames(
            isLaptopLayout ? 'gap-0.5' : 'gap-1',
            className,
          )}
          size={!compact && !isMobile ? ButtonSize.Medium : ButtonSize.Small}
        >
          {streak?.current}
          {!compact && ' reading days'}
        </Button>
      </ConditionalWrapper>

      {isMobile && !isPhone && (
        <RootPortal>
          <Drawer
            displayCloseButton
            isOpen={shouldShowStreaks}
            onClose={handleToggle}
          >
            <ReadingStreakPopup
              streak={streak}
              fullWidth
              surface={StreakSoftBreakSurface.Drawer}
              onClose={closeStreaks}
            />
          </Drawer>
        </RootPortal>
      )}
      {isPhone && (
        <Drawer
          isOpen={shouldShowStreaks}
          onClose={handleToggle}
          appendOnRoot
          title="Current Streak"
          className={{ drawer: 'p-0' }}
        >
          {isPatchyEnabled ? (
            <PatchyStreakQuestsSection
              softBreakSurface={StreakSoftBreakSurface.Drawer}
              onClose={closeStreaks}
            />
          ) : (
            <StreakQuestsSection
              softBreakSurface={StreakSoftBreakSurface.Drawer}
              onClose={closeStreaks}
            />
          )}
        </Drawer>
      )}
    </>
  );
}
