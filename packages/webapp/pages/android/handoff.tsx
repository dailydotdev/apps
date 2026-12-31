import type { ReactElement } from 'react';
import React, { useEffect, useRef, useState } from 'react';
import type { NextSeoProps } from 'next-seo';
import { Button } from '@dailydotdev/shared/src/components/buttons/Button';
import { ButtonVariant } from '@dailydotdev/shared/src/components/buttons/common';
import type { AppHandoff } from '@dailydotdev/shared/src/lib/betterAuth';
import {
  createAppHandoff,
  getBetterAuthSocialRedirectData,
} from '@dailydotdev/shared/src/lib/betterAuth';
import { getUserDefaultTimezone } from '@dailydotdev/shared/src/lib/timezones';
import { moveWebPushToApp } from '@dailydotdev/shared/src/lib/webPush';
import { Seo } from '../../components/Seo';
import { AndroidPassage } from '../../components/AndroidPassage';
import {
  getAndroidReturnIntent,
  getAndroidReturnUrl,
  isOpenedByAndroidApp,
} from '../../lib/androidHandoff';
import { noindexSeoProps } from '../../next-seo';

const seo: NextSeoProps = { title: 'Opening the app', ...noindexSeoProps };

const providers = ['github', 'google'];

// A code lasts a minute, and a member who has to tap may take longer.
const renewCodeAfterMs = 40 * 1000;

const getProviderUrl = async (
  provider: string,
  intent: string | null,
): Promise<string | undefined> => {
  const callback = new URL(window.location.href);
  callback.searchParams.set('done', '1');
  const { url } = await getBetterAuthSocialRedirectData(
    provider,
    callback.toString(),
    {
      timezone: getUserDefaultTimezone(),
      ...(intent && { signupIntent: intent }),
    },
  );
  return url;
};

/**
 * Opened by the Android app in the phone's browser, to bring back who is
 * signed in here: after the update from the old app, which ran in this
 * browser, or once the provider in the address has signed them in.
 */
function AndroidHandoffPage(): ReactElement {
  const hasStarted = useRef(false);
  const [returnIntent, setReturnIntent] = useState<string>();

  useEffect(() => {
    if (hasStarted.current) {
      return;
    }
    hasStarted.current = true;

    const params = new URLSearchParams(window.location.search);
    const provider = params.get('provider');
    const isLeaving =
      !!provider && providers.includes(provider) && !params.has('done');

    let hadPush = false;

    const comeBack = async () => {
      const handoff: AppHandoff = params.has('error')
        ? { error: 'failed' }
        : await createAppHandoff(params.get('challenge') ?? '');
      const isFailed = 'error' in handoff && handoff.error === 'failed';

      // Not for a sign-in, not when the app would have to try again, and never
      // because of a link someone made.
      if (!provider && !isFailed && !hadPush && isOpenedByAndroidApp()) {
        hadPush = await moveWebPushToApp();
      }

      const result = { ...handoff, push: hadPush };
      if (params.has('auto')) {
        window.location.replace(getAndroidReturnUrl(result));
      }
      setReturnIntent(getAndroidReturnIntent(result));

      if ('code' in handoff) {
        setTimeout(comeBack, renewCodeAfterMs);
      }
    };

    const start = async () => {
      if (isLeaving) {
        const url = await getProviderUrl(provider, params.get('intent'));
        if (url) {
          window.location.replace(url);
          return;
        }
        params.set('error', 'provider');
      }

      await comeBack();
    };

    start();
  }, []);

  return (
    <>
      <Seo {...seo} />
      <AndroidPassage message="Taking you to the daily.dev app">
        {returnIntent && (
          <Button tag="a" href={returnIntent} variant={ButtonVariant.Primary}>
            Continue in the app
          </Button>
        )}
      </AndroidPassage>
    </>
  );
}

export default AndroidHandoffPage;
