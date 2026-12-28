import type { ReactElement } from 'react';
import React from 'react';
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
import { useBriefAudio } from '../hooks/useBriefAudio';

interface BriefListenButtonProps {
  post: Post;
  origin: Origin;
}

export const BriefListenButton = ({
  post,
  origin,
}: BriefListenButtonProps): ReactElement | null => {
  const { isSupported, isPlaying, toggle } = useBriefAudio(post);
  const { logEvent } = useLogContext();
  const postLogEvent = usePostLogEvent();

  if (!isSupported || !post.contentHtml) {
    return null;
  }

  const onClick = () => {
    if (!isPlaying) {
      logEvent(postLogEvent(LogEvent.ListenBrief, post, { extra: { origin } }));
    }
    toggle();
  };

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
