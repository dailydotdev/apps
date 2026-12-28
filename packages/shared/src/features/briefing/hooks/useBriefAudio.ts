import { useCallback, useEffect, useState } from 'react';
import type { Post } from '../../../graphql/posts';
import { WebKitMessageHandlers } from '../../../lib/ios';
import { hasNativeHandler, postNativeMessage } from '../../../lib/nativeBridge';
import { getBriefSpeech } from '../briefSpeech';

// What the wrapper answers with, whoever caused the change: this page, the
// Lock Screen, headphones or a phone call.
export const BRIEF_AUDIO_STATE_EVENT = 'brief-audio-state';

export interface BriefAudioState {
  id: string | null;
  isPlaying: boolean;
}

interface UseBriefAudio {
  isSupported: boolean;
  isPlaying: boolean;
  toggle: () => void;
}

// The wrapper reads the brief out loud, so it goes on with the phone locked.
export const useBriefAudio = (
  post: Pick<Post, 'id' | 'title' | 'contentHtml'>,
): UseBriefAudio => {
  const [isSupported, setIsSupported] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const isPlaying = playingId === post.id;

  useEffect(() => {
    if (!hasNativeHandler(WebKitMessageHandlers.BriefAudio)) {
      return undefined;
    }

    const onState = (event: Event) => {
      const { id, isPlaying: isOn } = (event as CustomEvent<BriefAudioState>)
        .detail;
      setPlayingId(isOn ? id : null);
    };
    globalThis.addEventListener(BRIEF_AUDIO_STATE_EVENT, onState);
    setIsSupported(true);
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
      title: post.title || 'Your briefing',
      passages: getBriefSpeech(post.contentHtml ?? ''),
    });
  }, [isPlaying, post.contentHtml, post.id, post.title]);

  return { isSupported, isPlaying, toggle };
};
