import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Post } from '../../../graphql/posts';
import { WebKitMessageHandlers } from '../../../lib/ios';
import { hasNativeHandler, postNativeMessage } from '../../../lib/nativeBridge';
import { getBriefSpeech } from '../briefSpeech';

// What the wrapper answers with, whoever caused the change: this page, the
// Lock Screen, headphones or a phone call.
export const BRIEF_AUDIO_STATE_EVENT = 'brief-audio-state';

// A paused brief keeps its id; with none there is nothing to go on with.
export interface BriefAudioState {
  id: string | null;
  isPlaying: boolean;
}

interface UseBriefAudio {
  isSupported: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  toggle: () => void;
}

// The wrapper reads the brief out loud, so it goes on with the phone locked.
export const useBriefAudio = (
  post: Pick<Post, 'id' | 'title' | 'contentHtml'>,
): UseBriefAudio => {
  const [hasPlayer, setHasPlayer] = useState(false);
  const [state, setState] = useState<BriefAudioState | null>(null);
  const isCurrent = state?.id === post.id;
  const isPlaying = isCurrent && state.isPlaying;
  const passages = useMemo(
    () => (hasPlayer ? getBriefSpeech(post.contentHtml ?? '') : []),
    [hasPlayer, post.contentHtml],
  );

  useEffect(() => {
    if (!hasNativeHandler(WebKitMessageHandlers.BriefAudio)) {
      return undefined;
    }

    const onState = (event: Event) =>
      setState((event as CustomEvent<BriefAudioState>).detail);
    globalThis.addEventListener(BRIEF_AUDIO_STATE_EVENT, onState);
    setHasPlayer(true);
    postNativeMessage(WebKitMessageHandlers.BriefAudio, { action: 'state' });

    return () =>
      globalThis.removeEventListener(BRIEF_AUDIO_STATE_EVENT, onState);
  }, []);

  const toggle = useCallback(() => {
    if (isPlaying) {
      postNativeMessage(WebKitMessageHandlers.BriefAudio, { action: 'pause' });
      return;
    }

    // The same brief goes on from where it was paused.
    postNativeMessage(WebKitMessageHandlers.BriefAudio, {
      action: 'play',
      id: post.id,
      // A brief is titled with its date, which says little on the Lock Screen.
      title: post.title ? `Briefing, ${post.title}` : 'Your briefing',
      passages,
    });
  }, [isPlaying, passages, post.id, post.title]);

  return {
    isSupported: passages.length > 0,
    isPlaying,
    isPaused: isCurrent && !isPlaying,
    toggle,
  };
};
