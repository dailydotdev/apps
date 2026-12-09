import type { ReactElement } from 'react';
import React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import classNames from 'classnames';
import type { IconType } from '../buttons/Button';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { MedalBadgeIcon } from '../icons';
import { AlertColor, AlertDot } from '../AlertDot';
import { AttentionDot } from '../AttentionDot';
import { useAuthContext } from '../../contexts/AuthContext';
import { useSettingsContext } from '../../contexts/SettingsContext';
import { useConditionalFeature } from '../../hooks/useConditionalFeature';
import { profileAchievementsQueryOptions } from '../../hooks/profile/useProfileAchievements';
import { useTrackedAchievement } from '../../hooks/profile/useTrackedAchievement';
import { useAchievementTracker } from '../../hooks/profile/useAchievementTracker';
import { getTargetCount } from '../../graphql/user/achievements';
import { useLaptopLayout } from '../../hooks/layout/useLaptopLayout';
import { useLazyModal } from '../../hooks/useLazyModal';
import { achievementTrackingWidgetFeature } from '../../lib/featureManagement';
import { shouldShowAchievementTracker } from '../../lib/achievements';
import { LazyImage } from '../LazyImage';
import { LazyModal } from '../modals/common/types';
import HoverCard from '../cards/common/HoverCard';
import { AchievementCard } from '../../features/profile/components/achievements/AchievementCard';
import { Tooltip } from '../tooltip/Tooltip';
import { ElementPlaceholder } from '../ElementPlaceholder';

function AchievementIcon({
  imgSrc,
  imgAlt,
  hasLabel,
}: {
  imgSrc: string;
  imgAlt: string;
  hasLabel: boolean;
}): ReactElement {
  return (
    <LazyImage
      imgSrc={imgSrc}
      imgAlt={imgAlt}
      className={classNames('size-5 rounded-6 object-cover', {
        'mr-2': hasLabel,
      })}
    />
  );
}

export function AchievementTrackerPanel(): ReactElement | null {
  const { user } = useAuthContext();
  const { value: isAchievementTrackingWidgetEnabled } = useConditionalFeature({
    feature: achievementTrackingWidgetFeature,
    shouldEvaluate: !!user,
  });
  const { trackedAchievement } = useTrackedAchievement(
    undefined,
    isAchievementTrackingWidgetEnabled === true,
  );

  if (!user || isAchievementTrackingWidgetEnabled !== true) {
    return null;
  }

  if (!trackedAchievement || trackedAchievement.unlockedAt) {
    return null;
  }

  return (
    <div className="px-3 pt-1">
      <div className="overflow-hidden rounded-12 bg-background-popover">
        <AchievementCard userAchievement={trackedAchievement} />
      </div>
    </div>
  );
}

interface AchievementTrackerButtonProps {
  // The widget rail's style: Tertiary Small, an outlined medal, the shared
  // attention dot, and the count as the label with the sentence in its name.
  quiet?: boolean;
}

export function AchievementTrackerButton({
  quiet = false,
}: AchievementTrackerButtonProps = {}): ReactElement | null {
  const queryClient = useQueryClient();
  const { openModal, closeModal } = useLazyModal();
  const { user } = useAuthContext();
  const { optOutAchievements } = useSettingsContext();
  const isLaptopLayout = useLaptopLayout();
  const {
    value: isAchievementTrackingWidgetEnabled,
    isLoading: isAchievementTrackingWidgetLoading,
  } = useConditionalFeature({
    feature: achievementTrackingWidgetFeature,
    shouldEvaluate: !!user,
  });
  const isExperimentEnabled = isAchievementTrackingWidgetEnabled === true;
  const {
    unlockedCount,
    totalCount,
    isPending: isAchievementsPending,
  } = useAchievementTracker(
    isExperimentEnabled && !isAchievementTrackingWidgetLoading,
  );

  const shouldRender = shouldShowAchievementTracker({
    isExperimentEnabled,
    unlockedCount,
    totalCount,
  });
  const shouldQueryTrackedAchievement =
    !!user &&
    !isAchievementTrackingWidgetLoading &&
    !isAchievementsPending &&
    shouldRender;
  const {
    trackedAchievement,
    trackAchievement,
    untrackAchievement,
    isPending: isTrackedAchievementPending,
    isTrackPending,
    isUntrackPending,
  } = useTrackedAchievement(undefined, shouldQueryTrackedAchievement);

  const isTrackingAchievement =
    !!trackedAchievement && !trackedAchievement.unlockedAt;
  const targetCount = isTrackingAchievement
    ? getTargetCount(trackedAchievement.achievement)
    : 1;
  const progressValue = isTrackingAchievement
    ? Math.min(trackedAchievement.progress, targetCount)
    : 0;
  const showAttentionDot =
    !isTrackedAchievementPending && !isTrackingAchievement;
  const isTrackerUpdating = isTrackPending || isUntrackPending;

  const progressSentence = (() => {
    if (!isTrackingAchievement) {
      return undefined;
    }

    if (targetCount <= 1) {
      return trackedAchievement.achievement?.unit;
    }

    const { unit } = trackedAchievement.achievement;

    return unit
      ? `${progressValue} of ${targetCount} ${unit}`
      : `${progressValue} of ${targetCount}`;
  })();
  const quietLabel =
    isTrackingAchievement && targetCount > 1
      ? `${progressValue}/${targetCount}`
      : undefined;
  const buttonLabel = quiet ? quietLabel : progressSentence;
  const hasButtonLabel = !!buttonLabel;

  const handleTrack = async (achievementId: string) => {
    await trackAchievement(achievementId);
    closeModal();
  };

  const handleUntrack = async () => {
    await untrackAchievement();
    closeModal();
  };

  const prefetchAchievements = () =>
    queryClient.prefetchQuery(profileAchievementsQueryOptions(user));

  const handleClick = async () => {
    const achievements = await queryClient
      .fetchQuery(profileAchievementsQueryOptions(user))
      .catch(() => []);

    openModal({
      type: LazyModal.AchievementPicker,
      props: {
        achievements,
        trackedAchievementId: trackedAchievement?.achievement.id,
        onTrack: handleTrack,
        onUntrack: handleUntrack,
      },
    });
  };

  if (!user || isAchievementTrackingWidgetLoading || optOutAchievements) {
    return null;
  }

  if (!isExperimentEnabled) {
    return null;
  }

  const isSmall = quiet || isLaptopLayout;

  if (isAchievementsPending) {
    return (
      <ElementPlaceholder
        data-testid="achievement-tracker-skeleton"
        className={
          isSmall
            ? 'h-8 w-8 animate-pulse rounded-10'
            : 'h-10 w-10 animate-pulse rounded-12'
        }
      />
    );
  }

  if (!shouldRender) {
    return null;
  }

  if (isTrackedAchievementPending) {
    return (
      <ElementPlaceholder
        data-testid="achievement-tracker-skeleton"
        className={
          isSmall
            ? 'h-8 w-8 animate-pulse rounded-10'
            : 'h-10 w-10 animate-pulse rounded-12'
        }
      />
    );
  }

  const trackedLabel = quiet
    ? [trackedAchievement?.achievement.name, progressSentence]
        .filter(Boolean)
        .join(', ')
    : `${trackedAchievement?.achievement.name}${
        targetCount > 1 ? ` (${progressValue} of ${targetCount})` : ''
      }`;

  const buttonContent = (
    <div className="relative">
      <Button
        size={isSmall ? ButtonSize.Small : ButtonSize.Medium}
        variant={ButtonVariant.Tertiary}
        className={(() => {
          if (quiet || !isLaptopLayout) {
            return undefined;
          }
          return hasButtonLabel
            ? '!h-8 !rounded-10 !border-transparent !bg-transparent !px-3 hover:!bg-surface-hover'
            : '!size-8 !rounded-10 !border-transparent !bg-transparent !p-0 hover:!bg-surface-hover';
        })()}
        icon={
          (isTrackingAchievement ? (
            <AchievementIcon
              imgSrc={trackedAchievement.achievement.image}
              imgAlt={trackedAchievement.achievement.name}
              hasLabel={hasButtonLabel && !quiet}
            />
          ) : (
            <MedalBadgeIcon secondary={quiet} />
          )) as unknown as IconType
        }
        onClick={handleClick}
        onPointerEnter={prefetchAchievements}
        onFocus={prefetchAchievements}
        disabled={isTrackerUpdating}
        aria-label={
          isTrackingAchievement ? trackedLabel : 'Track an achievement'
        }
      >
        {buttonLabel || undefined}
      </Button>
      {showAttentionDot && quiet && <AttentionDot />}
      {showAttentionDot && !quiet && (
        <AlertDot
          color={AlertColor.Bun}
          className="pointer-events-none right-2 top-2 border border-background-default"
        />
      )}
    </div>
  );

  if (!isTrackingAchievement) {
    return (
      <Tooltip content="Track achievement" side="bottom">
        {buttonContent}
      </Tooltip>
    );
  }

  return (
    <HoverCard openDelay={300} sideOffset={8} trigger={buttonContent}>
      <div className="w-80 overflow-hidden rounded-16 bg-background-popover">
        <AchievementCard userAchievement={trackedAchievement} />
      </div>
    </HoverCard>
  );
}
