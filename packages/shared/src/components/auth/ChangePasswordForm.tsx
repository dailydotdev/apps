import type { FormEvent, ReactElement } from 'react';
import React, { useState } from 'react';
import { formToJson } from '../../lib/form';
import AuthHeader from './AuthHeader';
import { AuthActionBar } from './AuthActionBar';
import type { AuthFormProps } from './common';
import { AuthModalText } from './common';
import AuthForm from './AuthForm';
import { PasswordField } from '../fields/PasswordField';
import { useToastNotification } from '../../hooks/useToastNotification';
import { betterAuthResetPassword } from '../../lib/betterAuth';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../../lib/auth';
import { getAuthRequestErrorMessage } from '../../lib/authErrors';
import Alert, { AlertType } from '../widgets/Alert';

interface ChangePasswordFormProps extends AuthFormProps {
  onSubmit: () => void;
  token?: string;
  // Lets someone whose link expired while the page was open ask for another
  onRequestNewLink?: () => void;
}

// Better Auth's answer to an expired or already used reset link
const isExpiredTokenError = ({
  code,
  error,
}: {
  code?: string;
  error?: string;
}): boolean => code === 'INVALID_TOKEN' || /^invalid token$/i.test(error ?? '');

function ChangePasswordForm({
  onSubmit,
  simplified,
  token,
  onRequestNewLink,
}: ChangePasswordFormProps): ReactElement {
  const [hint, setHint] = useState('');
  const [isLinkExpired, setIsLinkExpired] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { displayToast } = useToastNotification();

  const onChangePasswordSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const { password } = formToJson<{ password: string }>(e.currentTarget);

    if (!token) {
      return;
    }

    setIsLoading(true);
    setHint('');
    const res = await betterAuthResetPassword(password, token);
    setIsLoading(false);

    if (res.error) {
      if (isExpiredTokenError(res)) {
        setIsLinkExpired(true);
        return;
      }

      setHint(getAuthRequestErrorMessage(res.error) ?? res.error);
      return;
    }

    displayToast('Password changed. Log in to continue.');
    onSubmit();
  };

  return (
    <>
      <AuthHeader simplified={simplified} title="Create a new password" />
      <AuthForm
        className="flex flex-col items-end px-6 pt-6"
        onSubmit={onChangePasswordSubmit}
        data-testid="recovery_form"
      >
        <AuthModalText className="mb-6 text-center">
          Please enter your new password. A password strength meter will guide
          you if your password is strong enough.
        </AuthModalText>
        <AuthModalText className="mb-6 text-center">
          Once it&apos;s changed, you&apos;ll be logged out on all your devices.
        </AuthModalText>
        <PasswordField
          required
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={PASSWORD_MAX_LENGTH}
          helperText={`At least ${PASSWORD_MIN_LENGTH} characters`}
          hint={hint}
          showStrength={!hint}
          onChange={() => hint && setHint('')}
          label="Create new password"
          inputId="password"
          type="password"
          name="password"
          className={{ container: 'w-full' }}
        />
        {isLinkExpired && (
          <Alert
            className="mt-4 w-full"
            type={AlertType.Error}
            title="This reset link expired. Send yourself a new one."
          />
        )}
        {isLinkExpired && onRequestNewLink ? (
          <AuthActionBar type="button" onClick={onRequestNewLink}>
            Send a new link
          </AuthActionBar>
        ) : (
          <AuthActionBar type="submit" disabled={isLoading} loading={isLoading}>
            Change password
          </AuthActionBar>
        )}
      </AuthForm>
    </>
  );
}

export default ChangePasswordForm;
