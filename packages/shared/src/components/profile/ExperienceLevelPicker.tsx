import type { ReactElement } from 'react';
import React, { useId, useState } from 'react';
import classNames from 'classnames';
import { Button, ButtonColor, ButtonSize } from '../buttons/Button';
import { ButtonVariant } from '../buttons/common';
import { UserExperienceLevel } from '../../lib/user';

type UserExperienceLevelKey = keyof typeof UserExperienceLevel;

interface ExperienceLevelPickerProps {
  name: string;
  className?: string;
  label?: string;
  hint?: string;
  valid?: boolean;
  defaultValue?: UserExperienceLevelKey;
  onChange?: (value: UserExperienceLevelKey) => void;
}

const levels = Object.entries(UserExperienceLevel) as [
  UserExperienceLevelKey,
  UserExperienceLevel,
][];

export const ExperienceLevelPicker = ({
  name,
  className,
  label = 'Your experience level',
  hint,
  valid = true,
  defaultValue,
  onChange,
}: ExperienceLevelPickerProps): ReactElement => {
  const labelId = useId();
  const [selected, setSelected] = useState<UserExperienceLevelKey | undefined>(
    defaultValue,
  );

  return (
    <div data-field={name} className={classNames('flex flex-col', className)}>
      <span
        id={labelId}
        className={classNames(
          'mb-2 typo-callout',
          valid ? 'text-text-secondary' : 'text-status-error',
        )}
      >
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-invalid={!valid}
        tabIndex={-1}
        className="flex flex-wrap gap-2 outline-none"
      >
        {levels.map(([key, text]) => {
          const isSelected = selected === key;

          const onClick = () => {
            setSelected(key);
            onChange?.(key);
          };

          if (isSelected) {
            return (
              <Button
                key={key}
                type="button"
                role="radio"
                aria-checked
                size={ButtonSize.Small}
                variant={ButtonVariant.Primary}
                color={ButtonColor.Cabbage}
                onClick={onClick}
              >
                {text}
              </Button>
            );
          }

          return (
            <Button
              key={key}
              type="button"
              role="radio"
              aria-checked={false}
              size={ButtonSize.Small}
              variant={ButtonVariant.Float}
              className={classNames('btn-tag', !valid && 'border-status-error')}
              onClick={onClick}
            >
              {text}
            </Button>
          );
        })}
      </div>
      {selected && (
        <input
          type="text"
          className="hidden"
          name={name}
          value={selected}
          readOnly
        />
      )}
      {!!hint && (
        <div
          role={!valid ? 'alert' : undefined}
          className={classNames(
            'mt-2 px-2 typo-caption1',
            !valid ? 'text-status-error' : 'text-text-quaternary',
          )}
        >
          {hint}
        </div>
      )}
    </div>
  );
};
