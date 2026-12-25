import React from 'react';
import dynamic from 'next/dynamic';
import classNames from 'classnames';
import { CameraIcon, ClearIcon } from '../icons';
import { IconSize } from '../Icon';
import { ModalSize } from '../modals/common/types';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { useControlledImageUpload } from '../../hooks/useControlledImageUpload';
import { COVER_PHONE_SHARE, COVER_SIZE } from '../../lib/imageCrop';

const ImageCropModal = dynamic(
  () => import(/* webpackChunkName: "imageCropModal" */ './ImageCropModal'),
  { ssr: false },
);

interface ControlledCoverUploadProps {
  name: string;
  fileSizeLimitMB?: number;
  currentImageName: string;
  className?: string;
}

const ControlledCoverUpload = ({
  name,
  fileSizeLimitMB,
  currentImageName,
  className,
}: ControlledCoverUploadProps) => {
  const {
    displayImage,
    crop,
    inputRef,
    onFileChange,
    onDragOver,
    onDrop,
    onRemove,
    onUploadClick,
    acceptedTypes,
  } = useControlledImageUpload({
    name,
    fileSizeLimitMB,
    currentImageName,
    fallbackImage: undefined,
  });

  return (
    <div
      className={classNames(
        'group relative h-24 w-full tablet:h-32',
        className,
      )}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className="relative h-full w-full overflow-hidden rounded-16">
        {displayImage ? (
          <img
            src={displayImage}
            alt="Profile cover"
            className="h-full w-full object-cover"
            data-testid="image_cover_file"
          />
        ) : (
          <div className="h-full w-full bg-surface-float" />
        )}
      </div>
      <div className="absolute right-6 top-1/2 flex -translate-y-1/2 gap-2">
        <Button
          type="button"
          className="bg-shadow-shadow3"
          variant={ButtonVariant.Float}
          size={ButtonSize.Small}
          icon={<CameraIcon size={IconSize.Medium} />}
          aria-label="Upload cover"
          onClick={onUploadClick}
        />
        <Button
          type="button"
          className="bg-shadow-shadow3"
          variant={ButtonVariant.Float}
          size={ButtonSize.Small}
          icon={<ClearIcon size={IconSize.Medium} />}
          aria-label="Remove cover"
          onClick={onRemove}
        />
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={acceptedTypes}
        className="hidden"
        data-testid="cover_file_input"
        onChange={onFileChange}
      />
      {crop && (
        <ImageCropModal
          {...crop}
          isOpen
          name="cover"
          title="Position your cover"
          description="Drag to move the image. Phones show only the middle, so keep the important part between the dashed lines."
          target={COVER_SIZE}
          size={ModalSize.Large}
          className={{ stage: 'aspect-[5/2]', frame: 'w-full' }}
          guides={
            <>
              <div
                className="absolute inset-y-0 left-1/2 -translate-x-1/2 border-x-2 border-dashed border-white"
                style={{ width: `${COVER_PHONE_SHARE * 100}%` }}
              />
              {/* The avatar's box over the cover on a desktop profile. */}
              <div className="absolute left-[3.125%] top-[44.4%] flex aspect-square w-[15.625%] justify-center rounded-16 border-2 border-dashed border-white bg-overlay-primary-pepper pt-1 text-white typo-caption2 tablet:pt-3 tablet:typo-footnote">
                Avatar
              </div>
            </>
          }
        />
      )}
    </div>
  );
};

export default ControlledCoverUpload;
