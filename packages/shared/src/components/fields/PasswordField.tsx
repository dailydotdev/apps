import type { ReactElement } from 'react';
import React, { useState } from 'react';
import classNames from 'classnames';
import { passwordStrength } from 'check-password-strength';
import type { TextFieldProps } from './TextField';
import { TextField } from './TextField';
import { EyeIcon, EyeCancelIcon, LockIcon } from '../icons';
import { IconSize } from '../Icon';

type PasswordStrengthState = {
  label: string;
  className: string;
  progress: string;
  field: string;
};

// A weak password is still accepted, so it reads as a nudge, not an error
const weakPasswordState: PasswordStrengthState = {
  label: 'Could be stronger',
  className: 'text-status-warning',
  progress: 'bg-status-warning w-1/6',
  field: 'password-2',
};

const passwordStrengthStates: Record<number, PasswordStrengthState> = {
  0: weakPasswordState,
  1: weakPasswordState,
  2: {
    label: `You're almost there`,
    className: 'text-status-warning',
    progress: 'bg-status-warning w-1/4',
    field: 'password-2',
  },
  3: {
    label: 'Strong as it gets',
    className: 'text-status-success',
    progress: 'bg-status-success w-1/2',
    field: 'password-3',
  },
};

// Only show the characters left once they're about to run out
const MAX_LENGTH_COUNTER_THRESHOLD = 10;

export interface PasswordFieldProps extends TextFieldProps {
  showStrength?: boolean;
  /** Shown before anything is typed, e.g. the password rules */
  helperText?: string;
}

export function PasswordField({
  type = 'password',
  showStrength = true,
  showMaxLength = true,
  helperText,
  className,
  autoComplete = 'off',
  ...props
}: PasswordFieldProps): ReactElement {
  const [value, setValue] = useState<string | null>(null);
  const [useType, setUseType] = useState(type);
  const [passwordStrengthLevel, setPasswordStrengthLevel] = useState<number>(0);
  const [isValid, setIsValid] = useState<boolean>(!props.hint);
  const isPasswordVisible = useType === 'text';
  const strengthState: PasswordStrengthState = isValid
    ? passwordStrengthStates[passwordStrengthLevel]
    : {
        label: `Use at least ${props.minLength} characters`,
        className: 'text-status-error',
        progress: 'bg-status-error w-1/6',
        field: 'password-0',
      };
  const shouldShowStrength = !!value && showStrength;
  const isNearMaxLength =
    !!props.maxLength &&
    (value?.length ?? 0) >= props.maxLength - MAX_LENGTH_COUNTER_THRESHOLD;
  const getHint = (): string | undefined => {
    // An error passed in (e.g. from the server) wins over the strength label.
    if (props.hint) {
      return props.hint;
    }

    if (shouldShowStrength) {
      return strengthState.label;
    }

    return value ? undefined : helperText;
  };
  const Icon = !isPasswordVisible ? EyeIcon : EyeCancelIcon;

  const onChange = (input: string) => {
    setPasswordStrengthLevel(passwordStrength(input).id);
    setValue(input);
    props.valueChanged?.(input);
  };

  return (
    <TextField
      {...props}
      autoComplete={autoComplete}
      type={useType}
      valueChanged={onChange}
      leftIcon={
        <LockIcon aria-hidden role="presentation" size={IconSize.Small} />
      }
      hint={getHint()}
      showMaxLength={showMaxLength && isNearMaxLength}
      validityChanged={(validityCheck) =>
        !props.hint && setIsValid(validityCheck)
      }
      valid={!props.hint}
      className={{
        ...className,
        hint: classNames(
          props.hint && 'text-status-error',
          !props.hint && shouldShowStrength && strengthState.className,
        ),
        baseField: shouldShowStrength ? strengthState.field : undefined,
        input: 'hide-ms-reveal',
      }}
      progress={shouldShowStrength ? strengthState.progress : undefined}
      actionButton={
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            setUseType((_type) => (_type === 'password' ? 'text' : 'password'));
          }}
          aria-label={`Toggle password visibility, current is ${
            isPasswordVisible ? 'visible' : 'hidden'
          }`}
        >
          <Icon className="text-text-secondary" />
        </button>
      }
    />
  );
}
