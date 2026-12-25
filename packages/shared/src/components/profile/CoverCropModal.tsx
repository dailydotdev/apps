import type { KeyboardEvent, PointerEvent, ReactElement } from 'react';
import React, { useRef, useState } from 'react';
import { Button, ButtonVariant } from '../buttons/Button';
import { Slider } from '../fields/Slider';
import type { LazyModalCommonProps } from '../modals/common/Modal';
import { Modal } from '../modals/common/Modal';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '../typography/Typography';
import { useToastNotification } from '../../hooks/useToastNotification';
import { blobToBase64 } from '../../lib/blob';
import type { CoverPosition } from '../../lib/coverCrop';
import {
  clampCoverPosition,
  COVER_HEIGHT,
  COVER_MAX_ZOOM,
  COVER_PHONE_SHARE,
  COVER_WIDTH,
  getCoverCropRect,
  initialCoverPosition,
} from '../../lib/coverCrop';
import { cropImageFile } from '../../lib/screenshot';
import { coverCropShade } from '../../styles/custom';

const KEY_STEP = 0.02;
const keyToDirection: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const percent = (value: number): string => `${value * 100}%`;

interface CoverCropModalProps extends LazyModalCommonProps {
  src: string;
  file: File;
  onApply: (preview: string, file: File) => void;
}

const CoverCropModal = ({
  src,
  file,
  onApply,
  onRequestClose,
  ...props
}: CoverCropModalProps): ReactElement => {
  const { displayToast } = useToastNotification();
  const frameRef = useRef<HTMLDivElement>(null);
  const dragPoint = useRef<{ x: number; y: number } | null>(null);
  const [image, setImage] = useState<{ width: number; height: number }>();
  const [position, setPosition] = useState(initialCoverPosition);
  const [isApplying, setIsApplying] = useState(false);
  const rect = image && getCoverCropRect(image, position);

  const move = (getNext: (current: CoverPosition) => CoverPosition) => {
    if (image) {
      setPosition((current) => clampCoverPosition(image, getNext(current)));
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragPoint.current = { x: event.clientX, y: event.clientY };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const frameWidth = frameRef.current?.getBoundingClientRect().width;

    if (!dragPoint.current || !frameWidth || !image || !rect) {
      return;
    }

    const scale = rect.width / frameWidth;
    const deltaX = (event.clientX - dragPoint.current.x) * scale;
    const deltaY = (event.clientY - dragPoint.current.y) * scale;
    dragPoint.current = { x: event.clientX, y: event.clientY };
    move((current) => ({
      ...current,
      x: current.x - deltaX / image.width,
      y: current.y - deltaY / image.height,
    }));
  };

  const onPointerEnd = () => {
    dragPoint.current = null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const direction = keyToDirection[event.key];

    if (!direction) {
      return;
    }

    event.preventDefault();
    move((current) => ({
      ...current,
      x: current.x + direction[0] * KEY_STEP,
      y: current.y + direction[1] * KEY_STEP,
    }));
  };

  const onApplyClick = async () => {
    if (!rect) {
      return;
    }

    setIsApplying(true);

    try {
      const cropped = await cropImageFile(file, rect, {
        maxWidth: COVER_WIDTH,
        name: 'cover',
      });

      if (!cropped) {
        throw new Error('Cover crop failed');
      }

      onApply(await blobToBase64(cropped), cropped);
    } catch {
      displayToast('Failed to crop the image. Please try again.');
      setIsApplying(false);
    }
  };

  const onImageError = () => {
    displayToast('This image could not be opened. Please try another one.');
    onRequestClose();
  };

  return (
    <Modal
      {...props}
      kind={Modal.Kind.FlexibleCenter}
      size={Modal.Size.Large}
      onRequestClose={onRequestClose}
      shouldCloseOnOverlayClick={false}
    >
      <Modal.Header title="Position your cover" />
      <Modal.Body className="gap-4">
        <Typography
          type={TypographyType.Callout}
          color={TypographyColor.Secondary}
        >
          Drag to move the image. Phones show only the middle, so keep the
          important part between the dashed lines.
        </Typography>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
        <div
          role="group"
          aria-label="Cover position. Use the arrow keys to move the image."
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          data-testid="cover-crop-stage"
          className="focus-outline relative flex aspect-[5/2] w-full shrink-0 cursor-move touch-none select-none items-center overflow-hidden rounded-16 bg-surface-float px-4"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
        >
          <div
            ref={frameRef}
            className="relative w-full"
            style={{ aspectRatio: `${COVER_WIDTH} / ${COVER_HEIGHT}` }}
          >
            <img
              src={src}
              alt="New cover"
              draggable={false}
              className="absolute max-w-none"
              style={
                image && rect
                  ? {
                      width: percent(image.width / rect.width),
                      height: percent(image.height / rect.height),
                      left: percent(-rect.x / rect.width),
                      top: percent(-rect.y / rect.height),
                    }
                  : { visibility: 'hidden' }
              }
              onLoad={({ currentTarget }) =>
                setImage({
                  width: currentTarget.naturalWidth,
                  height: currentTarget.naturalHeight,
                })
              }
              onError={onImageError}
            />
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-8 border-2 border-white"
              style={{ boxShadow: coverCropShade }}
            >
              <div
                className="absolute inset-y-0 left-1/2 -translate-x-1/2 border-x-2 border-dashed border-white"
                style={{ width: percent(COVER_PHONE_SHARE) }}
              />
              {/* The avatar's box over the cover on a desktop profile. */}
              <div className="absolute left-[3.125%] top-[44.4%] flex aspect-square w-[15.625%] justify-center rounded-16 border-2 border-dashed border-white bg-overlay-primary-pepper pt-1 text-white typo-caption2 tablet:pt-3 tablet:typo-footnote">
                Avatar
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Typography type={TypographyType.Callout} bold>
            Zoom
          </Typography>
          <Slider
            className="flex-1"
            thumbLabel="Zoom"
            min={1}
            max={COVER_MAX_ZOOM}
            step={0.01}
            value={[position.zoom]}
            onValueChange={([zoom]) =>
              move((current) => ({ ...current, zoom }))
            }
          />
        </div>
        <Typography
          type={TypographyType.Footnote}
          color={TypographyColor.Tertiary}
        >
          {rect && rect.width < COVER_WIDTH / 2
            ? `This area is small and may look blurry. For a sharp cover, use an image of at least ${COVER_WIDTH} x ${COVER_HEIGHT} px.`
            : `Recommended size: ${COVER_WIDTH} x ${COVER_HEIGHT} px`}
        </Typography>
      </Modal.Body>
      <Modal.Footer>
        <Button
          type="button"
          variant={ButtonVariant.Float}
          onClick={onRequestClose}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant={ButtonVariant.Primary}
          disabled={!rect}
          loading={isApplying}
          onClick={onApplyClick}
        >
          Apply
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default CoverCropModal;
