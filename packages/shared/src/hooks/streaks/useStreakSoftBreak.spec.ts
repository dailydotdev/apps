import { renderHook } from '@testing-library/react';
import { useStreakSoftBreak } from './useStreakSoftBreak';

describe('useStreakSoftBreak', () => {
  it('should be a soft break after a reset with a best to point back at', () => {
    const { result } = renderHook(() =>
      useStreakSoftBreak({ current: 0, max: 12 }),
    );

    expect(result.current).toEqual({ isSoftBreak: true });
  });

  it('should not be a soft break on a live streak', () => {
    const { result } = renderHook(() =>
      useStreakSoftBreak({ current: 3, max: 12 }),
    );

    expect(result.current).toEqual({ isSoftBreak: false });
  });

  it('should not be a soft break without a best', () => {
    const { result } = renderHook(() =>
      useStreakSoftBreak({ current: 0, max: 0 }),
    );

    expect(result.current).toEqual({ isSoftBreak: false });
  });

  it('should not be a soft break before the streak loads', () => {
    const { result } = renderHook(() => useStreakSoftBreak(undefined));

    expect(result.current).toEqual({ isSoftBreak: false });
  });
});
