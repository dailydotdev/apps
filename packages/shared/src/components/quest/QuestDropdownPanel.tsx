import classNames from 'classnames';
import type { ReactElement } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  ButtonColor,
  ButtonSize,
  ButtonVariant,
} from '../buttons/Button';
import { IconSize } from '../Icon';
import { DevPlusIcon } from '../icons';
import type { QuestType, UserQuest } from '../../graphql/quests';
import { useOpenQuestRefresh } from '../../hooks/useRefreshQuest';
import type { useQuestDashboard } from '../../hooks/useQuestDashboard';
import { usePlusSubscription } from '../../hooks/usePlusSubscription';
import { useAuthContext } from '../../contexts/AuthContext';
import { useLogContext } from '../../contexts/LogContext';
import { plusUrl } from '../../lib/constants';
import { getQuestDestination } from './questDestinations';
import Link from '../utilities/Link';
import { AuthTriggers } from '../../lib/auth';
import { LogEvent, TargetId, TargetType } from '../../lib/log';
import { WeeklyQuestResetTimer } from './WeeklyQuestResetTimer';
import type { QuestDestination } from './QuestCard';
import { QuestCard } from './QuestCard';
import type { QuestRewardSource } from './QuestRewardAnimations';

export const QuestSection = ({
  title,
  quests,
  onClaim,
  onDestinationClick,
  showLevelSystem,
  claimingQuestId,
  animatingClaimRotationIds,
  claimedStampRotationIds,
  animatingClaimedStampRotationIds,
  deferredClaimedStampRotationIds,
  emptyLabel = 'No active quests yet.',
  layout = 'stack',
  initialVisibleCount,
  showMoreLabel = 'Show more',
  showLessLabel = 'Show less',
  headerAddon,
  onRefresh,
}: {
  title: string;
  quests: UserQuest[];
  onClaim: (
    userQuestId: string,
    questId: string,
    questType: QuestType,
    rewardSources: QuestRewardSource[],
    claimRotationId: string,
  ) => void;
  onDestinationClick: (destination: QuestDestination) => void;
  showLevelSystem: boolean;
  claimingQuestId?: string;
  animatingClaimRotationIds: Set<string>;
  claimedStampRotationIds: Set<string>;
  animatingClaimedStampRotationIds: Set<string>;
  deferredClaimedStampRotationIds: Set<string>;
  emptyLabel?: string;
  layout?: 'stack' | 'grid';
  initialVisibleCount?: number;
  showMoreLabel?: string;
  showLessLabel?: string;
  headerAddon?: ReactElement;
  onRefresh?: (quest: UserQuest) => void;
}): ReactElement => {
  const [isExpanded, setIsExpanded] = useState(false);
  const canToggleExpanded =
    typeof initialVisibleCount === 'number' &&
    quests.length > initialVisibleCount;
  const visibleQuests =
    canToggleExpanded && !isExpanded
      ? quests.slice(0, initialVisibleCount)
      : quests;

  const titleHeading = (
    <h4 className="font-bold text-text-primary typo-callout">{title}</h4>
  );
  // Only wrap the title when there is an addon to place beside it, so sections
  // without one keep their original DOM (consumers query the heading's sibling).
  const header = headerAddon ? (
    <div className="flex items-center justify-between gap-2">
      {titleHeading}
      {headerAddon}
    </div>
  ) : (
    titleHeading
  );

  if (!quests.length) {
    return (
      <section className="flex flex-col gap-2">
        {header}
        <p className="text-text-tertiary typo-caption1">{emptyLabel}</p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-2">
      {header}

      <div
        className={classNames(
          layout === 'grid'
            ? 'grid gap-4 tablet:grid-cols-2'
            : 'flex flex-col gap-2',
        )}
      >
        {visibleQuests.map((quest) => (
          <QuestCard
            key={quest.rotationId}
            quest={quest}
            onClaim={onClaim}
            destination={getQuestDestination(quest.quest)}
            onDestinationClick={onDestinationClick}
            showLevelSystem={showLevelSystem}
            isClaiming={claimingQuestId === quest.userQuestId}
            isClaimAnimating={animatingClaimRotationIds.has(quest.rotationId)}
            showClaimedStamp={claimedStampRotationIds.has(quest.rotationId)}
            animateClaimedStamp={animatingClaimedStampRotationIds.has(
              quest.rotationId,
            )}
            suppressPersistedClaimedStamp={deferredClaimedStampRotationIds.has(
              quest.rotationId,
            )}
            onRefresh={onRefresh}
          />
        ))}
      </div>

      {canToggleExpanded && (
        <Button
          variant={ButtonVariant.Tertiary}
          size={ButtonSize.Small}
          onClick={() => setIsExpanded((current) => !current)}
          className="w-fit"
          aria-expanded={isExpanded}
        >
          {isExpanded ? showLessLabel : showMoreLabel}
        </Button>
      )}
    </section>
  );
};

function QuestPlusUnlockButton(): ReactElement | null {
  const { isLoggedIn, showLogin } = useAuthContext();
  const { isPlus, logSubscriptionEvent } = usePlusSubscription();

  const onClick = useCallback(
    (e: React.MouseEvent) => {
      if (!isLoggedIn) {
        e.preventDefault();
        showLogin({ trigger: AuthTriggers.Plus });
        return;
      }

      logSubscriptionEvent({
        event_name: LogEvent.UpgradeSubscription,
        target_id: TargetId.QuestDropdown,
      });
    },
    [isLoggedIn, logSubscriptionEvent, showLogin],
  );

  if (isPlus) {
    return null;
  }

  return (
    <Link passHref href={plusUrl}>
      <Button
        tag="a"
        size={ButtonSize.Small}
        color={ButtonColor.Avocado}
        variant={ButtonVariant.Primary}
        className="!flex-none"
        onClick={onClick}
      >
        Unlock
      </Button>
    </Link>
  );
}

const PlusQuestSectionHeader = (): ReactElement => {
  const { isPlus } = usePlusSubscription();

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div
        aria-hidden
        className="flex w-full items-center gap-3"
        role="presentation"
      >
        <span className="h-px flex-1 bg-border-subtlest-tertiary" />
        <DevPlusIcon
          secondary
          size={IconSize.Medium}
          className="text-action-plus-default"
        />
        <span className="h-px flex-1 bg-border-subtlest-tertiary" />
      </div>
      {!isPlus && (
        <>
          <p className="max-w-72 text-text-secondary typo-callout">
            Plus users have two additional quest slots
          </p>
          <QuestPlusUnlockButton />
        </>
      )}
    </div>
  );
};

export interface QuestDropdownPanelProps {
  showLevelSystem: boolean;
  renderedLevel: number;
  data?: ReturnType<typeof useQuestDashboard>['data'];
  isPending: boolean;
  isError: boolean;
  claimingQuestId?: string;
  animatingClaimRotationIds: Set<string>;
  claimedStampRotationIds: Set<string>;
  animatingClaimedStampRotationIds: Set<string>;
  deferredClaimedStampRotationIds: Set<string>;
  onClaim: (
    userQuestId: string,
    questId: string,
    questType: QuestType,
    rewardSources: QuestRewardSource[],
    claimRotationId: string,
  ) => void;
  onDestinationClick: (destination: QuestDestination) => void;
}

export const QuestDropdownPanel = ({
  showLevelSystem,
  renderedLevel,
  data,
  isPending,
  isError,
  claimingQuestId,
  animatingClaimRotationIds,
  claimedStampRotationIds,
  animatingClaimedStampRotationIds,
  deferredClaimedStampRotationIds,
  onClaim,
  onDestinationClick,
}: QuestDropdownPanelProps): ReactElement => {
  const { logEvent } = useLogContext();
  const openQuestRefresh = useOpenQuestRefresh({
    targetId: TargetId.QuestDropdown,
  });

  useEffect(() => {
    logEvent({
      event_name: LogEvent.Impression,
      target_type: TargetType.Quest,
    });
  }, [logEvent]);

  return (
    <div className="flex flex-col">
      <header className="flex flex-col gap-2 border-b border-border-subtlest-tertiary p-3">
        <p className="font-bold text-text-primary typo-callout">Quests</p>
        {showLevelSystem && (
          <div className="flex items-center justify-between gap-2 text-text-tertiary typo-caption1">
            <span>Level {renderedLevel}</span>
            {data?.level && (
              <span>
                {data.level.xpInLevel}/
                {data.level.xpInLevel + data.level.xpToNextLevel} XP
              </span>
            )}
          </div>
        )}
      </header>

      <div className="flex flex-col gap-4 p-3">
        {isPending && (
          <p className="text-text-tertiary typo-caption1">Loading quests...</p>
        )}

        {isError && !data && (
          <p className="text-text-tertiary typo-caption1">
            Quests are unavailable right now.
          </p>
        )}

        {!isPending && data && (
          <>
            <QuestSection
              title="Daily"
              quests={data.daily.regular}
              showLevelSystem={showLevelSystem}
              onDestinationClick={onDestinationClick}
              claimingQuestId={claimingQuestId}
              onRefresh={openQuestRefresh}
              animatingClaimRotationIds={animatingClaimRotationIds}
              claimedStampRotationIds={claimedStampRotationIds}
              animatingClaimedStampRotationIds={
                animatingClaimedStampRotationIds
              }
              deferredClaimedStampRotationIds={deferredClaimedStampRotationIds}
              onClaim={onClaim}
            />
            <QuestSection
              title="Weekly"
              quests={data.weekly.regular}
              showLevelSystem={showLevelSystem}
              onDestinationClick={onDestinationClick}
              claimingQuestId={claimingQuestId}
              onRefresh={openQuestRefresh}
              animatingClaimRotationIds={animatingClaimRotationIds}
              claimedStampRotationIds={claimedStampRotationIds}
              animatingClaimedStampRotationIds={
                animatingClaimedStampRotationIds
              }
              deferredClaimedStampRotationIds={deferredClaimedStampRotationIds}
              onClaim={onClaim}
              headerAddon={<WeeklyQuestResetTimer />}
            />
            {(data.daily.plus.length > 0 || data.weekly.plus.length > 0) && (
              <section className="flex flex-col gap-4">
                <PlusQuestSectionHeader />
                <QuestSection
                  title="Daily"
                  quests={data.daily.plus}
                  showLevelSystem={showLevelSystem}
                  onDestinationClick={onDestinationClick}
                  claimingQuestId={claimingQuestId}
                  onRefresh={openQuestRefresh}
                  animatingClaimRotationIds={animatingClaimRotationIds}
                  claimedStampRotationIds={claimedStampRotationIds}
                  animatingClaimedStampRotationIds={
                    animatingClaimedStampRotationIds
                  }
                  deferredClaimedStampRotationIds={
                    deferredClaimedStampRotationIds
                  }
                  onClaim={onClaim}
                  emptyLabel="No active plus quests yet."
                />
                <QuestSection
                  title="Weekly"
                  quests={data.weekly.plus}
                  showLevelSystem={showLevelSystem}
                  onDestinationClick={onDestinationClick}
                  claimingQuestId={claimingQuestId}
                  onRefresh={openQuestRefresh}
                  animatingClaimRotationIds={animatingClaimRotationIds}
                  claimedStampRotationIds={claimedStampRotationIds}
                  animatingClaimedStampRotationIds={
                    animatingClaimedStampRotationIds
                  }
                  deferredClaimedStampRotationIds={
                    deferredClaimedStampRotationIds
                  }
                  onClaim={onClaim}
                  emptyLabel="No active plus quests yet."
                  headerAddon={<WeeklyQuestResetTimer />}
                />
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};
