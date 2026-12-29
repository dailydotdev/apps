import type { ReactElement } from 'react';
import React, { useMemo } from 'react';
import { Tooltip } from '../tooltip/Tooltip';
import {
  getDaysUntilWeeklyQuestReset,
  getWeeklyQuestPeriodEnd,
} from '../../lib/date';
import { DEFAULT_TIMEZONE, dateFormatInTimezone } from '../../lib/timezones';

export const WeeklyQuestResetTimer = (): ReactElement => {
  const { label, tooltip } = useMemo(() => {
    const now = new Date();
    // Period end is a UTC instant, so format in UTC to keep the calendar date
    // aligned with the days-remaining count.
    const formattedDate = dateFormatInTimezone(
      getWeeklyQuestPeriodEnd(now),
      'EEE, MMM d',
      DEFAULT_TIMEZONE,
    );

    return {
      label: `${getDaysUntilWeeklyQuestReset(now)}d left`,
      tooltip: `Weekly quests reset ${formattedDate}`,
    };
  }, []);

  return (
    <Tooltip content={tooltip} side="top">
      <span className="text-text-secondary typo-footnote">{label}</span>
    </Tooltip>
  );
};

export default WeeklyQuestResetTimer;
