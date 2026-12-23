import type { ReactElement } from 'react';
import React, { useState } from 'react';
import classNames from 'classnames';
import { IconSize } from '../../../components/Icon';
import { MedalBadgeIcon } from '../../../components/icons/MedalBadge';
import { StarIcon } from '../../../components/icons/Star';
import type { AgentstoreAgent } from '../graphql';
import { hasScore } from '../lib';

const everyStar = [1, 2, 3, 4, 5];

const Star = ({
  isLit,
  size,
}: {
  isLit: boolean;
  size: IconSize;
}): ReactElement => (
  <StarIcon
    secondary={isLit}
    size={size}
    className={isLit ? 'text-accent-cheese-default' : 'text-text-quaternary'}
  />
);

export const Stars = ({
  value,
  size = IconSize.XSmall,
  className,
}: {
  value: number;
  size?: IconSize;
  className?: string;
}): ReactElement => (
  <span
    role="img"
    aria-label={`${value} out of 5 stars`}
    className={classNames('flex', className)}
  >
    {everyStar.map((star) => (
      <Star key={star} isLit={star <= value} size={size} />
    ))}
  </span>
);

export const StarsInput = ({
  value,
  size = IconSize.XSmall,
  onRate,
}: {
  value: number;
  size?: IconSize;
  onRate: (stars: number) => void;
}): ReactElement => {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <span className="flex" onMouseLeave={() => setHover(0)}>
      {everyStar.map((star) => (
        <button
          key={star}
          type="button"
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
          aria-pressed={value === star}
          onMouseEnter={() => setHover(star)}
          onFocus={() => setHover(star)}
          onBlur={() => setHover(0)}
          onClick={() => onRate(star)}
          className="focus-outline rounded-8 transition-transform hover:scale-110"
        >
          <Star isLit={star <= shown} size={size} />
        </button>
      ))}
    </span>
  );
};

/** A number once enough people rated it, "New" before. Trouble says so. */
export const Score = ({
  agent,
  className,
  newClassName = 'text-accent-cabbage-default',
}: {
  agent: AgentstoreAgent;
  className?: string;
  /** The color of "New". */
  newClassName?: string;
}): ReactElement => {
  if (agent.stage === 'fix') {
    return (
      <span className={classNames('text-status-warning', className)}>
        Needs a fix
      </span>
    );
  }

  if (agent.stage === 'retired') {
    return (
      <span className={classNames('text-text-tertiary', className)}>
        Retired
      </span>
    );
  }

  if (!hasScore(agent)) {
    return (
      <span className={classNames('font-bold', newClassName, className)}>
        New
      </span>
    );
  }

  return (
    <span
      className={classNames(
        'inline-flex items-center gap-0.5 tabular-nums',
        className,
      )}
    >
      <StarIcon
        secondary
        size={IconSize.Size16}
        className="text-accent-cheese-default"
      />
      {agent.rating?.toFixed(1)}
    </span>
  );
};

export const Proven = ({
  agent,
}: {
  agent: AgentstoreAgent;
}): ReactElement | null =>
  agent.stage === 'proven' ? (
    <span title="Proven" className="inline-flex shrink-0">
      <MedalBadgeIcon
        size={IconSize.Small}
        aria-label="Proven"
        className="text-accent-avocado-default"
      />
    </span>
  ) : null;
