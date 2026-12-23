import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { IconSize } from '../../../components/Icon';
import { CopyIcon } from '../../../components/icons/Copy';
import { VIcon } from '../../../components/icons/V';
import { useCopyText } from '../../../hooks/useCopy';

/** Text to copy: the text is the button, and the icon confirms. */
export const CopyLine = ({
  lines,
  label,
  isCommand,
  isCode = isCommand,
  onCopy,
  className,
}: {
  /** Copied together, one per row. */
  lines: string[];
  label: string;
  /** Starts every line with a prompt sign. */
  isCommand?: boolean;
  isCode?: boolean;
  onCopy?: () => void;
  className?: string;
}): ReactElement => {
  const [isCopied, copy] = useCopyText(lines.join('\n'));

  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => {
        copy({ disableToast: true });
        onCopy?.();
      }}
      className={classNames(
        'focus-outline group/copy flex w-full items-center gap-3 rounded-14 bg-surface-float px-4 py-3 text-left transition-colors hover:bg-surface-hover',
        className,
      )}
    >
      <span
        className={classNames(
          'flex min-w-0 flex-1 flex-col gap-1.5',
          isCode ? 'font-mono typo-footnote' : 'typo-callout',
        )}
      >
        {lines.map((line) => (
          <span key={line} className="flex gap-2">
            {isCommand && <span className="text-text-quaternary">$</span>}
            <span className="min-w-0 flex-1 break-words">{line}</span>
          </span>
        ))}
      </span>
      {isCopied ? (
        <VIcon
          size={IconSize.XSmall}
          className="shrink-0 text-status-success"
          aria-label="Copied"
        />
      ) : (
        <CopyIcon
          size={IconSize.XSmall}
          className="shrink-0 text-text-tertiary group-hover/copy:text-text-primary"
          aria-hidden
        />
      )}
    </button>
  );
};
