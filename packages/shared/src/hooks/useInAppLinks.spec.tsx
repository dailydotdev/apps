import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { useInAppLinks } from './useInAppLinks';
import {
  openReadingFromFeed,
  ReadingEvent,
} from '../components/shell/readingStore';
import type { Post } from '../graphql/posts';

const mockPush = jest.fn();

jest.mock('next/router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('./useViewSize', () => ({
  useIsPhone: () => true,
}));

let mockOptedOut = false;
const mockSetOptedOut = jest.fn();

jest.mock('./useSettingsBooleanFlag', () => ({
  useSettingsBooleanFlag: () => ({
    value: mockOptedOut,
    set: mockSetOptedOut,
  }),
}));

let mockLoadedSettings = true;

jest.mock('../contexts/SettingsContext', () => ({
  useSettingsContext: () => ({ loadedSettings: mockLoadedSettings }),
}));

const mockViewPost = jest.fn(() => Promise.resolve());

jest.mock('./post/useViewPost', () => ({
  useViewPost: () => mockViewPost,
}));

let mockUser: { id: string } | undefined = { id: 'u1' };

jest.mock('../contexts/AuthContext', () => ({
  useAuthContext: () => ({ user: mockUser }),
}));

type BridgeGlobal = typeof globalThis & { webkit?: unknown };

const postMessage = jest.fn();

const Page = () => {
  useInAppLinks();
  return (
    <>
      <a href="https://blog.example.com/post">Outside</a>
      <a href="/posts/p1">Inside</a>
      <a href={`${process.env.NEXT_PUBLIC_API_URL}/r/p1`}>Read</a>
    </>
  );
};

beforeEach(() => {
  postMessage.mockClear();
  mockPush.mockClear();
  mockSetOptedOut.mockClear();
  mockViewPost.mockClear();
  mockUser = { id: 'u1' };
  mockLoadedSettings = true;
  (globalThis as BridgeGlobal).webkit = {
    messageHandlers: { reading: { postMessage } },
  };
  document.documentElement.classList.add('ios');
});

afterEach(() => {
  delete (globalThis as BridgeGlobal).webkit;
  document.documentElement.classList.remove('ios');
});

describe('useInAppLinks', () => {
  it('sends a feed card Read to the post page with the article queued', () => {
    mockOptedOut = false;
    render(<Page />);

    const taken = openReadingFromFeed(
      { id: 'p1', slug: 'a-post-p1' } as Post,
      'https://api.daily.dev/r/p1',
    );

    expect(taken).toBe(true);
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining('posts/a-post-p1'),
      undefined,
      { scroll: false },
    );
    expect(postMessage.mock.calls.map(([payload]) => payload.action)).toEqual([
      'preference',
    ]);
  });

  it('tells the wrapper the choice, and takes one made in the system Settings', () => {
    mockOptedOut = false;
    render(<Page />);

    expect(postMessage).toHaveBeenCalledWith({
      action: 'preference',
      inApp: true,
    });

    window.dispatchEvent(
      new CustomEvent(ReadingEvent.Preference, { detail: { inApp: true } }),
    );
    expect(mockSetOptedOut).not.toHaveBeenCalled();

    window.dispatchEvent(
      new CustomEvent(ReadingEvent.Preference, { detail: { inApp: false } }),
    );
    expect(mockSetOptedOut).toHaveBeenCalledWith(true);
  });

  it('mirrors nothing to the wrapper before the settings are read', () => {
    mockOptedOut = false;
    mockLoadedSettings = false;
    const { rerender } = render(<Page />);

    expect(postMessage).not.toHaveBeenCalled();

    mockOptedOut = true;
    mockLoadedSettings = true;
    rerender(<Page />);

    expect(postMessage).toHaveBeenCalledTimes(1);
    expect(postMessage).toHaveBeenCalledWith({
      action: 'preference',
      inApp: false,
    });
  });

  it('hands every link out of the app to the system browser when turned off', () => {
    mockOptedOut = true;
    render(<Page />);

    fireEvent.click(screen.getByText('Inside'));
    expect(postMessage.mock.calls.map(([payload]) => payload.action)).toEqual([
      'preference',
    ]);

    fireEvent.click(screen.getByText('Outside'));
    expect(postMessage).toHaveBeenCalledWith({
      action: 'external',
      url: 'https://blog.example.com/post',
    });
    expect(
      openReadingFromFeed({ id: 'p1' } as Post, 'https://api.daily.dev/r/p1'),
    ).toBe(false);
  });

  it('counts the read of a post it hands to the system browser', () => {
    mockOptedOut = true;
    render(<Page />);

    fireEvent.click(screen.getByText('Outside'));
    expect(mockViewPost).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Read'));
    expect(mockViewPost).toHaveBeenCalledWith('p1');
    expect(postMessage).toHaveBeenCalledWith({
      action: 'external',
      url: `${process.env.NEXT_PUBLIC_API_URL}/r/p1`,
    });
  });

  it('counts no read for a logged-out reader', () => {
    mockOptedOut = true;
    mockUser = undefined;
    render(<Page />);

    fireEvent.click(screen.getByText('Read'));
    expect(mockViewPost).not.toHaveBeenCalled();
    expect(postMessage).toHaveBeenCalledWith({
      action: 'external',
      url: `${process.env.NEXT_PUBLIC_API_URL}/r/p1`,
    });
  });
});
