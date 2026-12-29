import type { ReactElement } from 'react';
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { AuthTriggers } from '@dailydotdev/shared/src/lib/auth';
import {
  getAuthorizeUrl,
  getOAuthPrompts,
  LOGIN_PROMPT,
  MAX_AGE_PARAM,
} from '@dailydotdev/shared/src/lib/oauthRequest';
import {
  agentstoreSignupPath,
  getAgentstoreRequestApp,
} from '@dailydotdev/shared/src/features/agentstore/signup';
import { AgentstoreRequestHead } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreRequestHead';
import Logo, { LogoPosition } from '@dailydotdev/shared/src/components/Logo';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '@dailydotdev/shared/src/components/typography/Typography';
import { noindexSeoProps } from '../../next-seo';

const needsReauthentication = (search: string): boolean => {
  const params = new URLSearchParams(search);
  return (
    getOAuthPrompts(params).includes(LOGIN_PROMPT) || params.has(MAX_AGE_PARAM)
  );
};

const OAuthLoginPage = (): ReactElement => {
  const router = useRouter();
  const { showLogin, user, isAuthReady } = useAuthContext();
  const hasFreshLogin = useRef(false);
  const [shouldReauthenticate, setShouldReauthenticate] = useState(false);

  useEffect(() => {
    if (!isAuthReady) {
      return;
    }

    if (!user && getAgentstoreRequestApp(window.location.search)) {
      router.replace(`${agentstoreSignupPath}${window.location.search}`);
      return;
    }

    if (!user) {
      hasFreshLogin.current = true;
      showLogin({ trigger: AuthTriggers.OAuth });
      return;
    }

    if (
      !hasFreshLogin.current &&
      needsReauthentication(window.location.search)
    ) {
      setShouldReauthenticate(true);
      return;
    }

    window.location.href = getAuthorizeUrl(window.location.search);
    // The router changes identity on every navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthReady, user, showLogin]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6">
      <AgentstoreRequestHead path={agentstoreSignupPath} />
      <Logo
        position={LogoPosition.Relative}
        logoClassName={{ container: 'h-8' }}
      />
      {shouldReauthenticate && (
        <Typography
          type={TypographyType.Callout}
          color={TypographyColor.Secondary}
          className="max-w-[30rem] text-center"
        >
          This app asked you to sign in again. Please log out of daily.dev, then
          start the sign-in from the app again. You will be asked to log in.
        </Typography>
      )}
    </main>
  );
};

OAuthLoginPage.layoutProps = { seo: { ...noindexSeoProps } };

export default OAuthLoginPage;
