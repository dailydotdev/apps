import type { ReactElement } from 'react';
import React from 'react';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '../typography/Typography';
import { Button, ButtonVariant } from '../buttons/Button';
import { RefreshIcon, TerminalIcon } from '../icons';
import { statusPage } from '../../lib/constants';
import { anchorDefaultRel } from '../../lib/strings';
import { cloudinaryCharmSomethingWentWrong } from '../../lib/image';
import { Image } from '../image/Image';

function ServerError({ onRetry }: { onRetry?: () => void }): ReactElement {
  return (
    <div className="flex max-h-full w-full flex-col items-center justify-center gap-4 self-center text-center laptop:w-[21.25rem] laptop:max-w-[21.25rem]">
      <Image
        className="h-40 w-40 object-contain"
        src={cloudinaryCharmSomethingWentWrong}
        alt="daily.dev charm, something went wrong"
        loading="lazy"
      />
      <Typography type={TypographyType.LargeTitle} bold>
        Something went wrong
      </Typography>
      <Typography
        type={TypographyType.Body}
        bold
        color={TypographyColor.Tertiary}
      >
        We couldn&apos;t load your feed. Try again in a moment.
      </Typography>
      {onRetry && (
        <Button
          variant={ButtonVariant.Primary}
          className="w-full"
          icon={<RefreshIcon />}
          onClick={onRetry}
        >
          Try again
        </Button>
      )}
      <Button
        variant={ButtonVariant.Subtle}
        className="w-full"
        icon={<TerminalIcon />}
        href={statusPage}
        target="_blank"
        rel={anchorDefaultRel}
        tag="a"
      >
        Check system status
      </Button>
    </div>
  );
}
export default ServerError;
