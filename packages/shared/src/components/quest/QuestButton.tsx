import classNames from 'classnames';
import type { CSSProperties, ReactElement } from 'react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/router';
import { Popover, PopoverTrigger } from '@radix-ui/react-popover';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { Bubble } from '../tooltips/utils';
import { IconSize } from '../Icon';
import { TourIcon } from '../icons';
import type { QuestLevel, QuestType } from '../../graphql/quests';
import { QuestRewardType } from '../../graphql/quests';
import { useClaimQuestReward } from '../../hooks/useClaimQuestReward';
import {
  getClaimableQuestCount,
  useQuestDashboard,
} from '../../hooks/useQuestDashboard';
import { useAuthContext } from '../../contexts/AuthContext';
import { useSettingsContext } from '../../contexts/SettingsContext';
import { getQuestDestinationUrl } from './questDestinations';
import { RootPortal } from '../tooltips/Portal';
import { QUEST_REWARD_COUNTER_EVENT } from '../../lib/questRewardAnimation';
import type { QuestRewardCounterEventDetail } from '../../lib/questRewardAnimation';
import { PopoverContent } from '../popover/Popover';
import { Tooltip } from '../tooltip/Tooltip';
import { useScrollFade } from '../../hooks/useScrollFade';
import { useIsPhone } from '../../hooks/useViewSize';
import { Drawer } from '../drawers/Drawer';
import type { QuestDestination } from './QuestCard';
import {
  QUEST_CLAIMED_STAMP_ANIMATION_MS,
  QUEST_CLAIMED_STAMP_REVEAL_DELAY_MS,
} from './questClaimTiming';
import { lazyComponent, preloadOnIdle } from '../../lib/lazyComponent';
import {
  QuestRewardFlightLayer,
  buildQuestRewardFlights,
  getQuestRewardHitAt,
  QUEST_REWARD_LAYER_Z_INDEX,
  type QuestRewardFlight,
  type QuestRewardSource,
} from './QuestRewardAnimations';

export type { QuestDestination } from './QuestCard';

// The panel and its quest cards load when the browser is idle; until then the
// trigger is all the header needs.
const QuestDropdownPanel = lazyComponent(() =>
  import(
    /* webpackChunkName: "questDropdownPanel" */ './QuestDropdownPanel'
  ).then((mod) => mod.QuestDropdownPanel),
);

const getLevelProgress = (level: QuestLevel) => {
  const totalForLevel = level.xpInLevel + level.xpToNextLevel;

  if (!totalForLevel) {
    return 0;
  }

  return Math.min(100, (level.xpInLevel / totalForLevel) * 100);
};

const QUEST_LEVEL_PROGRESS_SIZE = 40;
const QUEST_LEVEL_PROGRESS_STROKE = 4;
const QUEST_LEVEL_FIREWORK_PARTICLE_COUNT = 18;
const QUEST_LEVEL_FIREWORK_BURST_DELAY_MS = 120;
const QUEST_LEVEL_FIREWORK_PARTICLE_DURATION_MS = 780;
const QUEST_LEVEL_FIREWORK_PRIMARY_BURST_RADIUS = 48;
const QUEST_LEVEL_FIREWORK_SECONDARY_BURST_RADIUS = 38;
const QUEST_LEVEL_FIREWORK_DISTANCE_VARIATION_STEPS = 5;
const QUEST_LEVEL_FIREWORK_DISTANCE_STEP_PX = 4;
const QUEST_LEVEL_FIREWORK_BURST_DISTANCE_OFFSET_PX = 3;
const QUEST_LEVEL_PROGRESS_SPIKE_SETTLE_MS = 90;

type QuestRewardFlightLayerState = {
  claimRotationId: string;
  flights: QuestRewardFlight[];
};

type QuestLevelFireworkParticle = {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  delayMs: number;
  durationMs: number;
  hue: number;
};

const buildQuestLevelFireworkParticles = (): QuestLevelFireworkParticle[] => {
  if (typeof document === 'undefined') {
    return [];
  }

  const target = document.querySelector<HTMLElement>(
    `[data-reward-target="${QuestRewardType.Xp}"]`,
  );

  if (!target) {
    return [];
  }

  const targetRect = target.getBoundingClientRect();
  const centerX = targetRect.left + targetRect.width / 2;
  const centerY = targetRect.top + targetRect.height / 2;
  const startedAt = Date.now();
  const bursts = [
    {
      count: QUEST_LEVEL_FIREWORK_PARTICLE_COUNT,
      delayMs: 0,
      radius: QUEST_LEVEL_FIREWORK_PRIMARY_BURST_RADIUS,
    },
    {
      count: Math.round(QUEST_LEVEL_FIREWORK_PARTICLE_COUNT * 0.67),
      delayMs: QUEST_LEVEL_FIREWORK_BURST_DELAY_MS,
      radius: QUEST_LEVEL_FIREWORK_SECONDARY_BURST_RADIUS,
    },
  ];

  return bursts.flatMap((burst, burstIndex) =>
    Array.from({ length: burst.count }, (_, index) => {
      const angleOffset = burstIndex === 0 ? 0 : Math.PI / burst.count;
      const angle = (Math.PI * 2 * index) / burst.count + angleOffset;
      const distance =
        burst.radius +
        (index % QUEST_LEVEL_FIREWORK_DISTANCE_VARIATION_STEPS) *
          QUEST_LEVEL_FIREWORK_DISTANCE_STEP_PX +
        burstIndex * QUEST_LEVEL_FIREWORK_BURST_DISTANCE_OFFSET_PX;

      return {
        id: `quest-level-firework-${startedAt.toString()}-${burstIndex.toString()}-${index.toString()}`,
        x: centerX,
        y: centerY,
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance,
        delayMs: burst.delayMs + index * 12,
        durationMs:
          QUEST_LEVEL_FIREWORK_PARTICLE_DURATION_MS + (index % 4) * 70,
        hue: 24 + ((index * 17 + burstIndex * 29) % 122),
      };
    }),
  );
};

const getQuestRewardCounterHitSchedule = ({
  flights,
  totalAmount,
}: {
  flights: QuestRewardFlight[];
  totalAmount: number;
}): Array<{ hitAt: number; delta: number }> => {
  if (!flights.length || totalAmount <= 0) {
    return [];
  }

  const sortedFlights = [...flights].sort((a, b) => a.delayMs - b.delayMs);
  const baseDelta = Math.floor(totalAmount / sortedFlights.length);
  let remainder = totalAmount % sortedFlights.length;

  return sortedFlights.map((flight) => {
    const hitAt = getQuestRewardHitAt(flight.delayMs);
    const delta = baseDelta + (remainder > 0 ? 1 : 0);

    if (remainder > 0) {
      remainder -= 1;
    }

    return { hitAt, delta };
  });
};

const QuestLevelFireworkLayer = ({
  particles,
  onDone,
}: {
  particles: QuestLevelFireworkParticle[];
  onDone: () => void;
}): ReactElement | null => {
  useEffect(() => {
    if (!particles.length) {
      return undefined;
    }

    const latestEnd = particles.reduce(
      (maxEnd, particle) =>
        Math.max(maxEnd, particle.delayMs + particle.durationMs),
      0,
    );
    const timeout = window.setTimeout(onDone, latestEnd + 120);

    return () => window.clearTimeout(timeout);
  }, [onDone, particles]);

  if (!particles.length) {
    return null;
  }

  return (
    <RootPortal>
      <div
        className="pointer-events-none fixed inset-0 !top-0"
        style={{ zIndex: QUEST_REWARD_LAYER_Z_INDEX }}
      >
        {particles.map((particle) => {
          const style = {
            left: `${particle.x}px`,
            top: `${particle.y}px`,
            color: `hsl(${particle.hue} 95% 62%)`,
            '--quest-level-firework-x': `${particle.dx}px`,
            '--quest-level-firework-y': `${particle.dy}px`,
          } as CSSProperties;

          return (
            <span
              key={particle.id}
              className="quest-level-firework-particle absolute"
              style={{
                ...style,
                animationDelay: `${particle.delayMs}ms`,
                animationDuration: `${particle.durationMs}ms`,
              }}
            />
          );
        })}
      </div>
    </RootPortal>
  );
};

interface QuestButtonProps {
  compact?: boolean;
  // The phone block: the compact ring at the shell's 38px, bare (no square
  // behind it), so it sits level with the squares beside it.
  shell?: boolean;
  panelOnly?: boolean;
}

export const QuestButton = ({
  compact = false,
  shell = false,
  panelOnly = false,
}: QuestButtonProps): ReactElement => {
  const router = useRouter();
  const { optOutLevelSystem } = useSettingsContext();
  const { user } = useAuthContext();
  const { data, isPending, isError } = useQuestDashboard();
  const {
    mutate: claimQuestReward,
    isPending: isClaimPending,
    variables,
  } = useClaimQuestReward();

  const level = data?.level?.level ?? 1;
  const levelProgress = data?.level ? getLevelProgress(data.level) : 0;
  const showLevelSystem = !optOutLevelSystem;
  const claimableCount = useMemo(() => getClaimableQuestCount(data), [data]);
  const claimingQuestId = isClaimPending ? variables?.userQuestId : undefined;
  const [rewardFlightLayers, setRewardFlightLayers] = useState<
    QuestRewardFlightLayerState[]
  >([]);
  const [levelFireworkParticles, setLevelFireworkParticles] = useState<
    QuestLevelFireworkParticle[]
  >([]);
  const [animatedLevel, setAnimatedLevel] = useState<number | null>(null);
  const [animatedLevelProgress, setAnimatedLevelProgress] = useState<
    number | null
  >(null);
  const [animatingClaimRotationIds, setAnimatingClaimRotationIds] = useState<
    string[]
  >([]);
  const [claimedStampRotationIds, setClaimedStampRotationIds] = useState<
    string[]
  >([]);
  const [
    animatingClaimedStampRotationIds,
    setAnimatingClaimedStampRotationIds,
  ] = useState<string[]>([]);
  const [deferredClaimedStampRotationIds, setDeferredClaimedStampRotationIds] =
    useState<string[]>([]);
  const progressTimersRef = useRef<number[]>([]);
  const claimedStampTimersRef = useRef<number[]>([]);
  const currentProgressAnimationRotationIdRef = useRef<string | null>(null);
  const renderedLevel = animatedLevel ?? level;
  const renderedLevelProgress = animatedLevelProgress ?? levelProgress;
  const triggerTooltipContent = data?.level
    ? `Total XP: ${data.level.totalXp.toLocaleString('de-DE')}`
    : 'Quests';
  const triggerButtonSize = compact ? ButtonSize.Small : ButtonSize.Medium;
  const triggerButtonVariant = compact
    ? ButtonVariant.Tertiary
    : ButtonVariant.Float;
  const compactVisualSize = shell ? 38 : 32;
  const triggerVisualSize = compact
    ? compactVisualSize
    : QUEST_LEVEL_PROGRESS_SIZE;
  const triggerProgressStroke = compact ? 3 : QUEST_LEVEL_PROGRESS_STROKE;
  const triggerProgressRadius = (triggerVisualSize - triggerProgressStroke) / 2;
  const triggerProgressCircumference = 2 * Math.PI * triggerProgressRadius;
  const compactVisualClassName = shell ? 'size-[2.375rem]' : 'size-8';
  const triggerVisualClassName = compact ? compactVisualClassName : 'size-10';
  const triggerLevelClassName = compact ? 'typo-caption2' : 'typo-caption1';
  const [isOpen, setIsOpen] = useState(false);
  const isPhone = useIsPhone();
  const claimedStampRotationIdSet = useMemo(
    () => new Set(claimedStampRotationIds),
    [claimedStampRotationIds],
  );
  const animatingClaimRotationIdSet = useMemo(
    () => new Set(animatingClaimRotationIds),
    [animatingClaimRotationIds],
  );
  const animatingClaimedStampRotationIdSet = useMemo(
    () => new Set(animatingClaimedStampRotationIds),
    [animatingClaimedStampRotationIds],
  );
  const deferredClaimedStampRotationIdSet = useMemo(
    () => new Set(deferredClaimedStampRotationIds),
    [deferredClaimedStampRotationIds],
  );
  const scrollFadeRef = useScrollFade<HTMLDivElement>();

  const clearProgressTimers = useCallback(() => {
    progressTimersRef.current.forEach((timerId) => {
      window.clearTimeout(timerId);
    });
    progressTimersRef.current = [];
  }, []);
  const clearClaimedStampTimers = useCallback(() => {
    claimedStampTimersRef.current.forEach((timerId) => {
      window.clearTimeout(timerId);
    });
    claimedStampTimersRef.current = [];
  }, []);
  const scheduleClaimedStampReveal = useCallback((claimRotationId: string) => {
    const revealTimerId = window.setTimeout(() => {
      setClaimedStampRotationIds((current) => {
        if (current.includes(claimRotationId)) {
          return current;
        }

        return [...current, claimRotationId];
      });
      setAnimatingClaimedStampRotationIds((current) => {
        if (current.includes(claimRotationId)) {
          return current;
        }

        return [...current, claimRotationId];
      });
      setDeferredClaimedStampRotationIds((current) =>
        current.filter((id) => id !== claimRotationId),
      );
      claimedStampTimersRef.current = claimedStampTimersRef.current.filter(
        (activeTimerId) => activeTimerId !== revealTimerId,
      );

      const animationTimerId = window.setTimeout(() => {
        setAnimatingClaimedStampRotationIds((current) =>
          current.filter((id) => id !== claimRotationId),
        );
        claimedStampTimersRef.current = claimedStampTimersRef.current.filter(
          (activeTimerId) => activeTimerId !== animationTimerId,
        );
      }, QUEST_CLAIMED_STAMP_ANIMATION_MS);

      claimedStampTimersRef.current.push(animationTimerId);
    }, QUEST_CLAIMED_STAMP_REVEAL_DELAY_MS);

    claimedStampTimersRef.current.push(revealTimerId);
  }, []);
  const handleRewardFlightLayerDone = useCallback(
    (claimRotationId: string) => {
      setRewardFlightLayers((current) =>
        current.filter((layer) => layer.claimRotationId !== claimRotationId),
      );
      setAnimatingClaimRotationIds((current) =>
        current.filter((id) => id !== claimRotationId),
      );

      if (currentProgressAnimationRotationIdRef.current === claimRotationId) {
        clearProgressTimers();
        setAnimatedLevel(null);
        setAnimatedLevelProgress(null);
        currentProgressAnimationRotationIdRef.current = null;
      }

      scheduleClaimedStampReveal(claimRotationId);
    },
    [clearProgressTimers, scheduleClaimedStampReveal],
  );
  const clearLevelFireworkParticles = useCallback(() => {
    setLevelFireworkParticles([]);
  }, []);
  const emitRewardCounterEvent = useCallback(
    (event: QuestRewardCounterEventDetail) => {
      if (typeof window === 'undefined') {
        return;
      }

      window.dispatchEvent(
        new CustomEvent<QuestRewardCounterEventDetail>(
          QUEST_REWARD_COUNTER_EVENT,
          {
            detail: event,
          },
        ),
      );
    },
    [],
  );

  const scheduleLevelProgressByHits = useCallback(
    ({
      flights,
      finalProgress,
      startProgress,
      finalLevel,
      startLevel,
    }: {
      flights: QuestRewardFlight[];
      finalProgress: number;
      startProgress: number;
      finalLevel: number;
      startLevel: number;
    }) => {
      const xpFlights = flights
        .filter((flight) => flight.type === QuestRewardType.Xp)
        .sort((a, b) => a.delayMs - b.delayMs);

      if (!xpFlights.length) {
        setAnimatedLevel(null);
        setAnimatedLevelProgress(null);
        return;
      }

      clearProgressTimers();
      setAnimatedLevel(startLevel);
      setAnimatedLevelProgress(startProgress);

      const didLevelUp = finalLevel > startLevel;
      const didLevelWrap = didLevelUp || finalProgress < startProgress;
      const progressTarget = didLevelWrap ? 100 : finalProgress;
      const totalProgressDelta = Math.max(progressTarget - startProgress, 0);
      const progressPerHit =
        xpFlights.length > 0 ? totalProgressDelta / xpFlights.length : 0;
      const spikeAmount = Math.min(1.25, Math.max(0.35, progressPerHit * 0.45));
      const completeLevelAnimation = () => {
        setAnimatedLevelProgress(finalProgress);

        if (didLevelUp) {
          setAnimatedLevel(finalLevel);
          setLevelFireworkParticles(buildQuestLevelFireworkParticles());
        }
      };

      xpFlights.forEach((flight, index) => {
        const isLastHit = index === xpFlights.length - 1;
        const hitAt = getQuestRewardHitAt(flight.delayMs);
        const progressAtHit = Math.min(
          progressTarget,
          startProgress + progressPerHit * (index + 1),
        );
        const timerId = window.setTimeout(() => {
          setAnimatedLevelProgress(Math.min(100, progressAtHit + spikeAmount));

          const settleTimer = window.setTimeout(() => {
            if (isLastHit) {
              if (didLevelWrap) {
                const wrapTimer = window.setTimeout(completeLevelAnimation, 50);

                progressTimersRef.current.push(wrapTimer);
                return;
              }

              completeLevelAnimation();
              return;
            }

            setAnimatedLevelProgress(progressAtHit);
          }, QUEST_LEVEL_PROGRESS_SPIKE_SETTLE_MS);

          progressTimersRef.current.push(settleTimer);
        }, hitAt);

        progressTimersRef.current.push(timerId);
      });
    },
    [clearProgressTimers],
  );

  const scheduleRewardCounterByHits = useCallback(
    ({
      claimId,
      flights,
      rewardSources,
    }: {
      claimId: string;
      flights: QuestRewardFlight[];
      rewardSources: QuestRewardSource[];
    }) => {
      const rewardTypes = [QuestRewardType.Reputation, QuestRewardType.Cores];

      rewardTypes.forEach((rewardType) => {
        const typeFlights = flights.filter(
          (flight) => flight.type === rewardType,
        );

        if (!typeFlights.length) {
          return;
        }

        const totalAmount = rewardSources
          .filter((reward) => reward.type === rewardType)
          .reduce((sum, reward) => sum + reward.amount, 0);

        if (totalAmount <= 0) {
          return;
        }

        const hitSchedule = getQuestRewardCounterHitSchedule({
          flights: typeFlights,
          totalAmount,
        });

        const baseValue =
          rewardType === QuestRewardType.Cores
            ? (user?.balance?.amount ?? 0)
            : (user?.reputation ?? 0);
        const latestHitAt = hitSchedule.reduce(
          (maxHitAt, hit) => Math.max(maxHitAt, hit.hitAt),
          0,
        );

        emitRewardCounterEvent({
          phase: 'start',
          rewardType,
          claimId,
          baseValue,
          clearAfterMs: latestHitAt + 1200,
        });

        hitSchedule.forEach(({ hitAt, delta }) => {
          const timerId = window.setTimeout(() => {
            emitRewardCounterEvent({
              phase: 'hit',
              rewardType,
              claimId,
              delta,
            });
          }, hitAt);

          progressTimersRef.current.push(timerId);
        });
      });
    },
    [emitRewardCounterEvent, user?.balance?.amount, user?.reputation],
  );

  const handleClaim = (
    userQuestId: string,
    questId: string,
    questType: QuestType,
    rewardSources: QuestRewardSource[],
    claimRotationId: string,
  ) => {
    const startProgress = animatedLevelProgress ?? levelProgress;
    const startLevel = animatedLevel ?? level;

    setAnimatingClaimRotationIds((current) => {
      if (current.includes(claimRotationId)) {
        return current;
      }

      return [...current, claimRotationId];
    });
    currentProgressAnimationRotationIdRef.current = claimRotationId;
    setClaimedStampRotationIds((current) =>
      current.filter((id) => id !== claimRotationId),
    );
    setAnimatingClaimedStampRotationIds((current) =>
      current.filter((id) => id !== claimRotationId),
    );
    setDeferredClaimedStampRotationIds((current) => {
      if (current.includes(claimRotationId)) {
        return current;
      }

      return [...current, claimRotationId];
    });
    setAnimatedLevel(startLevel);
    setAnimatedLevelProgress(startProgress);

    claimQuestReward(
      { userQuestId, questId, questType },
      {
        onSuccess: (claimedDashboard) => {
          const claimId = `quest-claim-${Date.now().toString()}`;
          const nextFlights = buildQuestRewardFlights(rewardSources);

          if (!nextFlights.length) {
            if (
              currentProgressAnimationRotationIdRef.current === claimRotationId
            ) {
              setAnimatedLevel(null);
              setAnimatedLevelProgress(null);
              currentProgressAnimationRotationIdRef.current = null;
            }
            setAnimatingClaimRotationIds((current) =>
              current.filter((id) => id !== claimRotationId),
            );
            scheduleClaimedStampReveal(claimRotationId);
            return;
          }

          setRewardFlightLayers((current) => [
            ...current.filter(
              (layer) => layer.claimRotationId !== claimRotationId,
            ),
            { claimRotationId, flights: nextFlights },
          ]);
          const finalProgress = getLevelProgress(claimedDashboard.level);
          const finalLevel = claimedDashboard.level.level;

          scheduleLevelProgressByHits({
            flights: nextFlights,
            finalProgress,
            startProgress,
            finalLevel,
            startLevel,
          });
          scheduleRewardCounterByHits({
            claimId,
            flights: nextFlights,
            rewardSources,
          });
        },
        onError: () => {
          setDeferredClaimedStampRotationIds((current) =>
            current.filter((id) => id !== claimRotationId),
          );
          setRewardFlightLayers((current) =>
            current.filter(
              (layer) => layer.claimRotationId !== claimRotationId,
            ),
          );
          setAnimatingClaimRotationIds((current) =>
            current.filter((id) => id !== claimRotationId),
          );
          if (
            currentProgressAnimationRotationIdRef.current === claimRotationId
          ) {
            clearProgressTimers();
            setAnimatedLevel(null);
            setAnimatedLevelProgress(null);
            currentProgressAnimationRotationIdRef.current = null;
          }
        },
      },
    );
  };

  const handleDestinationClick = useCallback(
    async (destination: QuestDestination) => {
      setIsOpen(false);

      if ('href' in destination) {
        if (destination.openInNewTab) {
          window.open(destination.href!, '_blank', 'noopener,noreferrer');
          return;
        }

        window.location.assign(destination.href!);
        return;
      }

      await router.push(getQuestDestinationUrl(destination));
    },
    [router],
  );

  useEffect(() => {
    return () => {
      clearProgressTimers();
      clearClaimedStampTimers();
    };
  }, [clearClaimedStampTimers, clearProgressTimers]);

  useEffect(() => {
    if (panelOnly) {
      QuestDropdownPanel.preload();
      return;
    }

    preloadOnIdle(QuestDropdownPanel);
  }, [panelOnly]);

  if (panelOnly) {
    return (
      <>
        <div ref={scrollFadeRef} className="overflow-y-auto bg-inherit">
          <QuestDropdownPanel
            showLevelSystem={showLevelSystem}
            renderedLevel={renderedLevel}
            data={data}
            isPending={isPending}
            isError={isError}
            claimingQuestId={claimingQuestId}
            animatingClaimRotationIds={animatingClaimRotationIdSet}
            claimedStampRotationIds={claimedStampRotationIdSet}
            animatingClaimedStampRotationIds={
              animatingClaimedStampRotationIdSet
            }
            deferredClaimedStampRotationIds={deferredClaimedStampRotationIdSet}
            onClaim={handleClaim}
            onDestinationClick={handleDestinationClick}
          />
        </div>
        {rewardFlightLayers.map((layer) => (
          <QuestRewardFlightLayer
            key={layer.claimRotationId}
            flights={layer.flights}
            onDone={() => handleRewardFlightLayerDone(layer.claimRotationId)}
          />
        ))}
        {levelFireworkParticles.length > 0 && (
          <QuestLevelFireworkLayer
            particles={levelFireworkParticles}
            onDone={clearLevelFireworkParticles}
          />
        )}
      </>
    );
  }

  const panel = (
    <QuestDropdownPanel
      showLevelSystem={showLevelSystem}
      renderedLevel={renderedLevel}
      data={data}
      isPending={isPending}
      isError={isError}
      claimingQuestId={claimingQuestId}
      animatingClaimRotationIds={animatingClaimRotationIdSet}
      claimedStampRotationIds={claimedStampRotationIdSet}
      animatingClaimedStampRotationIds={animatingClaimedStampRotationIdSet}
      deferredClaimedStampRotationIds={deferredClaimedStampRotationIdSet}
      onClaim={handleClaim}
      onDestinationClick={handleDestinationClick}
    />
  );

  return (
    <>
      <Popover open={isOpen && !isPhone} onOpenChange={setIsOpen}>
        <Tooltip content={triggerTooltipContent} side="bottom">
          <PopoverTrigger asChild>
            <Button
              variant={triggerButtonVariant}
              size={triggerButtonSize}
              className={classNames(
                'relative !p-0',
                !compact && '!rounded-full',
                shell && 'shell-hit !size-[2.375rem] !rounded-full',
              )}
              aria-haspopup="dialog"
              aria-expanded={isOpen}
              aria-label={
                showLevelSystem
                  ? `Quests, level ${renderedLevel}, ${Math.round(
                      renderedLevelProgress,
                    )}% progress`
                  : 'Quests'
              }
            >
              {showLevelSystem ? (
                <span
                  className={classNames(
                    'relative inline-flex items-center justify-center',
                    triggerVisualClassName,
                  )}
                >
                  <svg
                    width={triggerVisualSize}
                    height={triggerVisualSize}
                    viewBox={`0 0 ${triggerVisualSize} ${triggerVisualSize}`}
                    fill="none"
                    className="-rotate-90"
                    aria-hidden
                  >
                    <circle
                      cx={triggerVisualSize / 2}
                      cy={triggerVisualSize / 2}
                      r={triggerProgressRadius}
                      strokeWidth={triggerProgressStroke}
                      className="stroke-border-subtlest-tertiary"
                    />
                    <circle
                      cx={triggerVisualSize / 2}
                      cy={triggerVisualSize / 2}
                      r={triggerProgressRadius}
                      strokeWidth={triggerProgressStroke}
                      strokeLinecap="round"
                      strokeDasharray={triggerProgressCircumference}
                      strokeDashoffset={
                        triggerProgressCircumference *
                        (1 - renderedLevelProgress / 100)
                      }
                      className="stroke-accent-avocado-default transition-[stroke-dashoffset] duration-100 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                    />
                  </svg>
                  <span
                    data-reward-target={QuestRewardType.Xp}
                    className={classNames(
                      'absolute font-bold text-text-primary',
                      triggerLevelClassName,
                    )}
                  >
                    {renderedLevel}
                  </span>
                </span>
              ) : (
                <span
                  className={classNames(
                    'inline-flex items-center justify-center',
                    triggerVisualClassName,
                  )}
                >
                  <TourIcon size={compact ? IconSize.Small : IconSize.Large} />
                </span>
              )}
              {claimableCount > 0 && (
                <Bubble
                  className={classNames(
                    compact
                      ? '-right-1 -top-1 px-0.5'
                      : '-right-1.5 -top-1.5 px-1',
                  )}
                >
                  {claimableCount}
                </Bubble>
              )}
            </Button>
          </PopoverTrigger>
        </Tooltip>

        <PopoverContent
          className="w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-16 border border-border-subtlest-tertiary bg-background-popover !p-0 data-[side=bottom]:mt-1 data-[side=top]:mb-1"
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={24}
          avoidCollisions
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <div
            ref={scrollFadeRef}
            className="max-h-[var(--radix-popover-content-available-height)] overflow-y-auto bg-inherit"
          >
            {panel}
          </div>
        </PopoverContent>
      </Popover>
      {isPhone && (
        <Drawer
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          appendOnRoot
          className={{ drawer: 'p-0' }}
        >
          {panel}
        </Drawer>
      )}
      {rewardFlightLayers.map((layer) => (
        <QuestRewardFlightLayer
          key={layer.claimRotationId}
          flights={layer.flights}
          onDone={() => handleRewardFlightLayerDone(layer.claimRotationId)}
        />
      ))}
      {levelFireworkParticles.length > 0 && (
        <QuestLevelFireworkLayer
          particles={levelFireworkParticles}
          onDone={clearLevelFireworkParticles}
        />
      )}
    </>
  );
};

export default QuestButton;
