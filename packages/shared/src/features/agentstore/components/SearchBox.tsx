import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { IconSize } from '../../../components/Icon';
import { ArrowIcon } from '../../../components/icons/Arrow';
import { MiniCloseIcon } from '../../../components/icons/MiniClose';
import { SearchIcon } from '../../../components/icons/Search';
import styles from './agentstore.module.css';

const SEARCH_LABEL = 'What are you stuck on?';

export const SearchBox = ({
  value,
  onChange,
  onSubmit,
  hasClear,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  /** Where results show while someone types, clearing replaces submitting. */
  hasClear?: boolean;
  autoFocus?: boolean;
}): ReactElement => (
  <form
    role="search"
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit?.();
    }}
    className={classNames(
      styles.search,
      'flex h-16 w-full items-center gap-3 rounded-20 border border-border-subtlest-secondary pl-5 pr-3 transition-colors focus-within:border-border-subtlest-primary',
    )}
  >
    <SearchIcon size={IconSize.Small} className="text-text-tertiary" />
    <input
      // Someone who opens the search page came to type.
      // eslint-disable-next-line jsx-a11y/no-autofocus
      autoFocus={autoFocus}
      aria-label={SEARCH_LABEL}
      placeholder={SEARCH_LABEL}
      value={value}
      maxLength={500}
      onChange={(event) => onChange(event.target.value)}
      className="min-w-0 flex-1 bg-transparent text-text-primary outline-none typo-body placeholder:text-text-quaternary tablet:typo-title3"
    />
    {hasClear && value ? (
      <Button
        type="button"
        size={ButtonSize.Medium}
        variant={ButtonVariant.Tertiary}
        icon={<MiniCloseIcon />}
        aria-label="Clear"
        onClick={() => onChange('')}
      />
    ) : (
      <Button
        type="submit"
        size={ButtonSize.Medium}
        variant={ButtonVariant.Primary}
        icon={<ArrowIcon className="rotate-90" />}
        aria-label="Search"
      />
    )}
  </form>
);
