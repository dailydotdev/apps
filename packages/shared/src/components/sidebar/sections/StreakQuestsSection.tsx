import type { ReactElement, ReactNode } from 'react';
import React, { useMemo, useState } from 'react';
import classNames from 'classnames';
import { ArrowIcon, SettingsIcon } from '../../icons';
import { webappUrl } from '../../../lib/constants';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useSettingsContext } from '../../../contexts/SettingsContext';
import { useStreakRingState } from '../../../hooks/streaks/useStreakRingState';
import { useStreakSoftBreak } from '../../../hooks/streaks/useStreakSoftBreak';
import {
  StreakSoftBreakHero,
  StreakSoftBreakSurface,
} from '../../streak/StreakSoftBreakHero';
import { StreakMonthCalendar } from '../../streak/popup/StreakMonthCalendar';
import { StreakResetReason } from '../../streak/StreakResetReason';
import { StreakPauseBanner } from '../../streak/StreakPauseBanner';
import { StreakGoalProgress } from '../../streak/StreakGoalProgress';
import { StreakFreezeRow } from '../../streak/popup/StreakFreezeRow';
import { CompactQuestList } from '../../quest/CompactQuestList';
import { useQuestDashboard } from '../../../hooks/useQuestDashboard';
import { HorizontalSeparator } from '../../utilities';
import { railDividerBorderClass } from '../common';
import Link from '../../utilities/Link';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '../../typography/Typography';
import { IconSize } from '../../Icon';
import { Tooltip } from '../../tooltip/Tooltip';
import { DEFAULT_TIMEZONE } from '../../../lib/timezones';
import { formatDatePattern } from '../../../lib/dateFormat';
import { Origin } from '../../../lib/log';
import { PatchyPanelHeader } from '../../../features/patchy/PatchyPanelHeader';
import type { PatchyMood } from '../../../features/patchy/patchyConfig';

const QuestsGroup = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}): ReactElement => {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div className="group/section flex flex-col">
      <div className="flex min-h-9 shrink-0 items-center px-3">
        <button
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          aria-label={`Toggle ${title}`}
          aria-expanded={isOpen}
          className="flex items-center gap-1 rounded-6 px-1 py-0.5 transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          <span className="text-text-quaternary typo-callout">{title}</span>
          <ArrowIcon
            size={IconSize.XXSmall}
            className={classNames(
              'text-text-quaternary opacity-0 transition-[transform,opacity] duration-200 group-focus-within/section:opacity-100 group-hover/section:opacity-100',
              isOpen ? 'rotate-180' : 'rotate-90',
            )}
          />
        </button>
      </div>
      <div
        className={classNames(
          'grid transition-[grid-template-rows,opacity] duration-300',
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          {/* px-3 so the quest rows' hover pills inset like every other v2
              panel list (mx-3 ≈ 12px). */}
          <div className="px-3 pb-2">{children}</div>
        </div>
      </div>
    </div>
  );
};

// The streak rail tab's panel: a big current-streak hero with the 30-day
// calendar, then the daily and weekly quests. The single gear opens the combined
// Streaks & gamification settings (kept under /game-center/* so this panel
// stays active). The Game Center and separate Quests-settings links are gone —
// clicking the tab itself opens Game Center, and the two settings pages are now
// one, so neither needs repeating here.
export interface StreakQuestsSectionProps {
  softBreakSurface?: StreakSoftBreakSurface;
  onClose?: () => void;
  // Set when Patchy is on (laptop rail panel, phone streak drawer).
  patchyMood?: PatchyMood;
}

export const StreakQuestsSection = ({
  softBreakSurface = StreakSoftBreakSurface.Sidebar,
  onClose,
  patchyMood,
}: StreakQuestsSectionProps = {}): ReactElement => {
  const { user } = useAuthContext();
  const { optOutQuestSystem } = useSettingsContext();
  const {
    isEnabled: isStreakEnabled,
    count,
    streak,
    goalProgress,
  } = useStreakRingState();
  const { data: questDashboard } = useQuestDashboard({
    enabled: !optOutQuestSystem,
  });
  const { isSoftBreak } = useStreakSoftBreak(streak);
  const timezone = user?.timezone ?? DEFAULT_TIMEZONE;
  // Compact label (e.g. "Jun 23") — no year; the full date with year lives in
  // the hover tooltip so the strip stays tidy day-to-day.
  const todayLabel = useMemo(() => formatDatePattern(new Date(), 'MMM d'), []);
  const fullDateLabel = useMemo(
    () => formatDatePattern(new Date(), 'MMMM d, yyyy'),
    [],
  );
  // The streak hero only shows when reading streaks are on. When it's off the
  // panel is quests-only (and the panel title is already "Daily Quests").
  const heroShown = isStreakEnabled && !!streak;

  return (
    // h-full + flex so the hero stays fixed and the quest list fills the rest of
    // the panel, scrolling inside its own area (the Nav is stretched to the
    // scroll wrapper for this panel — see SidebarDesktopV2 `isStreakPanel`).
    <div className="flex h-full min-h-0 flex-col">
      {patchyMood && (
        <PatchyPanelHeader mood={patchyMood} onNavigate={onClose} />
      )}
      {/* Reading streak — the hero. */}
      {heroShown && (
        <>
          <div className="flex shrink-0 flex-col px-4 pb-4 pt-1">
            <div className="flex items-start justify-between">
              {isSoftBreak ? (
                <StreakSoftBreakHero
                  max={streak.max}
                  surface={softBreakSurface}
                  onStartAgain={onClose}
                  className="min-w-0"
                />
              ) : (
                <Typography
                  type={TypographyType.Title1}
                  color={TypographyColor.Primary}
                  bold
                  className="tabular-nums leading-none"
                >
                  {count}
                </Typography>
              )}
              <Link href={`${webappUrl}game-center/settings`} passHref>
                <a
                  aria-label="Streak & gamification settings"
                  className="focus-outline -mr-1 flex size-8 items-center justify-center rounded-10 text-text-tertiary transition-colors hover:bg-surface-hover hover:text-text-primary"
                >
                  <SettingsIcon size={IconSize.Small} />
                </a>
              </Link>
            </div>
            {/* The panel title already reads "Current Streak", so this is just
                the supporting longest/total stat under the big count. */}
            <Typography
              type={TypographyType.Caption1}
              color={TypographyColor.Tertiary}
              className="mt-1 tabular-nums"
            >
              {streak.max} Longest · {streak.total} Total
            </Typography>
            <StreakGoalProgress progress={goalProgress} className="mt-3" />
            <div className="mb-5 mt-5 flex items-center justify-between gap-2">
              {/* The Tooltip trigger MUST be a stable DOM element. Using the
                Typography component directly here crashed the panel: Typography
                re-creates its rendered element every render (classed()), so as
                Radix's asChild trigger it remounted the node each render and
                thrashed Radix's anchor ref → "Maximum update depth exceeded". A
                plain <span> trigger is stable; the Typography lives inside it. */}
              <Tooltip side="top" content={fullDateLabel}>
                <div className="min-w-0">
                  <Typography
                    type={TypographyType.Caption1}
                    color={TypographyColor.Primary}
                    bold
                    truncate
                    className="min-w-0"
                  >
                    Today, {todayLabel}
                  </Typography>
                </div>
              </Tooltip>
              <Typography
                type={TypographyType.Caption1}
                color={TypographyColor.Tertiary}
                className="shrink-0"
              >
                {timezone}
              </Typography>
            </div>
            <StreakMonthCalendar streak={streak} />
            <StreakResetReason
              streak={streak}
              origin={Origin.Sidebar}
              className="mt-3"
            />
            <StreakPauseBanner streak={streak} className="mt-3" />
          </div>
          {/* Streak-freeze balance + purchase entry (same self-gated row the
              streak popup shows) so v2 users keep the freeze feature in their
              streak surface. Renders null when the feature is off. */}
          {/* Both separators use the same inset so the freeze row is framed
              consistently. The row's own full-bleed top border ran edge to edge
              while this one is inset by 12px, which read as two different
              rules. */}
          <HorizontalSeparator
            className={classNames(
              'mx-3 mt-3 w-auto shrink-0',
              railDividerBorderClass,
            )}
          />
          <StreakFreezeRow variant="panel" />
          {!optOutQuestSystem && (
            <HorizontalSeparator
              className={classNames(
                'mx-3 w-auto shrink-0',
                railDividerBorderClass,
              )}
            />
          )}
        </>
      )}

      {/* Quests, daily then weekly, scrolling together below the fixed hero.
          When the streak hero is shown the daily list gets its own "Daily
          quests" header (the panel title is "Current Streak"); when streaks are
          off the panel title is already "Daily Quests", so the daily list
          stands alone with no redundant header. */}
      <div
        className={classNames(
          'min-h-0 flex-1 overflow-y-auto',
          !heroShown && 'pt-2',
        )}
      >
        {questDashboard && !optOutQuestSystem && (
          <>
            {heroShown ? (
              <QuestsGroup title="Daily quests">
                <CompactQuestList period="daily" />
              </QuestsGroup>
            ) : (
              <div className="px-3 pb-2">
                <CompactQuestList period="daily" />
              </div>
            )}
            <QuestsGroup title="Weekly quests">
              <CompactQuestList period="weekly" />
            </QuestsGroup>
          </>
        )}
      </div>
    </div>
  );
};
