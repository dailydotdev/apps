import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { UserAchievement } from '../../../../graphql/user/achievements';
import { AchievementType } from '../../../../graphql/user/achievements';
import { AchievementCard } from './AchievementCard';

const createLockedAchievement = (
  overrides: Partial<UserAchievement> = {},
): UserAchievement => ({
  achievement: {
    id: 'ach1',
    name: 'First Post',
    description: 'Publish your first post',
    image: 'https://daily.dev/achievement.png',
    type: AchievementType.Milestone,
    criteria: { targetCount: 1 },
    xp: 10,
    rarity: null,
    unit: null,
  },
  progress: 0,
  unlockedAt: null,
  createdAt: null,
  updatedAt: null,
  ...overrides,
});

const renderCard = (
  props: Partial<React.ComponentProps<typeof AchievementCard>> = {},
) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <AchievementCard userAchievement={createLockedAchievement()} {...props} />
    </QueryClientProvider>,
  );
};

describe('AchievementCard snapshot', () => {
  const unlocked = createLockedAchievement({
    unlockedAt: '2025-05-21T12:00:00.000Z',
    progress: 1,
  });

  it('is not offered when the card does not know whose achievement it is', () => {
    renderCard({ userAchievement: unlocked });

    expect(screen.queryByLabelText('Snapshot')).not.toBeInTheDocument();
  });

  it('names the owner and dates the unlock with its year', () => {
    renderCard({
      userAchievement: unlocked,
      user: { id: 'u1', name: 'Ada Lovelace', username: 'ada', image: '' },
    });

    fireEvent.pointerEnter(screen.getByLabelText('Snapshot'));

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('@ada')).toBeInTheDocument();
    expect(screen.getByText('Completed May 21, 2025')).toBeInTheDocument();
  });
});
