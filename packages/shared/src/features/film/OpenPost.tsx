import type { MouseEvent, ReactElement } from 'react';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../components/buttons/Button';
import Link from '../../components/utilities/Link';

interface OpenPostProps {
  path: string;
  onClick: (event: MouseEvent) => void;
}

/** The page of a post takes a moment, so the button says it's on its way. */
export const OpenPost = ({ path, onClick }: OpenPostProps): ReactElement => {
  const events = useRouter()?.events;
  const [isOpening, setIsOpening] = useState(false);

  useEffect(() => {
    const onStart = (url: string) => setIsOpening(url.includes(path));
    const onEnd = () => setIsOpening(false);
    events?.on('routeChangeStart', onStart);
    events?.on('routeChangeError', onEnd);

    return () => {
      events?.off('routeChangeStart', onStart);
      events?.off('routeChangeError', onEnd);
    };
  }, [events, path]);

  return (
    <Link href={path} passHref>
      <Button
        tag="a"
        variant={ButtonVariant.Float}
        size={ButtonSize.Large}
        loading={isOpening}
        onClick={onClick}
      >
        Open post
      </Button>
    </Link>
  );
};
