import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import classNames from 'classnames';
import { CameraIcon, ClearIcon } from '../icons';
import { IconSize } from '../Icon';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '../typography/Typography';
import { useControlledImageUpload } from '../../hooks/useControlledImageUpload';
import { COVER_HEIGHT, COVER_WIDTH } from '../../lib/coverCrop';

const CoverCropModal = dynamic(
  () => import(/* webpackChunkName: "coverCropModal" */ './CoverCropModal'),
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
  fileSizeLimitMB = 5,
  currentImageName,
  className,
}: ControlledCoverUploadProps) => {
  const [picked, setPicked] = useState<{ src: string; file: File } | null>(
    null,
  );
  const {
    displayImage,
    setImage,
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
    onPick: (src, file) => setPicked({ src, file }),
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
      <Typography
        className="absolute left-40 right-0 top-full mt-2 text-right"
        type={TypographyType.Footnote}
        color={TypographyColor.Tertiary}
      >
        Recommended: {COVER_WIDTH} x {COVER_HEIGHT} px
      </Typography>
      {picked && (
        <CoverCropModal
          isOpen
          src={picked.src}
          file={picked.file}
          onRequestClose={() => setPicked(null)}
          onApply={(preview, file) => {
            setImage(preview, file);
            setPicked(null);
          }}
        />
      )}
    </div>
  );
};

export default ControlledCoverUpload;
