import type { ReactElement } from 'react';
import React from 'react';
import { CardAction } from '../buttons/CardAction';
import { BulletListIcon } from '../icons/BulletList';
import { PlayIcon } from '../icons/Play';

/** Shows the view it goes to. */
export const HighlightsViewButton = ({
  isFilm,
  onToggle,
}: {
  isFilm: boolean;
  onToggle: () => void;
}): ReactElement => (
  <CardAction
    icon={isFilm ? <BulletListIcon /> : <PlayIcon />}
    label={isFilm ? 'Show as a list' : 'Play as a film'}
    onClick={onToggle}
  />
);
