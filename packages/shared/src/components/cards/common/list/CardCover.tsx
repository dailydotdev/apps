import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import ConditionalWrapper from '../../../ConditionalWrapper';
import type { ReusedCardCoverProps } from '../SharedCardCover';
import { SharedCardCover } from '../SharedCardCover';
import { CardImage } from './ListCard';
import { useViewSize, ViewSize } from '../../../../hooks';
import { isPlaceholderImage, listCoverImageSizes } from '../../../../lib/image';

interface CardCoverProps extends ReusedCardCoverProps {
  className?: string;
}

export function CardCoverList({
  className,
  imageProps,
  ...props
}: CardCoverProps): ReactElement | null {
  const isLaptop = useViewSize(ViewSize.Laptop);
  const shouldHidePlaceholder = !isLaptop && isPlaceholderImage(imageProps.src);

  if (shouldHidePlaceholder) {
    return null;
  }

  return (
    <SharedCardCover
      {...props}
      imageProps={{
        sizes: listCoverImageSizes,
        ...imageProps,
        className: classNames(imageProps.className, 'w-full mobileXL:w-60'),
      }}
      CardImageComponent={CardImage}
      renderOverlay={({ overlay, image }) => (
        <ConditionalWrapper
          condition={!!overlay}
          wrapper={(component) => (
            <div className={classNames('relative flex', className)}>
              {overlay}
              {component}
            </div>
          )}
        >
          {image}
        </ConditionalWrapper>
      )}
    />
  );
}
