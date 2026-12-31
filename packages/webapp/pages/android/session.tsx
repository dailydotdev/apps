import type { ReactElement } from 'react';
import React, { useEffect, useRef, useState } from 'react';
import type { NextSeoProps } from 'next-seo';
import { Button } from '@dailydotdev/shared/src/components/buttons/Button';
import { ButtonVariant } from '@dailydotdev/shared/src/components/buttons/common';
import { isAndroidNative } from '@dailydotdev/shared/src/lib/func';
import { Seo } from '../../components/Seo';
import { AndroidPassage } from '../../components/AndroidPassage';
import { redeemAndroidSession } from '../../lib/androidHandoff';
import { noindexSeoProps } from '../../next-seo';

const seo: NextSeoProps = { title: 'Signing you in', ...noindexSeoProps };

function AndroidSessionPage(): ReactElement {
  const hasStarted = useRef(false);
  const [isInBrowser, setIsInBrowser] = useState(false);

  useEffect(() => {
    if (hasStarted.current) {
      return;
    }
    hasStarted.current = true;

    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, '', pathname + search);

    // Only the app redeems a code. In a browser this page is a link that did
    // not reach it.
    if (!isAndroidNative()) {
      setIsInBrowser(true);
      return;
    }

    redeemAndroidSession().then((next) => window.location.replace(next));
  }, []);

  return (
    <>
      <Seo {...seo} />
      {isInBrowser ? (
        <AndroidPassage message="Open the daily.dev app to continue">
          <Button tag="a" href="/" variant={ButtonVariant.Primary}>
            Stay in the browser
          </Button>
        </AndroidPassage>
      ) : (
        <AndroidPassage message="Signing you in" />
      )}
    </>
  );
}

export default AndroidSessionPage;
