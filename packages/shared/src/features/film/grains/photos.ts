import type { Box, Frame } from './engine';
import { createCanvas, createSlots, getLight, sample } from './slots';
import type { Look, Rgb, Slots } from './slots';
import { getAdBox, getIsTall } from './shapes';

interface Placement {
  /** The part of the picture to use, 0 to 1. */
  crop?: [x: number, y: number, width: number, height: number];
  /** This point of the crop... */
  focus: [number, number];
  /** ...lands on this point of the frame. */
  at: [number, number];
  /** How wide the crop is drawn, against the width of the frame. */
  width: number;
}

interface Placed {
  plate: HTMLCanvasElement;
  /** Where the crop is in the frame. */
  box: Box;
}

const plateScale = 1;

/**
 * Lays a picture out over the frame. Where the picture ends before the frame
 * does, it goes on as its own mirror image, to the sides and in the darkness
 * below.
 */
const placePhoto = (
  frame: Frame,
  photo: HTMLImageElement | HTMLCanvasElement,
  { crop = [0, 0, 1, 1], focus, at, width }: Placement,
): Placed => {
  const { canvas, context } = createCanvas(
    frame.width * plateScale,
    frame.height * plateScale,
  );
  const sourceWidth =
    'naturalWidth' in photo ? photo.naturalWidth : photo.width;
  const sourceHeight =
    'naturalHeight' in photo ? photo.naturalHeight : photo.height;
  const w = width * frame.width;
  const h = (w * crop[3] * sourceHeight) / (crop[2] * sourceWidth);
  const x = at[0] * frame.width - focus[0] * w;
  const y = Math.min(0, at[1] * frame.height - focus[1] * h);

  context.imageSmoothingQuality = 'high';
  context.scale(plateScale, plateScale);

  // The mirror image is stretched, so nobody in the picture is there twice.
  const stretch = 2.2;

  [-1, 1, 0].forEach((side) => {
    const across = side ? w * stretch : w;
    context.save();
    context.translate(x + w / 2 + (side * (w + across)) / 2, y);
    context.scale(side ? -stretch : 1, 1);
    context.drawImage(
      photo,
      crop[0] * sourceWidth,
      crop[1] * sourceHeight,
      crop[2] * sourceWidth,
      crop[3] * sourceHeight,
      -w / 2,
      0,
      w + 0.5,
      h,
    );
    context.restore();
  });
  const last = Math.floor((y + h) * plateScale) - 1;

  if (last < canvas.height) {
    context.setTransform(1, 0, 0, -1, 0, last * 2);
    context.drawImage(
      canvas,
      0,
      last * 2 - canvas.height,
      canvas.width,
      canvas.height - last,
      0,
      last * 2 - canvas.height,
      canvas.width,
      canvas.height - last,
    );
  }

  return { plate: canvas, box: [x, y, w, h] };
};

/** Dark parts get smaller grains, the way ink gets thinner in print. */
const getSize = (light: number): number => 0.58 + 0.36 * Math.sqrt(light);

type Traits = (
  column: number,
  row: number,
  color: Rgb,
) => [number, number, number];

const fromPlate = (
  frame: Frame,
  kind: Slots['kind'],
  box: Box,
  plate: HTMLCanvasElement,
  look: Look,
  getTraits: Traits,
  pixels = sample(frame, plate),
): Slots => {
  const { add, finish } = createSlots(frame, kind, box, look);

  for (let row = 0; row < frame.rows; row += 1) {
    for (let column = 0; column < frame.columns; column += 1) {
      const pixel = (row * frame.columns + column) * 4;
      const color: Rgb = [pixels[pixel], pixels[pixel + 1], pixels[pixel + 2]];
      add(
        [
          (column + 0.5) * frame.pitch,
          (row + 0.5) * frame.pitch,
          0,
          getSize(getLight(...color)),
        ],
        color,
        getTraits(column, row, color),
      );
    }
  }

  return { ...finish(), plate };
};

interface Cover {
  /** The point that matters, 0 to 1. */
  focus: number[];
  hasBand?: boolean;
  isLight?: boolean;
}

/** A publisher's strip takes about this much of the height. */
const band = 0.13;

/** Any photo from the web, over the whole stage, with its point in sight. */
export const buildPhoto = (
  frame: Frame,
  photo: HTMLImageElement,
  { focus, hasBand, isLight }: Cover,
  ground: Rgb,
): Slots => {
  const isTall = getIsTall(frame);
  const share = hasBand ? 1 - band : 1;
  const shape = photo.naturalWidth / (photo.naturalHeight * share);
  // Under the words of a phone it's dark, so there the last bit may be missing.
  const tall = frame.height * (isTall ? 0.76 : 1);
  const wide = Math.max(frame.width * 1.06, tall * shape);
  const high = wide / shape / frame.height;
  const spot: [number, number] = [focus[0], Math.min(1, focus[1] / share)];
  // Toward the list it fades out anyway, so there it may end a little early.
  const [least, most] = [1 - wide / frame.width, isTall ? 0 : 0.03];
  const goal =
    (isTall ? 0.5 : Math.min(0.64, 0.4 * (frame.width / frame.height))) -
    (spot[0] * wide) / frame.width;
  const left = Math.min(most, Math.max(least, goal));
  const at: [number, number] = [
    left + (spot[0] * wide) / frame.width,
    isTall
      ? 0.29
      : // Under the words, as far as the picture goes.
        Math.min(0, Math.max(1 - high, 0.62 - spot[1] * high)) + spot[1] * high,
  ];
  const { plate, box } = placePhoto(frame, photo, {
    crop: [0, 0, 1, share],
    focus: spot,
    at,
    width: wide / frame.width,
  });

  if (isLight) {
    // White paper glares on a dark page, so it becomes a dim wall.
    const context = plate.getContext('2d') as CanvasRenderingContext2D;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = 'rgb(136 144 156)';
    context.fillRect(0, 0, plate.width, plate.height);
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = `rgb(${ground.join(' ')} / 0.14)`;
    context.fillRect(0, 0, plate.width, plate.height);
  }

  const seen: [number, number] = [
    box[0] + spot[0] * box[2],
    box[1] + spot[1] * box[3],
  ];

  return fromPlate(
    frame,
    'photo',
    [seen[0] / frame.width, seen[1] / frame.height, 0, 0],
    plate,
    [
      seen[0],
      seen[1],
      Math.min(box[2] * 0.72, seen[0] * 1.96, (frame.width - seen[0]) * 1.96),
    ],
    () => [0, 0, 0],
  );
};

/** The light of a picture on the walls of a dark room. */
const lightRoom = (
  { canvas, context }: ReturnType<typeof createCanvas>,
  photo: HTMLImageElement,
  [x, y, w, h]: Box,
  ground: Rgb,
) => {
  // Drawn tiny and then large again, it's only soft light, in every browser.
  const steps = [
    [12, 6],
    [48, 24],
    [240, 120],
  ].map(([wide, high]) => createCanvas(wide, high));
  steps.reduce<CanvasImageSource>((from, { canvas: to, context: tiny }) => {
    Object.assign(tiny, { imageSmoothingQuality: 'high' });
    tiny.drawImage(from, 0, 0, to.width, to.height);

    return to;
  }, photo);

  const { width, height } = canvas;
  const isTall = width < height * 0.85;
  const [spreadX, spreadY] = [w * 0.3, h * (isTall ? 1.3 : 0.42)];
  const paint = (alpha: number) => `rgb(${ground.join(' ')} / ${alpha})`;
  // A white picture and a black one light up the room about the same.
  const { data } = steps[0].context.getImageData(0, 0, 12, 6);
  const lights = Array.from({ length: data.length / 4 }, (_, pixel) =>
    getLight(data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]),
  );
  const mean = lights.reduce((sum, light) => sum + light, 0) / lights.length;
  context.fillStyle = paint(1);
  context.fillRect(0, 0, width, height);
  context.globalAlpha = Math.min(0.85, 0.17 / Math.max(mean, 0.01));
  context.drawImage(
    steps[2].canvas,
    x - spreadX,
    y - spreadY,
    w + spreadX * 2,
    h + spreadY * 2,
  );
  context.globalAlpha = 1;

  // It fades out in a circle, before it gets to the words or to the list.
  const [middle, center, reach] = [x + w / 2, y + h / 2, w * 0.74];
  const fade = context.createRadialGradient(0, 0, w * 0.3, 0, 0, reach);
  [0, 0.25, 0.5, 0.75, 1].forEach((at) =>
    fade.addColorStop(at, paint(at * at * (3 - 2 * at))),
  );
  const flat = isTall ? 1.3 : (h * 1.5) / w;
  context.save();
  context.translate(middle, center);
  context.scale(1, flat);
  context.fillStyle = fade;
  context.fillRect(
    -width * 2,
    (-height * 2) / flat,
    width * 4,
    (height * 4) / flat,
  );
  context.restore();
};

/**
 * An ad keeps its whole picture: nothing is cut off, mirrored or covered by
 * words. It stands in its own light, so any picture belongs on a dark stage.
 */
export const buildAd = (
  frame: Frame,
  photo: HTMLImageElement,
  sentence: string,
  ground: Rgb,
): Slots => {
  const plate = createCanvas(
    frame.width * plateScale,
    frame.height * plateScale,
  );
  const box = getAdBox(
    frame,
    photo.naturalWidth / photo.naturalHeight,
    sentence,
  );
  const [x, y, w, h] = box;
  const { canvas, context } = plate;

  lightRoom(plate, photo, box, ground);
  context.imageSmoothingQuality = 'high';
  context.beginPath();
  context.roundRect(x, y, w, h, getIsTall(frame) ? 0 : 16);
  context.save();
  context.clip();
  context.drawImage(photo, x, y, w, h);
  context.restore();

  const [middle, center] = [x + w / 2, y + h / 2];

  return fromPlate(
    frame,
    'photo',
    [middle / frame.width, center / frame.height, 0, 0],
    canvas,
    [middle, center, w * 0.8],
    () => [0, 0, 0],
  );
};
