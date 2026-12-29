import { renderHook } from '@testing-library/react';
import { useRouter } from 'next/router';
import useWebappVersion from './useWebappVersion';

jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const getVersion = (query: Record<string, string> = {}) => {
  jest.mocked(useRouter).mockReturnValue({ query } as never);
  return renderHook(() => useWebappVersion()).result.current;
};

describe('useWebappVersion', () => {
  afterEach(() => {
    delete (globalThis as { DailyAndroid?: unknown }).DailyAndroid;
  });

  it('should know the Android app without its address parameter', () => {
    (globalThis as { DailyAndroid?: unknown }).DailyAndroid = {};

    expect(getVersion()).toEqual('android');
  });

  it('should know the Android app before it, by its address', () => {
    expect(getVersion({ android: 'true' })).toEqual('android');
  });

  it('should answer nothing in a browser', () => {
    expect(getVersion()).toBeUndefined();
  });
});
