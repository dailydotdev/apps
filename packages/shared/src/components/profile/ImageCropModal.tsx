import type {
  KeyboardEvent,
  PointerEvent,
  ReactElement,
  ReactNode,
} from 'react';
import React, { useCallback, useId, useRef, useState } from 'react';
import classNames from 'classnames';
import { Button, ButtonVariant } from '../buttons/Button';
import { Slider } from '../fields/Slider';
import type { LazyModalCommonProps } from '../modals/common/Modal';
import { Modal } from '../modals/common/Modal';
import type { ModalSize } from '../modals/common/types';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '../typography/Typography';
import { useCloseOnBack } from '../../hooks/useCloseOnBack';
import { useToastNotification } from '../../hooks/useToastNotification';
import { useIsPhone } from '../../hooks/useViewSize';
import { blobToBase64 } from '../../lib/blob';
import type { CropPosition, ImageSize } from '../../lib/imageCrop';
import {
  clampCropPosition,
  getCropRect,
  initialCropPosition,
  MAX_CROP_ZOOM,
} from '../../lib/imageCrop';
import { cropImageFile } from '../../lib/screenshot';
import { imageCropShade } from '../../styles/custom';

const KEY_STEP = 0.02;
const KEY_ZOOM = 1.1;
const WHEEL_ZOOM_SPEED = 0.002;
const TRACKPAD_PINCH_ZOOM_SPEED = 0.01;
const keyToDirection: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const keyToZoom: Record<string, number> = {
  '+': KEY_ZOOM,
  '=': KEY_ZOOM,
  '-': 1 / KEY_ZOOM,
};

interface Point {
  x: number;
  y: number;
}

const getGesture = (points: Point[]): Point & { distance: number } => {
  const [first, second = first] = points;

  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    distance: Math.hypot(first.x - second.x, first.y - second.y),
  };
};

const percent = (value: number): string => `${value * 100}%`;

interface ImageCropModalProps extends LazyModalCommonProps {
  src: string;
  file: File;
  name: string;
  title: string;
  description: string;
  target: ImageSize;
  size: ModalSize;
  guides?: ReactNode;
  className: { stage: string; frame: string };
  onApply: (preview: string, file: File) => void;
}

const ImageCropModal = ({
  src,
  file,
  name,
  title,
  description,
  target,
  guides,
  className,
  onApply,
  onRequestClose,
  ...props
}: ImageCropModalProps): ReactElement => {
  const { displayToast } = useToastNotification();
  const isPhone = useIsPhone();
  const frameRef = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const pointers = useRef(new Map<number, Point>());
  const [image, setImage] = useState<ImageSize>();
  const [position, setPosition] = useState(initialCropPosition);
  const [isApplying, setIsApplying] = useState(false);
  const rect = image && getCropRect(image, target, position);

  const move = (getNext: (current: CropPosition) => CropPosition) => {
    if (image) {
      setPosition((current) =>
        clampCropPosition(image, target, getNext(current)),
      );
    }
  };

  const zoomBy = (ratio: number) =>
    move((current) => ({ ...current, zoom: current.zoom * ratio }));

  const onClose = () => {
    if (!isApplying) {
      onRequestClose();
    }
  };

  const { restore } = useCloseOnBack({
    enabled: isPhone,
    onBack: () => {
      if (isApplying) {
        restore();
        return;
      }

      onRequestClose();
    },
  });

  const stageRef = useCallback(
    (stage: HTMLDivElement | null) => {
      if (!stage || !image) {
        return undefined;
      }

      const onWheel = (event: WheelEvent) => {
        event.preventDefault();
        const speed = event.ctrlKey
          ? TRACKPAD_PINCH_ZOOM_SPEED
          : WHEEL_ZOOM_SPEED;
        const ratio = Math.exp(-event.deltaY * speed);
        setPosition((current) =>
          clampCropPosition(image, target, {
            ...current,
            zoom: current.zoom * ratio,
          }),
        );
      };

      stage.addEventListener('wheel', onWheel, { passive: false });
      return () => stage.removeEventListener('wheel', onWheel);
    },
    [image, target],
  );

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const frameWidth = frameRef.current?.getBoundingClientRect().width;

    if (!pointers.current.has(event.pointerId) || !frameWidth || !image) {
      return;
    }

    const before = getGesture([...pointers.current.values()]);
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const after = getGesture([...pointers.current.values()]);
    const ratio =
      before.distance && after.distance ? after.distance / before.distance : 1;

    move((current) => {
      const scale = getCropRect(image, target, current).width / frameWidth;

      return {
        zoom: current.zoom * ratio,
        x: current.x - ((after.x - before.x) * scale) / image.width,
        y: current.y - ((after.y - before.y) * scale) / image.height,
      };
    });
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const direction = keyToDirection[event.key];
    const ratio = keyToZoom[event.key];

    if (!direction && !ratio) {
      return;
    }

    event.preventDefault();

    if (ratio) {
      zoomBy(ratio);
      return;
    }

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
        maxWidth: target.width,
        name,
      });

      if (!cropped) {
        throw new Error('Image crop failed');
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
      onRequestClose={onClose}
      shouldCloseOnOverlayClick={false}
    >
      <Modal.Header title={title} />
      <Modal.Body className="gap-4">
        <Typography
          type={TypographyType.Callout}
          color={TypographyColor.Secondary}
        >
          {description}
        </Typography>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
        <div
          ref={stageRef}
          role="group"
          aria-label="Image position"
          aria-describedby={hintId}
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className={classNames(
            'focus-outline relative flex w-full shrink-0 cursor-move touch-none select-none items-center justify-center overflow-hidden rounded-16 bg-surface-float px-4',
            className.stage,
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onLostPointerCapture={onPointerEnd}
          onKeyDown={onKeyDown}
        >
          <div
            ref={frameRef}
            className={classNames('relative', className.frame)}
            style={{ aspectRatio: `${target.width} / ${target.height}` }}
          >
            <img
              src={src}
              alt="Selected"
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
              onLoad={({ currentTarget }) => {
                setImage({
                  width: currentTarget.naturalWidth,
                  height: currentTarget.naturalHeight,
                });
                setPosition(initialCropPosition);
              }}
              onError={onImageError}
            />
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-8 border-2 border-white"
              style={{ boxShadow: imageCropShade }}
            >
              {guides}
            </div>
          </div>
        </div>
        <p id={hintId} className="sr-only">
          Use the arrow keys to move the image, and plus or minus to zoom.
        </p>
        <div className="flex items-center gap-4">
          <Typography type={TypographyType.Callout} bold>
            Zoom
          </Typography>
          <Slider
            className="flex-1"
            thumbLabel="Zoom"
            min={1}
            max={MAX_CROP_ZOOM}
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
          {rect && rect.width < target.width / 2
            ? `This area is small and may look blurry. For a sharp result, use an image of at least ${target.width} x ${target.height} px.`
            : `Recommended size: ${target.width} x ${target.height} px`}
        </Typography>
      </Modal.Body>
      <Modal.Footer>
        <Button
          type="button"
          variant={ButtonVariant.Float}
          disabled={isApplying}
          onClick={onClose}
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

export default ImageCropModal;
