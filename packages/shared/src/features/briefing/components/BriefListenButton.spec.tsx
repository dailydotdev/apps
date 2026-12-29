import React from 'react';
import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { TestBootProvider } from '../../../../__tests__/helpers/boot';
import type { Post } from '../../../graphql/posts';
import { Origin } from '../../../lib/log';
import { BRIEF_AUDIO_STATE_EVENT } from '../hooks/useBriefAudio';
import { BriefListenButton } from './BriefListenButton';

const post = {
  id: 'b1',
  title: 'Monday brief',
  contentHtml: '<h2>Must know</h2><p>News.</p>',
} as Post;
const postMessage = jest.fn();
type IosGlobal = typeof globalThis & { webkit?: unknown };

const renderButton = () =>
  render(
    <TestBootProvider client={new QueryClient()}>
      <BriefListenButton origin={Origin.BriefPage} post={post} />
    </TestBootProvider>,
  );

const answer = (id: string | null, isPlaying: boolean) =>
  act(() => {
    globalThis.dispatchEvent(
      new CustomEvent(BRIEF_AUDIO_STATE_EVENT, { detail: { id, isPlaying } }),
    );
  });

describe('BriefListenButton', () => {
  beforeEach(() => {
    postMessage.mockClear();
    document.documentElement.classList.add('ios');
    (globalThis as IosGlobal).webkit = {
      messageHandlers: { 'brief-audio': { postMessage } },
    };
  });

  afterEach(() => {
    document.documentElement.classList.remove('ios');
    delete (globalThis as IosGlobal).webkit;
  });

  it('is not there without an app that can read out loud', () => {
    delete (globalThis as IosGlobal).webkit;
    renderButton();

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('is not there for a brief with nothing to read', () => {
    render(
      <TestBootProvider client={new QueryClient()}>
        <BriefListenButton
          origin={Origin.BriefPage}
          post={{ ...post, contentHtml: '<p> </p>' } as Post}
        />
      </TestBootProvider>,
    );

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('plays the brief, and pauses once the app says it is playing', () => {
    renderButton();
    expect(postMessage).toHaveBeenLastCalledWith({ action: 'state' });

    fireEvent.click(screen.getByRole('button', { name: 'Listen to briefing' }));
    expect(postMessage).toHaveBeenLastCalledWith({
      action: 'play',
      id: 'b1',
      title: 'Briefing, Monday brief',
      passages: ['Must know', 'News.'],
    });

    answer('b1', true);
    fireEvent.click(screen.getByRole('button', { name: 'Pause briefing' }));
    expect(postMessage).toHaveBeenLastCalledWith({ action: 'pause' });

    answer('b1', false);
    expect(
      screen.getByRole('button', { name: 'Listen to briefing' }),
    ).toBeInTheDocument();
  });

  it('does not take another brief for its own', () => {
    renderButton();
    answer('b2', true);

    expect(
      screen.getByRole('button', { name: 'Listen to briefing' }),
    ).toBeInTheDocument();
  });

  it('starts by itself, once, when opened from Listen on a push', () => {
    const replace = jest.fn((url: string) =>
      globalThis.history.replaceState(null, '', url),
    );
    jest.mocked(useRouter).mockReturnValue({
      replace,
    } as unknown as NextRouter);
    globalThis.history.replaceState(null, '', '/posts/b1?utm=x&listen=true');

    const { rerender } = renderButton();
    const plays = () =>
      postMessage.mock.calls.filter(([{ action }]) => action === 'play');

    expect(plays()).toHaveLength(1);
    expect(globalThis.location.search).toBe('?utm=x');

    rerender(
      <TestBootProvider client={new QueryClient()}>
        <BriefListenButton origin={Origin.BriefPage} post={post} />
      </TestBootProvider>,
    );
    expect(plays()).toHaveLength(1);
  });
});
