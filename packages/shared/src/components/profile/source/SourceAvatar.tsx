import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { Image, ImageType } from '../../image/Image';
import type { Source } from '../../../graphql/sources';
import {
  getProfileImageThumbnailUrl,
  ProfileImageSize,
  sizeClasses,
} from '../../ProfilePicture';

export type SourceAvatarProps = {
  source: Pick<Source, 'image' | 'handle'>;
  className?: string;
  size?: ProfileImageSize;
};

export function SourceAvatar({
  source,
  size = ProfileImageSize.Large,
  className,
}: SourceAvatarProps): ReactElement | null {
  if (!source) {
    return null;
  }

  return (
    <Image
      className={classNames(
        'mr-2 rounded-full object-cover',
        sizeClasses[size],
        className,
      )}
      src={source.image && getProfileImageThumbnailUrl(source.image, size)}
      alt={`Avatar of ${source.handle}`}
      loading="lazy"
      type={ImageType.Squad}
    />
  );
}
