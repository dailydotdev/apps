import type { Frame } from './engine';

export interface QuietSpot {
  /** From the corner of the picture, not of the window. */
  rect: DOMRect;
  /** 0 to 1, how much the picture gives way here. */
  strength: number;
  /** How far the calm reaches around it, in pixels. */
  reach: number;
}

/** What is under the words goes dark, wide and without an outline. */
export interface QuietCorner {
  /** How far up and how far right the words go. */
  top: number;
  right: number;
  strength: number;
  /** From here down it's dark all the way across. */
  low: number;
}

const cell = 10;
/** Where the dark ends, if the words end at 1. */
const cornerEnds = 1.56;
/** How long it takes to get dark on the way down, at most, in pixels. */
const longestDusk = 280;

/** Where the picture steps back so the words can be read. */
export const createQuiet = () => {
  let width = 0;
  let height = 0;
  let target = new Float32Array(0);
  let current = new Float32Array(0);
  let bytes = new Uint8Array(0);

  return {
    resize: (frame: Frame) => {
      width = Math.ceil(frame.width / cell);
      height = Math.ceil(frame.height / cell);
      target = new Float32Array(width * height);
      current = new Float32Array(width * height);
      bytes = new Uint8Array(width * height);
    },
    /** `pace` is how much of the way to go now, 1 is at once. */
    update: (
      spots: QuietSpot[],
      corner: QuietCorner | undefined,
      pace: number,
    ) => {
      target.fill(0);
      spots.forEach(({ rect, strength, reach }) => {
        if (strength <= 0 || !rect.width) {
          return;
        }

        const far = reach / cell;
        const left = rect.left / cell;
        const right = rect.right / cell;
        const top = rect.top / cell;
        const bottom = rect.bottom / cell;
        const lastRow = Math.min(height - 1, Math.ceil(bottom + far));
        const lastColumn = Math.min(width - 1, Math.ceil(right + far));

        for (let y = Math.max(0, Math.floor(top - far)); y <= lastRow; y += 1) {
          for (
            let x = Math.max(0, Math.floor(left - far));
            x <= lastColumn;
            x += 1
          ) {
            const dx = Math.max(left - x - 0.5, 0, x + 0.5 - right);
            const dy = Math.max(top - y - 0.5, 0, y + 0.5 - bottom);
            const near = Math.max(0, 1 - Math.hypot(dx, dy) / far);
            const value = strength * near * near * (3 - 2 * near);
            const index = y * width + x;
            target[index] = Math.max(target[index], value);
          }
        }
      });

      if (corner) {
        const { top, right, strength, low } = corner;
        // An ellipse around the corner of the page, through the last word.
        const wide = (right / cell) * Math.SQRT2;
        const tall = (height - top / cell) * Math.SQRT2;
        const dusk = Math.min(longestDusk, height * cell * 0.3);

        for (let index = 0; index < target.length; index += 1) {
          const x = (index % width) + 0.5;
          const y = height - Math.floor(index / width) - 0.5;
          const out = Math.hypot(x / wide, y / tall);
          const near = Math.min(
            1,
            Math.max(0, (cornerEnds - out) / (cornerEnds - 0.92)),
          );
          const down = Math.min(
            1,
            Math.max(0, 1 + ((height - y) * cell - low) / dusk),
          );
          target[index] = Math.max(
            target[index],
            strength *
              Math.max(
                near * near * (3 - 2 * near),
                down * down * (3 - 2 * down),
              ),
          );
        }
      }

      for (let index = 0; index < current.length; index += 1) {
        // Slow to come back, because words that move away still need it.
        const change = target[index] - current[index];
        current[index] += change * (change < 0 && pace < 1 ? pace * 0.3 : pace);
        bytes[index] = Math.min(255, current[index] * 255);
      }

      return { bytes, width, height };
    },
  };
};
