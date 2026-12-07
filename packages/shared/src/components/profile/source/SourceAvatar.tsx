import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { Image, ImageType } from '../../image/Image';
import type { Source } from '../../../graphql/sources';
import {
  isResizableProfileImageSize,
  ProfileImageSize,
  sizeClasses,
} from '../../ProfilePicture';
import { getThumbnailImageUrl } from '../../../lib/image';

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
      src={
        source.image && isResizableProfileImageSize(size)
          ? getThumbnailImageUrl(source.image)
          : source.image
      }
      alt={`Avatar of ${source.handle}`}
      loading="lazy"
      type={ImageType.Squad}
    />
  );
}
