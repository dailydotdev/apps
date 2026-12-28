import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import Logo, { LogoPosition } from '@dailydotdev/shared/src/components/Logo';
import { Loader } from '@dailydotdev/shared/src/components/Loader';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '@dailydotdev/shared/src/components/typography/Typography';

interface AndroidPassageProps {
  message: string;
  children?: ReactNode;
}

/** The screen between the Android app and the browser, on its way through. */
export const AndroidPassage = ({
  message,
  children,
}: AndroidPassageProps): ReactElement => (
  <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6 text-center">
    <Logo
      position={LogoPosition.Relative}
      logoClassName={{ container: 'h-8' }}
    />
    <Typography
      type={TypographyType.Callout}
      color={TypographyColor.Secondary}
      role="status"
    >
      {message}
    </Typography>
    {children ?? <Loader />}
  </main>
);
