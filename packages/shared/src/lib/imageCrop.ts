import type { CropRect } from './screenshot';

export interface ImageSize {
  width: number;
  height: number;
}

/** The cover's box on a desktop profile (768x144), at 2x. */
export const COVER_SIZE: ImageSize = { width: 1536, height: 288 };
/** Phones fill a taller box, so they show only the middle of the cover. */
export const COVER_PHONE_SHARE = 1 / 3;
export const AVATAR_SIZE: ImageSize = { width: 512, height: 512 };

/** Crops are scaled down before upload, so this only bounds what we decode. */
export const CROP_SOURCE_LIMIT_MB = 10;
export const MAX_CROP_ZOOM = 4;

export interface CropPosition {
  zoom: number;
  /** Center of the crop, as a share of the image's width and height. */
  x: number;
  y: number;
}

export const initialCropPosition: CropPosition = { zoom: 1, x: 0.5, y: 0.5 };

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

const getCropSize = (
  image: ImageSize,
  target: ImageSize,
  zoom: number,
): ImageSize => {
  const ratio = target.width / target.height;
  const width = Math.min(image.width, image.height * ratio) / zoom;
  return { width, height: width / ratio };
};

/** Keep the crop inside the image, so the result never has empty edges. */
export const clampCropPosition = (
  image: ImageSize,
  target: ImageSize,
  position: CropPosition,
): CropPosition => {
  const zoom = clamp(position.zoom, 1, MAX_CROP_ZOOM);
  const crop = getCropSize(image, target, zoom);
  const marginX = crop.width / image.width / 2;
  const marginY = crop.height / image.height / 2;

  return {
    zoom,
    x: clamp(position.x, marginX, 1 - marginX),
    y: clamp(position.y, marginY, 1 - marginY),
  };
};

/** The crop in the image's natural pixels. */
export const getCropRect = (
  image: ImageSize,
  target: ImageSize,
  position: CropPosition,
): CropRect => {
  const { zoom, x, y } = clampCropPosition(image, target, position);
  const { width, height } = getCropSize(image, target, zoom);

  return {
    x: x * image.width - width / 2,
    y: y * image.height - height / 2,
    width,
    height,
  };
};
