import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import type { DailyMediaImageWidth } from '../../../lib/image';
import { getResizedImageUrl } from '../../../lib/image';
import type { AgentstoreAgent } from '../graphql';
import { getAssetUrl } from '../lib';
import styles from './agentstore.module.css';

/** Every Agent has one picture: what you get from it. */
export const Cover = ({
  agent,
  width,
  className,
}: {
  agent: Pick<AgentstoreAgent, 'image'>;
  /** Left out, the picture comes in full size. */
  width?: DailyMediaImageWidth;
  className?: string;
}): ReactElement => (
  <img
    src={width ? getResizedImageUrl(agent.image, width) : agent.image}
    alt=""
    className={classNames('block bg-surface-float object-cover', className)}
  />
);

/** The Agent's picture at the size of a list row. */
export const Thumb = ({
  agent,
  className,
}: {
  agent: Pick<AgentstoreAgent, 'image'>;
  className?: string;
}): ReactElement => (
  <Cover
    agent={agent}
    width={320}
    className={classNames('aspect-[4/3] shrink-0', className)}
  />
);

const enemies = [1, 2, 3, 4, 5, 6, 7, 8];

/** What someone gets from Game Art, for the steps on the front page. */
export const EnemySheet = ({
  className,
}: {
  className?: string;
}): ReactElement => (
  <span
    className={classNames(
      styles.enemies,
      'grid grid-cols-4 content-start',
      className,
    )}
  >
    {enemies.map((enemy) => (
      <img
        key={enemy}
        src={getAssetUrl(`enemies/${enemy}.webp`)}
        alt=""
        loading="lazy"
        className="aspect-square w-full p-[6%]"
      />
    ))}
  </span>
);
