import { dataWidth } from './engine';
import type { Box, Frame } from './engine';
import type { SceneKind } from './material.glsl';

export type Rgb = [number, number, number];

/** One scene before the grains are told apart: a place and what's in it. */
export interface Slots {
  kind: SceneKind;
  box: Box;
  place: Float32Array;
  traits: Float32Array;
  /** Where each slot is on screen and how bright, to match it with a grain. */
  x: Float32Array;
  y: Float32Array;
  light: Float32Array;
  plate?: HTMLCanvasElement;
  /** The part to recognize it by: center x, center y and width. */
  look: Look;
}

export type Look = [x: number, y: number, width: number];

export const pack = (r: number, g: number, b: number): number =>
  Math.round(r) * 65536 + Math.round(g) * 256 + Math.round(b);

export const getLight = (r: number, g: number, b: number): number =>
  (r * 0.299 + g * 0.587 + b * 0.114) / 255;

/** The same numbers every time, so a scene looks the same on every visit. */
export const random = (seed: number): (() => number) => {
  let state = seed * 7919 + 13;

  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;

    return state / 4294967296;
  };
};

export const getCount = (columns: number, rows: number): number =>
  Math.ceil((columns * rows) / dataWidth) * dataWidth;

/**
 * Collects the slots a scene needs. Grains that are left over hide behind the
 * ones in use, so every grain is somewhere in every picture.
 */
export const createSlots = (
  frame: Frame,
  kind: SceneKind,
  box: Box,
  look: Look = [frame.width * 0.68, frame.height * 0.32, frame.width * 0.6],
) => {
  const { count } = frame;
  const slots: Slots = {
    kind,
    box,
    look,
    place: new Float32Array(count * 4),
    traits: new Float32Array(count * 4),
    x: new Float32Array(count),
    y: new Float32Array(count),
    light: new Float32Array(count),
  };
  let used = 0;

  const add = (
    [x, y, z, size]: [number, number, number, number],
    [r, g, b]: Rgb,
    [first, second, third]: [number, number, number],
    onScreen: [number, number] = [x, y],
  ) => {
    if (used >= count) {
      return;
    }

    slots.place.set([x, y, z, size], used * 4);
    slots.traits.set([pack(r, g, b), first, second, third], used * 4);
    [slots.x[used], slots.y[used]] = onScreen;
    slots.light[used] = getLight(r, g, b);
    used += 1;
  };

  /** Without twins the spare grains are out of sight until the next scene. */
  const finish = (hasTwins = true): Slots => {
    const next = random(used + 1);
    const inUse = used;

    for (let slot = used; slot < count && inUse; slot += 1) {
      const twin = Math.floor(next() * inUse);
      slots.place.copyWithin(slot * 4, twin * 4, twin * 4 + 4);
      if (hasTwins) {
        slots.place[slot * 4 + 3] *= 0.3;
      } else {
        slots.place[slot * 4 + 2] = 99;
      }
      slots.traits.copyWithin(slot * 4, twin * 4, twin * 4 + 4);
      slots.x[slot] = slots.x[twin];
      slots.y[slot] = slots.y[twin];
      slots.light[slot] = slots.light[twin];
    }

    return slots;
  };

  return { slots, add, finish };
};

export const createCanvas = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d', {
    willReadFrequently: true,
  }) as CanvasRenderingContext2D;

  return { canvas, context };
};

/** One pixel for every grain. */
export const sample = (
  { columns, rows }: Pick<Frame, 'columns' | 'rows'>,
  source: CanvasImageSource,
  isSmooth = true,
): Uint8ClampedArray => {
  const { context } = createCanvas(columns, rows);
  context.imageSmoothingEnabled = isSmooth;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, columns, rows);

  return context.getImageData(0, 0, columns, rows).data;
};
