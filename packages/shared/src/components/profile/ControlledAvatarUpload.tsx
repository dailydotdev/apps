import React from 'react';
import dynamic from 'next/dynamic';
import { CameraIcon, ClearIcon } from '../icons';
import { IconSize } from '../Icon';
import { ModalSize } from '../modals/common/types';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import { fallbackImages } from '../../lib/config';
import { useControlledImageUpload } from '../../hooks/useControlledImageUpload';
import { AVATAR_SIZE } from '../../lib/imageCrop';

const ImageCropModal = dynamic(
  () => import(/* webpackChunkName: "imageCropModal" */ './ImageCropModal'),
  { ssr: false },
);

interface ControlledAvatarUploadProps {
  name: string;
  currentImageName: string;
  fileSizeLimitMB?: number;
}

const ControlledAvatarUpload = ({
  name,
  currentImageName,
  fileSizeLimitMB,
}: ControlledAvatarUploadProps) => {
  const {
    displayImage,
    crop,
    inputRef,
    onFileChange,
    onDragOver,
    onDrop,
    onUploadClick,
    onRemove,
    acceptedTypes,
  } = useControlledImageUpload({
    name,
    fileSizeLimitMB,
    currentImageName,
    fallbackImage: fallbackImages.avatar,
  });

  return (
    <div
      className="group relative size-[120px]"
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className="relative size-full overflow-hidden rounded-26">
        <img
          src={displayImage ?? undefined}
          alt="Profile avatar"
          className="size-full object-cover"
          data-testid="image_avatar_file"
        />
      </div>
      <div className="cursor:pointer absolute top-0 flex h-full w-full items-center justify-center gap-2 rounded-26">
        <Button
          type="button"
          className="bg-shadow-shadow3"
          variant={ButtonVariant.Float}
          size={ButtonSize.Small}
          icon={<CameraIcon size={IconSize.Medium} />}
          aria-label="Upload profile picture"
          onClick={onUploadClick}
        />
        <Button
          type="button"
          className="bg-shadow-shadow3"
          variant={ButtonVariant.Float}
          size={ButtonSize.Small}
          icon={<ClearIcon size={IconSize.Medium} />}
          aria-label="Remove profile picture"
          onClick={onRemove}
        />
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={acceptedTypes}
        className="hidden"
        data-testid="avatar_file_input"
        onChange={onFileChange}
      />
      {crop && (
        <ImageCropModal
          {...crop}
          isOpen
          name="avatar"
          title="Position your profile picture"
          description="Drag to move the image. Some places show it as a circle, so keep the important part inside the dashed line."
          target={AVATAR_SIZE}
          size={ModalSize.Small}
          className={{
            stage: 'h-[min(18rem,40vh)]',
            frame: 'w-[min(15rem,34vh)]',
          }}
          guides={
            <div className="absolute inset-0 rounded-full border-2 border-dashed border-white" />
          }
        />
      )}
    </div>
  );
};

export default ControlledAvatarUpload;
