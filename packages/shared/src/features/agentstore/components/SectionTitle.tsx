import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import {
  Typography,
  TypographyTag,
  TypographyType,
} from '../../../components/typography/Typography';

export const SectionTitle = ({
  children,
}: {
  children: ReactNode;
}): ReactElement => (
  <div className="flex min-h-8 items-center">
    <Typography tag={TypographyTag.H2} type={TypographyType.Title3} bold>
      {children}
    </Typography>
  </div>
);
