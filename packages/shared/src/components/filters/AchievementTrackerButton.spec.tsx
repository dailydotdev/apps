import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AchievementTrackerButton } from './AchievementTrackerButton';
import type { UserAchievement } from '../../graphql/user/achievements';
import { AchievementType } from '../../graphql/user/achievements';

const mockUseAuthContext = jest.fn();
const mockUseSettingsContext = jest.fn();
const mockUseConditionalFeature = jest.fn();
const mockUseAchievementTracker = jest.fn();
const mockGetUserAchievements = jest.fn();
const mockUseTrackedAchievement = jest.fn();
const mockUseViewSize = jest.fn();
const mockUseLazyModal = jest.fn();

jest.mock('../../contexts/AuthContext', () => ({
  useAuthContext: () => mockUseAuthContext(),
}));

jest.mock('../../contexts/SettingsContext', () => ({
  useSettingsContext: () => mockUseSettingsContext(),
}));

jest.mock('../../hooks/useConditionalFeature', () => ({
  useConditionalFeature: () => mockUseConditionalFeature(),
}));

jest.mock('../../hooks/profile/useTrackedAchievement', () => ({
  useTrackedAchievement: () => mockUseTrackedAchievement(),
}));

jest.mock('../../hooks/profile/useAchievementTracker', () => ({
  useAchievementTracker: () => mockUseAchievementTracker(),
}));

jest.mock('../../graphql/user/achievements', () =>
  Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors(
        jest.requireActual('../../graphql/user/achievements'),
      ),
      getUserAchievements: {
        value: (...args: unknown[]) => mockGetUserAchievements(...args),
        enumerable: true,
      },
    },
  ),
);

jest.mock('../../hooks', () => ({
  useViewSize: (...args: unknown[]) => mockUseViewSize(...args),
  ViewSize: { Laptop: 'laptop' },
}));

jest.mock('../../hooks/useLazyModal', () => ({
  useLazyModal: () => mockUseLazyModal(),
}));

jest.mock('../../hooks/useRequestProtocol', () => ({
  useRequestProtocol: () => ({ isCompanion: false }),
}));

jest.mock('../AlertDot', () => ({
  AlertDot: ({ className }: { className?: string }) => (
    <div data-testid="alert-dot" className={className} />
  ),
  AlertColor: { Bun: 'bg-accent-bun-default' },
}));

jest.mock('../LazyImage', () => ({
  LazyImage: ({
    imgAlt,
    imgSrc,
    className,
  }: {
    imgAlt: string;
    imgSrc: string;
    className?: string;
  }) => <img alt={imgAlt} src={imgSrc} className={className} />,
}));

jest.mock('../cards/common/HoverCard', () => ({
  __esModule: true,
  default: ({
    trigger,
    children,
  }: {
    trigger: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div data-testid="hover-card">
      {trigger}
      {children}
    </div>
  ),
}));

jest.mock(
  '../../features/profile/components/achievements/AchievementCard',
  () => ({
    AchievementCard: () => <div data-testid="achievement-card" />,
  }),
);

const mockTrackedAchievement: UserAchievement = {
  achievement: {
    id: 'ach1',
    name: 'First Steps',
    description: 'Complete your first action',
    image: 'https://daily.dev/ach1.png',
    type: AchievementType.Milestone,
    criteria: { targetCount: 5 },
    xp: 10,
    rarity: null,
    unit: 'steps',
  },
  progress: 3,
  unlockedAt: null,
  createdAt: '2024-01-01',
  updatedAt: '2024-01-01',
};

const defaultTrackedAchievementHook = {
  trackedAchievement: null,
  isPending: false,
  isError: false,
  trackAchievement: jest.fn(),
  untrackAchievement: jest.fn(),
  isTrackPending: false,
  isUntrackPending: false,
};

const defaultAchievementTrackerHook = {
  unlockedCount: 0,
  totalCount: 1,
  isPending: false,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUseAuthContext.mockReturnValue({ user: { id: 'u1' } });
  mockUseSettingsContext.mockReturnValue({ optOutAchievements: false });
  mockUseConditionalFeature.mockReturnValue({ value: true, isLoading: false });
  mockUseAchievementTracker.mockReturnValue(defaultAchievementTrackerHook);
  mockGetUserAchievements.mockResolvedValue([mockTrackedAchievement]);
  mockUseTrackedAchievement.mockReturnValue(defaultTrackedAchievementHook);
  mockUseViewSize.mockReturnValue(false);
  mockUseLazyModal.mockReturnValue({
    openModal: jest.fn(),
    closeModal: jest.fn(),
  });
});

const renderComponent = (quiet?: boolean) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AchievementTrackerButton quiet={quiet} />
    </QueryClientProvider>,
  );

it('returns null when user is not logged in', () => {
  mockUseAuthContext.mockReturnValue({ user: null });
  const { container } = renderComponent();
  expect(container).toBeEmptyDOMElement();
});

it('returns null when the feature flag is loading', () => {
  mockUseConditionalFeature.mockReturnValue({ value: false, isLoading: true });
  const { container } = renderComponent();
  expect(container).toBeEmptyDOMElement();
});

it('returns null when the feature flag is disabled', () => {
  mockUseConditionalFeature.mockReturnValue({ value: false, isLoading: false });
  const { container } = renderComponent();
  expect(container).toBeEmptyDOMElement();
});

it('renders skeleton placeholder while achievement stats are loading', () => {
  mockUseAchievementTracker.mockReturnValue({
    ...defaultAchievementTrackerHook,
    isPending: true,
  });
  renderComponent();
  const skeleton = screen.getByTestId('achievement-tracker-skeleton');
  expect(skeleton).toHaveClass('animate-pulse', 'h-10', 'w-10');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('returns null when every achievement is unlocked', () => {
  mockUseAchievementTracker.mockReturnValue({
    ...defaultAchievementTrackerHook,
    unlockedCount: 1,
  });
  const { container } = renderComponent();
  expect(container).toBeEmptyDOMElement();
});

it('loads the full achievement list only when opening the picker', async () => {
  const openModal = jest.fn();
  mockUseLazyModal.mockReturnValue({ openModal, closeModal: jest.fn() });
  renderComponent();
  expect(mockGetUserAchievements).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole('button'));

  await waitFor(() =>
    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({
        props: expect.objectContaining({
          achievements: [mockTrackedAchievement],
        }),
      }),
    ),
  );
  expect(mockGetUserAchievements).toHaveBeenCalledWith('u1');
});

it('renders skeleton placeholder while tracked achievement query is pending', () => {
  mockUseTrackedAchievement.mockReturnValue({
    ...defaultTrackedAchievementHook,
    isPending: true,
  });
  renderComponent();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  const skeleton = screen.getByTestId('achievement-tracker-skeleton');
  expect(skeleton).toHaveClass('animate-pulse', 'h-10', 'w-10');
});

it('renders icon-only button with no text label when not tracking', () => {
  renderComponent();
  const button = screen.getByRole('button');
  expect(button).toBeInTheDocument();
  // Button should not contain "Track achievement" as visible text
  expect(button).not.toHaveTextContent('Track achievement');
});

it('wraps the non-tracking button with a tooltip labeled "Track achievement"', () => {
  renderComponent();
  // Radix Tooltip sets aria-label on the Trigger with asChild, which forwards to the wrapper div
  expect(screen.getByLabelText('Track achievement')).toBeInTheDocument();
});

it('shows attention dot on the button when no achievement is tracked', () => {
  renderComponent();
  expect(screen.getByTestId('alert-dot')).toBeInTheDocument();
});

it('does not show skeleton once the tracked achievement query resolves', () => {
  renderComponent();
  expect(
    screen.queryByTestId('achievement-tracker-skeleton'),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button')).toBeInTheDocument();
});

it('renders HoverCard and not Tooltip when tracking an achievement', () => {
  mockUseTrackedAchievement.mockReturnValue({
    ...defaultTrackedAchievementHook,
    trackedAchievement: mockTrackedAchievement,
  });
  renderComponent();
  expect(screen.getByTestId('hover-card')).toBeInTheDocument();
  expect(screen.queryByLabelText('Track achievement')).not.toBeInTheDocument();
});

it('renders AchievementCard inside HoverCard when tracking', () => {
  mockUseTrackedAchievement.mockReturnValue({
    ...defaultTrackedAchievementHook,
    trackedAchievement: mockTrackedAchievement,
  });
  renderComponent();
  expect(screen.getByTestId('achievement-card')).toBeInTheDocument();
});

it('adds spacing classes to achievement image when label is shown', () => {
  mockUseTrackedAchievement.mockReturnValue({
    ...defaultTrackedAchievementHook,
    trackedAchievement: mockTrackedAchievement,
  });
  renderComponent();
  expect(screen.getByAltText('First Steps')).toHaveClass('mr-2');
});

it('does not add spacing classes to achievement image when no label is shown', () => {
  mockUseTrackedAchievement.mockReturnValue({
    ...defaultTrackedAchievementHook,
    trackedAchievement: {
      ...mockTrackedAchievement,
      achievement: {
        ...mockTrackedAchievement.achievement,
        unit: undefined,
        criteria: { targetCount: 1 },
      },
    },
  });
  renderComponent();
  expect(screen.getByAltText('First Steps')).not.toHaveClass('mr-2');
});

describe('under the widget rail', () => {
  it('labels the button with the count and names it with the full sentence', () => {
    mockUseTrackedAchievement.mockReturnValue({
      ...defaultTrackedAchievementHook,
      trackedAchievement: mockTrackedAchievement,
    });

    renderComponent(true);

    const button = screen.getByRole('button', {
      name: 'First Steps, 3 of 5 steps',
    });
    expect(button).toHaveTextContent(/^3\/5$/);
    expect(button).toHaveClass('btn-tertiary', 'h-8');
  });

  it('shows no count for a single-step achievement', () => {
    mockUseTrackedAchievement.mockReturnValue({
      ...defaultTrackedAchievementHook,
      trackedAchievement: {
        ...mockTrackedAchievement,
        progress: 0,
        achievement: {
          ...mockTrackedAchievement.achievement,
          criteria: { targetCount: 1 },
        },
      },
    });

    renderComponent(true);

    const button = screen.getByRole('button', { name: 'First Steps, steps' });
    expect(button).toHaveTextContent('');
  });

  it('shows the shared attention dot when nothing is tracked', () => {
    renderComponent(true);

    expect(screen.getByTestId('attention-dot')).toBeInTheDocument();
    expect(screen.queryByTestId('alert-dot')).not.toBeInTheDocument();
  });
});
