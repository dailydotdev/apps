import { MARK_WIDTH, markPaths } from '../../../svg/logoGeometry';
import type { Frame } from './engine';
import { getRoom } from './shapes';
import { createCanvas, createSlots, random, sample } from './slots';
import type { Slots } from './slots';

/**
 * A few letters or numbers as one solid block, whatever the story is about.
 * Without any it's our own logo.
 */
export const buildFigure = (
  frame: Frame,
  { text, font, hasCopy }: { text: string; font: string; hasCopy?: boolean },
): Slots => {
  const { width, height, columns, rows, pitch, count } = frame;
  const room = getRoom(frame);
  const { canvas, context } = createCanvas(width * 2, height * 2);
  context.scale(2, 2);
  const setSize = (size: number) => {
    context.font = `800 ${size}px ${font}`;
    context.letterSpacing = `${-0.045 * size}px`;
  };
  setSize(100);
  const isLogo = !text;
  const long = isLogo ? 126 : context.measureText(text).width;
  const size =
    Math.min((room.width * 0.86) / long, (room.height * 0.84) / 72) *
    (isLogo ? 74 : 100);
  setSize(size);
  const wide = (long / 100) * size;
  const left = room.middle - wide / 2;
  const base = room.center + size * 0.36;

  if (isLogo) {
    context.save();
    context.translate(left, room.center - size * 0.36);
    context.scale(wide / MARK_WIDTH, wide / MARK_WIDTH);
    markPaths.forEach((path) => context.fill(new Path2D(path)));
    context.restore();
  } else {
    context.fillText(text, left, base);
  }

  const deep = size * 0.2;
  const share = /^(\d+)%$/.exec(text)?.[1];
  const { add, finish } = createSlots(
    frame,
    'figure',
    [share ? Number(share) / 100 : 1, deep, room.middle, room.center],
    [room.middle, room.center, Math.max(wide * 1.16, size * 1.3)],
  );
  const pixels = sample(frame, canvas);
  const getInk = (column: number, row: number) =>
    pixels[
      (Math.min(rows - 1, Math.max(0, row)) * columns +
        Math.min(columns - 1, Math.max(0, column))) *
        4 +
        3
    ] / 255;
  const edges: [x: number, y: number, along: number, faces: number][] = [];
  let used = 0;

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const alpha = getInk(column, row);

      if (alpha > 0.1) {
        const x = (column + 0.5) * pitch;
        const y = (row + 0.5) * pitch;
        const along = (x - left) / wide;
        used += 1;
        add(
          [x, y, 0, 0.99 * Math.sqrt(alpha)],
          [230, 230, 235],
          [along, (base - y) / (size * 0.72), 0],
        );

        // The copy lies exactly on it, until somebody takes it.
        if (hasCopy) {
          used += 1;
          add(
            [x, y, 3, 0.99 * Math.sqrt(alpha)],
            [230, 230, 235],
            [along, (base - y) / (size * 0.72), 0],
          );
        }

        const isEdge = [-1, 1].some(
          (step) =>
            getInk(column + step, row) < 0.6 ||
            getInk(column, row + step) < 0.6,
        );
        if (isEdge) {
          const slope = [0, 0];
          [-2, -1, 1, 2].forEach((step) =>
            [-1, 0, 1].forEach((aside) => {
              slope[0] -= getInk(column + step, row + aside) * step;
              slope[1] -= getInk(column + aside, row + step) * step;
            }),
          );
          edges.push([x, y, along, Math.atan2(slope[1], slope[0])]);
        }
      }
    }
  }

  // Its sides are the outline again and again, further and further back.
  const dust = Math.round(room.width * 0.9);
  const layers = Math.max(
    1,
    Math.min(
      Math.ceil(deep / pitch),
      Math.floor((count - used - dust) / edges.length),
    ),
  );
  const thick = Math.max(1.1, (deep / layers / pitch) * 1.1);
  for (let layer = 1; layer <= layers; layer += 1) {
    edges.forEach(([x, y, along, faces]) =>
      add([x, y, 1, thick], [70, 74, 84], [along, layer / layers, faces]),
    );
  }

  const next = random(text.length * 7 + (text.charCodeAt(0) || 1));
  for (let index = 0; index < dust; index += 1) {
    const away = (next() + next() + next()) / 1.5 - 1;
    add(
      [
        room.left + next() * room.width,
        room.center + away * room.height * 0.62,
        2,
        0.25 + next() * 0.5,
      ],
      [120, 124, 134],
      [0, 0, next()],
    );
  }

  return finish(false);
};
