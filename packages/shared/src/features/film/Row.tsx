import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';

interface RowProps {
  title: string;
  picture?: string;
  /** On the stage right now. */
  isCurrent: boolean;
  /** Played already. It stays, a little quieter. */
  isSeen: boolean;
  onClick: () => void;
}

/** One thing to play. */
export const Row = ({
  title,
  picture,
  isCurrent,
  isSeen,
  onClick,
}: RowProps): ReactElement => (
  <li>
    <button
      type="button"
      aria-current={isCurrent}
      onClick={onClick}
      className={classNames(
        'focus-outline group flex w-full min-w-0 items-center gap-3 rounded-12 px-2 py-1 text-left transition-colors typo-callout',
        isCurrent
          ? 'bg-surface-hover font-bold text-text-primary'
          : 'hover:bg-surface-float hover:text-text-primary',
        !isCurrent && (isSeen ? 'text-text-quaternary' : 'text-text-secondary'),
      )}
    >
      <span className="relative block h-9 w-14 overflow-hidden rounded-8 bg-surface-float">
        {picture && (
          <span
            style={{ backgroundImage: `url(${picture})` }}
            className={classNames(
              'absolute inset-0 bg-cover bg-center transition-opacity group-hover:opacity-100',
              !isCurrent && isSeen && 'opacity-32',
            )}
          />
        )}
        {isCurrent && (
          <span className="absolute inset-x-0 bottom-0 h-[0.1875rem] bg-background-default">
            <span
              data-progress
              className="block size-full origin-left scale-x-0 bg-text-primary"
            />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1 shrink truncate">{title}</span>
    </button>
  </li>
);
