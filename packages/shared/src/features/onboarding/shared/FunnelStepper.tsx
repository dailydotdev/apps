import type { ComponentType, ReactElement } from 'react';
import React, { useCallback, useMemo, useRef } from 'react';
import classNames from 'classnames';
import type {
  FunnelJSON,
  FunnelStep,
  FunnelStepTransitionCallback,
} from '../types/funnel';
import {
  stepsWithOnlySkipHeader,
  stepsFullWidth,
  stepsFullWidthOnboarding,
  FunnelStepType,
  COMPLETED_STEP_ID,
  FunnelStepTransitionType,
  stepsWithHeader,
} from '../types/funnel';
import { Header } from './Header';
import { useFunnelTracking } from '../hooks/useFunnelTracking';
import { getNextStep, useFunnelNavigation } from '../hooks/useFunnelNavigation';
import { FunnelEditTags } from '../steps/FunnelEditTags';
import { FunnelReadingReminder } from '../steps/FunnelReadingReminder';
import { FunnelInstallPwa } from '../steps/FunnelInstallPwa';
import { FunnelHeroLanding } from '../steps/FunnelHeroLanding';
import { FunnelBrowserExtension } from '../steps/FunnelBrowserExtension';
import { FunnelAcquisition } from '../steps/FunnelAcquisition';
import { FunnelUserRole } from '../steps/FunnelUserRole';
import { FunnelStepBackground } from './FunnelStepBackground';
import { FunnelProgressContext } from './FunnelStepDots';
import { useEventListener } from '../../../hooks';
import { requestIOSTracking } from '../../../lib/ios';

export interface FunnelStepperProps {
  funnel: FunnelJSON;
  initialStepId?: string | null;
  onComplete?: () => void;
  // Called with the step each transition moves to.
  onStepChange?: (stepId: FunnelStep['id']) => void;
  sessionId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- step types have heterogeneous props and are selected by step.type at runtime
  stepComponentOverrides?: Partial<Record<FunnelStepType, ComponentType<any>>>;
  isOnboarding?: boolean;
}

const stepComponentMap = {
  [FunnelStepType.EditTags]: FunnelEditTags,
  [FunnelStepType.ReadingReminder]: FunnelReadingReminder,
  [FunnelStepType.InstallPwa]: FunnelInstallPwa,
  [FunnelStepType.HeroLanding]: FunnelHeroLanding,
  [FunnelStepType.BrowserExtension]: FunnelBrowserExtension,
  [FunnelStepType.Acquisition]: FunnelAcquisition,
  [FunnelStepType.UserRole]: FunnelUserRole,
} as const;

function FunnelStepComponent(props: {
  stepComponentOverrides?: FunnelStepperProps['stepComponentOverrides'];
  [key: string]: unknown;
}) {
  const { stepComponentOverrides, type } = props;
  const stepType = type as FunnelStepType;
  const Component =
    stepComponentOverrides?.[stepType] ??
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- step types have heterogeneous props and are selected by step.type at runtime
    (stepComponentMap as Partial<Record<FunnelStepType, ComponentType<any>>>)[
      stepType
    ];

  if (!Component) {
    return null;
  }

  return <Component {...props} />;
}

export const FunnelStepper = ({
  funnel,
  initialStepId,
  sessionId,
  onComplete,
  onStepChange,
  stepComponentOverrides,
  isOnboarding,
}: FunnelStepperProps): ReactElement | null => {
  const steps = useMemo(
    () => funnel?.chapters?.flatMap((chapter) => chapter?.steps),
    [funnel?.chapters],
  );
  const {
    trackOnClickCapture,
    trackOnHoverCapture,
    trackOnNavigate,
    trackOnScroll,
    trackOnComplete,
  } = useFunnelTracking({ funnel, sessionId, initialStepId });
  const { back, chapters, navigate, position, skip, step, stepMap, isReady } =
    useFunnelNavigation({
      funnel,
      initialStepId,
      onNavigation: trackOnNavigate,
    });
  useEventListener(globalThis.window, 'scrollend', trackOnScroll, {
    passive: true,
  });

  const shouldSkipRef = useRef<Partial<Record<FunnelStepType, boolean>>>({});
  const funnelProgress = useMemo(
    () => ({ chapters, position, isOnboarding }),
    [chapters, position, isOnboarding],
  );

  const currentNavigationRef = useRef({ step, position });
  currentNavigationRef.current = { step, position };

  const onTransition: FunnelStepTransitionCallback = useCallback(
    ({ type, details }) => {
      const { step: currentStep, position: currentPosition } =
        currentNavigationRef.current;
      const transition = currentStep.transitions.find(
        (item) => item.on === type,
      );
      const destination = transition?.destination;

      if (!destination) {
        return;
      }

      const targetStepId = getNextStep({
        destination,
        steps,
        shouldSkipMap: shouldSkipRef.current,
        chapters,
        position: currentPosition,
        funnelChapters: funnel.chapters,
        stepMap,
      });

      const isLastStep = targetStepId === COMPLETED_STEP_ID;

      if (
        isOnboarding &&
        (currentStep.type === FunnelStepType.Acquisition || isLastStep)
      ) {
        requestIOSTracking();
      }

      if (!isLastStep) {
        onStepChange?.(targetStepId);
        navigate({
          to: targetStepId,
          type,
          details: details || {},
        });
      } else {
        trackOnComplete();
        onComplete?.();
      }
    },
    [
      steps,
      chapters,
      funnel.chapters,
      stepMap,
      navigate,
      trackOnComplete,
      onComplete,
      onStepChange,
      isOnboarding,
    ],
  );

  const layout = useMemo(() => {
    // Onboarding carries this chrome in the step's CTA wrapper instead.
    const hasHeader =
      !isOnboarding &&
      (step.parameters.shouldShowHeader ||
        stepsWithHeader.some((type) => type === step.type));
    const isFullWidth =
      stepsFullWidth.includes(step.type) ||
      (!!isOnboarding && stepsFullWidthOnboarding.includes(step.type));

    return {
      hasHeader,
      isFullWidth,
    };
  }, [isOnboarding, step.type, step.parameters.shouldShowHeader]);

  if (!isReady) {
    return null;
  }

  const shouldShowHeaderSkip =
    skip.hasTarget && (!skip.placement || skip.placement === 'default'); // backwards compat for empty placement
  const hasOnlySkipButton =
    shouldShowHeaderSkip &&
    stepsWithOnlySkipHeader.some((type) => type === step.type);

  const onRegisterStepToSkip = (type: FunnelStepType, shouldSkip: boolean) => {
    shouldSkipRef.current[type] = shouldSkip;
  };

  return (
    <section
      className="flex min-h-dvh flex-col"
      data-testid="funnel-stepper"
      onClickCapture={trackOnClickCapture}
      onMouseOverCapture={trackOnHoverCapture}
      onScrollCapture={trackOnScroll}
    >
      <FunnelStepBackground step={step} isOnboarding={isOnboarding}>
        <FunnelProgressContext.Provider value={funnelProgress}>
          <div
            className={classNames(
              'mx-auto flex w-full flex-1 flex-col',
              !layout.isFullWidth && 'tablet:max-w-md laptopXL:max-w-lg',
            )}
          >
            <Header
              chapters={chapters}
              className={classNames({
                hidden: !layout.hasHeader,
              })}
              currentChapter={position.chapter}
              currentStep={position.step}
              onBack={back.navigate}
              onSkip={() => {
                onTransition({ type: FunnelStepTransitionType.Skip });
              }}
              showBackButton={back.hasTarget && !hasOnlySkipButton}
              showSkipButton={shouldShowHeaderSkip}
              showProgressBar={!hasOnlySkipButton}
            />
            {steps?.map((funnelStep: FunnelStep) => {
              const isActive = funnelStep?.id === step?.id;
              return (
                <div
                  key={funnelStep.id}
                  {...(!isActive && {
                    'data-testid': `funnel-step`,
                  })}
                  className={classNames('flex flex-1 flex-col', {
                    hidden: !isActive,
                  })}
                >
                  <FunnelStepComponent
                    {...funnelStep}
                    isActive={isActive}
                    onTransition={onTransition}
                    onRegisterStepToSkip={onRegisterStepToSkip}
                    stepComponentOverrides={stepComponentOverrides}
                  />
                </div>
              );
            })}
          </div>
        </FunnelProgressContext.Provider>
      </FunnelStepBackground>
    </section>
  );
};
