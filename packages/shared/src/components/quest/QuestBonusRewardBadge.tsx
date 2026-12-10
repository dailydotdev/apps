import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import type { QuestReward, UserQuest } from '../../graphql/quests';
import { getQuestBonusRewards } from '../../graphql/quests';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { CoreIcon, RefreshIcon, SparkleIcon } from '../icons';
import { IconSize } from '../Icon';

export const getQuestBonusMultiplier = (
  quest: UserQuest,
  rewards?: QuestReward[],
): number => {
  const bonusRewards = getQuestBonusRewards(quest, rewards);

  return bonusRewards.length
    ? Math.max(...bonusRewards.map(({ multiplier }) => multiplier))
    : 1;
};

// Gold tier: a quest with a bonus gets a gold-tinted row with a gold edge.
export const getQuestBonusContainerClassName = (
  hasBonus: boolean,
): string | undefined =>
  hasBonus
    ? 'bg-[linear-gradient(90deg,color-mix(in_srgb,var(--theme-accent-cheese-default)_18%,transparent),transparent_90%)] shadow-[inset_2px_0_0_var(--theme-accent-cheese-default)]'
    : undefined;

export const QuestBonusRewardBadge = ({
  quest,
  rewards,
  compact = false,
}: {
  quest: UserQuest;
  rewards?: QuestReward[];
  /** Drops the label text where space is tight (the sidebar rewards line). */
  compact?: boolean;
}): ReactElement | null => {
  const multiplier = getQuestBonusMultiplier(quest, rewards);

  if (multiplier <= 1) {
    return null;
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-6 bg-accent-cheese-default px-1.5 py-0.5 font-bold text-raw-pepper-90 typo-caption2">
      <SparkleIcon size={IconSize.XXSmall} />
      {multiplier}x{compact ? '' : ' rewards'}
    </span>
  );
};

// Swap shows its price. The compact variant (sidebar rows) drops the label
// and keeps just the swap glyph and the Cores cost.
export const QuestSwapButton = ({
  quest,
  onRefresh,
  className,
  compact = false,
}: {
  quest: UserQuest;
  onRefresh?: (quest: UserQuest) => void;
  className?: string;
  compact?: boolean;
}): ReactElement => {
  const cost = quest.refreshCost ?? 0;

  return (
    <Button
      type="button"
      size={ButtonSize.XSmall}
      variant={ButtonVariant.Float}
      icon={<RefreshIcon />}
      aria-label={`Swap quest for ${cost} Cores`}
      title={compact ? `Swap quest for ${cost} Cores` : undefined}
      onClick={() => onRefresh?.(quest)}
      className={classNames('relative z-1 !flex-none', className)}
    >
      {!compact && 'Swap'}
      <CoreIcon
        className={classNames(
          '!size-3.5 text-accent-cheese-default',
          !compact && 'ml-1',
        )}
      />
      {cost}
    </Button>
  );
};
