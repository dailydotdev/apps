import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { fallbackImages } from '../../../lib/config';
import { getResizedImageUrl } from '../../../lib/image';
import type { AgentstoreCreator } from '../lib';

const avatarSizes = {
  xs: 'size-6 rounded-8',
  sm: 'size-8 rounded-10',
  md: 'size-10 rounded-12',
  lg: 'size-14 rounded-16',
  xl: 'size-24 rounded-24',
};

/** An Agent has no picture of its own: it wears its creator's. */
export const CreatorAvatar = ({
  creator,
  size = 'md',
  className,
}: {
  creator: Pick<AgentstoreCreator, 'image'>;
  size?: keyof typeof avatarSizes;
  className?: string;
}): ReactElement => (
  <img
    src={
      creator.image
        ? getResizedImageUrl(creator.image, 192)
        : fallbackImages.avatar
    }
    alt=""
    className={classNames(
      'block shrink-0 bg-surface-float object-cover',
      avatarSizes[size],
      className,
    )}
  />
);
