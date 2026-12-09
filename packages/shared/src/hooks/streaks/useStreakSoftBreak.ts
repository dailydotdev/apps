import type { UserStreak } from '../../graphql/users';

interface UseStreakSoftBreak {
  isSoftBreak: boolean;
}

/**
 * The streak just reset and the reader has a best to point back at, so the
 * streak surfaces lead with that instead of the 0. Every soft-break surface
 * (popup, drawers, sidebar, restore modal) reads this hook so they share a
 * single predicate.
 */
export const useStreakSoftBreak = (
  streak?: Pick<UserStreak, 'current' | 'max'>,
): UseStreakSoftBreak => ({
  isSoftBreak: streak?.current === 0 && streak.max > 0,
});
