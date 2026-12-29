import type { NextSeoProps } from 'next-seo';
import type { ReactElement } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import HeaderLogo from '@dailydotdev/shared/src/components/layout/HeaderLogo';
import ChangePasswordForm from '@dailydotdev/shared/src/components/auth/ChangePasswordForm';
import {
  AuthModalText,
  OnboardingActions,
} from '@dailydotdev/shared/src/components/auth/common';
import {
  Button,
  ButtonVariant,
} from '@dailydotdev/shared/src/components/buttons/Button';
import { onboardingUrl } from '@dailydotdev/shared/src/lib/constants';
import { noindexSeoProps } from '../next-seo';

const seo: NextSeoProps = { ...noindexSeoProps };

const ResetPassword = (): ReactElement | null => {
  const router = useRouter();

  if (!router.isReady) {
    return null;
  }

  const token = router.query.token as string;
  const error = router.query.error as string;
  const onRequestNewLink = () =>
    router.push(`${onboardingUrl}?action=${OnboardingActions.Recover}`);

  if (error || !token) {
    return (
      <div className="flex min-h-screen w-full flex-col items-center px-4 py-10">
        <HeaderLogo onLogoClick={() => router.push('/')} />
        <div className="mt-10 flex max-w-[30rem] flex-col items-center">
          <AuthModalText className="text-center">
            {error === 'INVALID_TOKEN'
              ? 'This reset link expired or was already used.'
              : "This reset link isn't valid."}
          </AuthModalText>
          <Button
            className="mt-6"
            variant={ButtonVariant.Primary}
            onClick={onRequestNewLink}
          >
            Send a new link
          </Button>
          <Button
            className="mt-2"
            variant={ButtonVariant.Tertiary}
            onClick={() => router.push('/')}
          >
            Go to homepage
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col items-center px-4 py-10">
      <HeaderLogo onLogoClick={() => router.push('/')} />
      <div className="mt-10 w-full max-w-[30rem]">
        <ChangePasswordForm
          token={token}
          onSubmit={() =>
            router.push(`${onboardingUrl}?action=${OnboardingActions.Login}`)
          }
          onRequestNewLink={onRequestNewLink}
          simplified
        />
      </div>
    </div>
  );
};

ResetPassword.layoutProps = { seo };

export default ResetPassword;
