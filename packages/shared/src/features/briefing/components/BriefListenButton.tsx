import type { ReactElement } from 'react';
import React, { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import type { Post } from '../../../graphql/posts';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { PauseIcon, VolumeIcon } from '../../../components/icons';
import { useLogContext } from '../../../contexts/LogContext';
import type { Origin } from '../../../lib/log';
import { LogEvent } from '../../../lib/log';
import { usePostLogEvent } from '../../../lib/feed';
import { removeQueryParam } from '../../../lib/links';
import { useBriefAudio } from '../hooks/useBriefAudio';

// "Listen" on a briefing's push opens the page with this, in the iOS app.
export const BRIEF_LISTEN_PARAM = 'listen';

interface BriefListenButtonProps {
  post: Post;
  origin: Origin;
}

export const BriefListenButton = ({
  post,
  origin,
}: BriefListenButtonProps): ReactElement | null => {
  const { isSupported, isPlaying, isPaused, toggle } = useBriefAudio(post);
  const { logEvent } = useLogContext();
  const postLogEvent = usePostLogEvent();
  const router = useRouter();

  const onClick = () => {
    if (!isPlaying && !isPaused) {
      logEvent(postLogEvent(LogEvent.ListenBrief, post, { extra: { origin } }));
    }
    toggle();
  };
  const onListen = useRef(onClick);
  onListen.current = onClick;

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    const { href, search } = globalThis.location;
    if (!new URLSearchParams(search).has(BRIEF_LISTEN_PARAM)) {
      return;
    }

    // Taken off first: coming back to this page must not start it again.
    router.replace(removeQueryParam(href, BRIEF_LISTEN_PARAM), undefined, {
      shallow: true,
    });
    onListen.current();
  }, [isSupported, router]);

  if (!isSupported) {
    return null;
  }

  return (
    <Button
      aria-label={isPlaying ? 'Pause briefing' : 'Listen to briefing'}
      icon={isPlaying ? <PauseIcon secondary /> : <VolumeIcon />}
      onClick={onClick}
      size={ButtonSize.Medium}
      variant={ButtonVariant.Tertiary}
    />
  );
};
