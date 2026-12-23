import type { ReactElement } from 'react';
import React, { useState } from 'react';
import classNames from 'classnames';
import type { AgentstoreAgentDetails } from '../graphql';
import { getAgentTone } from '../lib';
import { Cover } from './Cover';
import styles from './agentstore.module.css';

const PlayMark = ({ className }: { className: string }): ReactElement => (
  <span className="absolute inset-0 bg-gradient-to-t from-overlay-primary-pepper to-transparent">
    <span
      className={classNames(
        'absolute inset-0 m-auto flex items-center justify-center rounded-full bg-white text-black',
        className,
      )}
    >
      <svg aria-hidden viewBox="0 0 24 24" className="size-1/2">
        <path
          d="M8 5.5v13a1 1 0 0 0 1.5.9l10.6-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"
          fill="currentColor"
        />
      </svg>
    </span>
  </span>
);

/** The creator's guide: the Agent's picture until someone presses play. */
export const AgentVideo = ({
  agent,
  url,
  className,
}: {
  agent: Pick<AgentstoreAgentDetails, 'image' | 'name'>;
  url: string;
  className?: string;
}): ReactElement => {
  const [isPlaying, setIsPlaying] = useState(false);

  if (isPlaying) {
    return (
      // Creators upload the video without a captions file.
      // eslint-disable-next-line jsx-a11y/media-has-caption
      <video
        src={url}
        controls
        autoPlay
        className={classNames('bg-black object-contain', className)}
      />
    );
  }

  return (
    <button
      type="button"
      aria-label={`Watch how ${agent.name} works`}
      onClick={() => setIsPlaying(true)}
      className={classNames(
        'focus-outline relative block overflow-hidden',
        className,
      )}
    >
      <Cover agent={agent} className="size-full" />
      <PlayMark className="size-16" />
    </button>
  );
};

export const AgentGallery = ({
  agent,
}: {
  agent: AgentstoreAgentDetails;
}): ReactElement => {
  const [active, setActive] = useState(0);
  const shots = [
    ...agent.media.filter(({ type }) => type === 'video'),
    { type: 'image' as const, url: agent.image },
    ...agent.media.filter(({ type }) => type === 'image'),
  ];
  const shot = shots[active];

  return (
    <div className="flex flex-col gap-3">
      <div
        key={active}
        className={classNames(
          styles.enter,
          styles.glow,
          'aspect-[4/3] overflow-hidden rounded-24 laptop:aspect-[16/10]',
        )}
        style={getAgentTone(agent)}
      >
        {shot.type === 'video' ? (
          <AgentVideo agent={agent} url={shot.url} className="size-full" />
        ) : (
          <Cover agent={{ image: shot.url }} className="size-full" />
        )}
      </div>
      {shots.length > 1 && (
        <div className="flex flex-wrap gap-3">
          {shots.map(({ type, url }, index) => (
            <button
              key={url}
              type="button"
              aria-label={type === 'video' ? 'Video' : `Picture ${index + 1}`}
              aria-pressed={index === active}
              onClick={() => setActive(index)}
              className={classNames(
                'focus-outline relative aspect-[4/3] w-20 overflow-hidden rounded-12 border-2 transition-opacity',
                index === active
                  ? 'border-text-primary'
                  : 'border-transparent opacity-64 hover:opacity-100',
              )}
            >
              <Cover
                agent={{ image: type === 'video' ? agent.image : url }}
                width={320}
                className="size-full"
              />
              {type === 'video' && <PlayMark className="size-7" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
