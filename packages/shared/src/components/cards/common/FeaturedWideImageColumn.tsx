import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import classNames from 'classnames';
import { HIGH_PRIORITY_IMAGE_PROPS, Image, ImageType } from '../../image/Image';
import { PlayIcon } from '../../icons';
import { IconSize } from '../../Icon';
import type { FeaturedWideColSpan } from './featuredWide';
import { IMAGE_COL_SPAN } from './featuredWide';
import { gridCoverImageSizes } from '../../../lib/image';

export type FeaturedWideImageColumnProps = {
  image?: string;
  alt: string;
  wideColSpan: FeaturedWideColSpan;
  overlay?: ReactNode;
  shouldDimImage?: boolean;
  isVideoType?: boolean;
  eagerLoadImage?: boolean;
};

export const FeaturedWideImageColumn = ({
  image,
  alt,
  wideColSpan,
  overlay,
  shouldDimImage,
  isVideoType,
  eagerLoadImage,
}: FeaturedWideImageColumnProps): ReactElement => (
  <div
    className={classNames(
      'relative flex h-full min-w-0 items-center justify-center overflow-hidden rounded-r-16',
      IMAGE_COL_SPAN[wideColSpan],
    )}
  >
    {!!image && (
      <Image
        aria-hidden
        alt=""
        loading="lazy"
        src={image}
        sizes={gridCoverImageSizes}
        type={ImageType.Post}
        className={classNames(
          'absolute inset-0 size-full scale-110 object-cover blur-xl',
          shouldDimImage && 'opacity-16',
        )}
      />
    )}
    {overlay}
    {isVideoType && !overlay && (
      <>
        <span
          aria-hidden
          className="absolute inset-0 bg-overlay-tertiary-black"
        />
        <PlayIcon
          secondary
          size={IconSize.XXLarge}
          data-testid="playIconVideoPost"
          className="absolute"
        />
      </>
    )}
    {!!image && (
      <Image
        alt={alt}
        src={image}
        sizes={gridCoverImageSizes}
        type={ImageType.Post}
        className={classNames(
          'relative size-full object-contain',
          shouldDimImage && 'opacity-16',
        )}
        {...(eagerLoadImage ? HIGH_PRIORITY_IMAGE_PROPS : { loading: 'lazy' })}
      />
    )}
  </div>
);
