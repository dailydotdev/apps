import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import classNames from 'classnames';
import { Button, ButtonVariant } from '../../../components/buttons/Button';
import { Loader } from '../../../components/Loader';
import {
  OnboardingHeadline,
  OnboardingSubheadline,
} from '../../../components/onboarding/common';
import { FunnelStepTopBar } from '../shared/FunnelStepTopBar';
import { funnelStepRail } from '../shared/FunnelStepCtaWrapper';

const OnboardingPageShell = ({
  children,
}: {
  children: ReactNode;
}): ReactElement => (
  <div className="flex min-h-dvh w-full flex-col">
    <FunnelStepTopBar />
    <div className="flex flex-1 flex-col items-center justify-center">
      {children}
    </div>
  </div>
);

/** Holds the page while the funnel works out where to start. */
export const OnboardingLoading = (): ReactElement => (
  <OnboardingPageShell>
    <Loader aria-label="Loading" className="h-8 w-8" role="status" />
  </OnboardingPageShell>
);

interface OnboardingErrorProps {
  onRetry: () => void;
  isRetrying?: boolean;
}

/** Shown instead of a blank page when onboarding cannot go on. */
export const OnboardingError = ({
  onRetry,
  isRetrying,
}: OnboardingErrorProps): ReactElement => (
  <OnboardingPageShell>
    <div
      className={classNames(funnelStepRail, 'flex flex-col items-center gap-6')}
      role="alert"
    >
      <div className="flex flex-col items-center gap-3">
        <OnboardingHeadline>Something went wrong</OnboardingHeadline>
        <OnboardingSubheadline>
          We couldn&apos;t load this step. Your progress is saved.
        </OnboardingSubheadline>
      </div>
      <Button
        className="w-full tablet:w-auto"
        loading={isRetrying}
        onClick={onRetry}
        type="button"
        variant={ButtonVariant.Primary}
      >
        Try again
      </Button>
    </div>
  </OnboardingPageShell>
);
