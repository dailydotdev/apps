import type { CropRect } from './screenshot';

/** The cover's box on a desktop profile (768x144), at 2x. */
export const COVER_WIDTH = 1536;
export const COVER_HEIGHT = 288;
export const COVER_RATIO = COVER_WIDTH / COVER_HEIGHT;
export const COVER_MAX_ZOOM = 4;
/** Phones fill a taller box, so they show only the middle of the cover. */
export const COVER_PHONE_SHARE = 1 / 3;

interface Size {
  width: number;
  height: number;
}

export interface CoverPosition {
  zoom: number;
  /** Center of the crop, as a share of the image's width and height. */
  x: number;
  y: number;
}

export const initialCoverPosition: CoverPosition = { zoom: 1, x: 0.5, y: 0.5 };

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

const getCropSize = (image: Size, zoom: number): Size => {
  const width = Math.min(image.width, image.height * COVER_RATIO) / zoom;
  return { width, height: width / COVER_RATIO };
};

/** Keep the crop inside the image, so the cover never has empty edges. */
export const clampCoverPosition = (
  image: Size,
  position: CoverPosition,
): CoverPosition => {
  const zoom = clamp(position.zoom, 1, COVER_MAX_ZOOM);
  const crop = getCropSize(image, zoom);
  const marginX = crop.width / image.width / 2;
  const marginY = crop.height / image.height / 2;

  return {
    zoom,
    x: clamp(position.x, marginX, 1 - marginX),
    y: clamp(position.y, marginY, 1 - marginY),
  };
};

/** The crop in the image's natural pixels. */
export const getCoverCropRect = (
  image: Size,
  position: CoverPosition,
): CropRect => {
  const { zoom, x, y } = clampCoverPosition(image, position);
  const { width, height } = getCropSize(image, zoom);

  return {
    x: x * image.width - width / 2,
    y: y * image.height - height / 2,
    width,
    height,
  };
};
