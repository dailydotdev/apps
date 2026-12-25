import {
  COVER_RATIO,
  getCoverCropRect,
  initialCoverPosition,
} from './coverCrop';

const portrait = { width: 1600, height: 2000 };
const panorama = { width: 6000, height: 600 };

describe('getCoverCropRect', () => {
  it('fits the full width of a tall image and the full height of a wide one', () => {
    expect(getCoverCropRect(portrait, initialCoverPosition)).toEqual({
      x: 0,
      y: 850,
      width: 1600,
      height: 300,
    });
    expect(getCoverCropRect(panorama, initialCoverPosition)).toEqual({
      x: 1400,
      y: 0,
      width: 3200,
      height: 600,
    });
  });

  it('never leaves the image, however far it is dragged or zoomed', () => {
    [portrait, panorama].forEach((image) => {
      [-5, 0, 1, 5].forEach((edge) => {
        [0.1, 1, 2.5, 50].forEach((zoom) => {
          const rect = getCoverCropRect(image, { zoom, x: edge, y: edge });
          expect(rect.x).toBeGreaterThanOrEqual(-0.001);
          expect(rect.y).toBeGreaterThanOrEqual(-0.001);
          expect(rect.x + rect.width).toBeLessThanOrEqual(image.width + 0.001);
          expect(rect.y + rect.height).toBeLessThanOrEqual(
            image.height + 0.001,
          );
          expect(rect.width / rect.height).toBeCloseTo(COVER_RATIO);
        });
      });
    });
  });
});
