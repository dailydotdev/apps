import {
  AVATAR_SIZE,
  COVER_SIZE,
  getCropRect,
  initialCropPosition,
} from './imageCrop';

const portrait = { width: 1600, height: 2000 };
const panorama = { width: 6000, height: 600 };

describe('getCropRect', () => {
  it('starts centered on the largest crop that fits', () => {
    expect(getCropRect(portrait, COVER_SIZE, initialCropPosition)).toEqual({
      x: 0,
      y: 850,
      width: 1600,
      height: 300,
    });
    expect(getCropRect(panorama, COVER_SIZE, initialCropPosition)).toEqual({
      x: 1400,
      y: 0,
      width: 3200,
      height: 600,
    });
    expect(getCropRect(portrait, AVATAR_SIZE, initialCropPosition)).toEqual({
      x: 0,
      y: 200,
      width: 1600,
      height: 1600,
    });
  });

  it('never leaves the image, however far it is dragged or zoomed', () => {
    [COVER_SIZE, AVATAR_SIZE].forEach((target) => {
      [portrait, panorama].forEach((image) => {
        [-5, 0, 1, 5].forEach((edge) => {
          [0.1, 1, 2.5, 50].forEach((zoom) => {
            const position = { zoom, x: edge, y: edge };
            const rect = getCropRect(image, target, position);
            expect(rect.x).toBeGreaterThanOrEqual(-0.001);
            expect(rect.y).toBeGreaterThanOrEqual(-0.001);
            expect(rect.x + rect.width).toBeLessThanOrEqual(
              image.width + 0.001,
            );
            expect(rect.y + rect.height).toBeLessThanOrEqual(
              image.height + 0.001,
            );
            expect(rect.width / rect.height).toBeCloseTo(
              target.width / target.height,
            );
          });
        });
      });
    });
  });
});
