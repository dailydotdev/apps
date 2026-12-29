export interface ImageOriginRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Snapshot an element's viewport bounds for the lightbox FLIP entrance (see
 * `ImageModal`). Shared by every surface that opens `LazyModal.ImageView` so
 * the captured shape stays in one place.
 */
export const getImageOriginRect = (element: Element): ImageOriginRect => {
  const { top, left, width, height } = element.getBoundingClientRect();
  return { top, left, width, height };
};
