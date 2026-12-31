import type { Reel } from '../reel';
import type { SceneId } from '../types';
import type { Frame } from './engine';
import { build, createPainter, createPaint, getFrame } from './scenes';

export interface Pictures {
  want: (scenes: SceneId[]) => void;
  /** Does a little of the work that is left. */
  prepare: (milliseconds: number) => void;
  destroy: () => void;
}

/** Grains this large are quick to work out, and in the list nobody sees it. */
const cell = 5;
const small = { width: 224, height: 141 };
/** Always from the wide version, on a phone too. */
const wide = { width: 1250, height: 800 };

/** The small pictures of the list: a moment of every scene, in the same grains. */
export const createPictures = (
  page: HTMLElement,
  reel: Reel,
  onPicture: (scene: SceneId, picture: string) => void,
): Pictures => {
  const canvas = document.createElement('canvas');
  const paint = createPaint(page);
  const engine = createPainter(canvas, paint);
  const made = new Set<SceneId>();
  let frame: Frame | undefined;
  let wanted: SceneId[] = [];
  let work: { id: SceneId; steps: ReturnType<typeof build> } | undefined;

  const take = (id: SceneId, [x, y, width]: [number, number, number]) => {
    const beat = reel.getBeat(id);

    engine?.draw({
      to: { scene: id, time: beat.look, cues: beat.cues },
      mix: 99,
      sweep: [1, 0],
      life: 0,
      // All of it sharp, because a photo has to be recognized at this size.
      focus: [x, y, 1e5, 1],
      lens: [0, 0, 0],
      quietness: 0,
    });
    const picture = document.createElement('canvas');
    Object.assign(picture, small);
    const context = picture.getContext('2d') as CanvasRenderingContext2D;
    const height = (width * small.height) / small.width;
    context.fillStyle = `rgb(${paint.ground.join(' ')})`;
    context.fillRect(0, 0, small.width, small.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      canvas,
      x - width / 2,
      y - height / 2,
      width,
      height,
      0,
      0,
      small.width,
      small.height,
    );
    onPicture(id, picture.toDataURL('image/jpeg', 0.88));
  };

  const step = (): 'done' | void => {
    const missing = wanted.filter((id) => !made.has(id));

    if (!missing.length || !engine) {
      return 'done';
    }
    if (!frame) {
      frame = getFrame(wide.width, wide.height, cell, 1);
      engine.resize(frame);
    }
    if (!work || !missing.includes(work.id)) {
      work = {
        id: missing[0],
        steps: build(
          missing[0],
          reel.getPicture(missing[0]),
          frame,
          paint,
          engine,
        ),
      };
    }

    const { done, value } = work.steps.next();
    const { id } = work;

    if (done) {
      take(id, value);
      made.add(id);
      engine.keepOnly([]);
      work = undefined;
    } else if (value === 'waiting') {
      // Its photo is on its way, so another one goes first.
      wanted = [...wanted.filter((scene) => scene !== id), id];
      work = undefined;

      return 'done';
    }

    return undefined;
  };

  return {
    want: (scenes) => {
      if (scenes.some((id) => !wanted.includes(id))) {
        wanted = scenes;
      }
    },
    prepare: (milliseconds) => {
      const started = performance.now();
      let state = step();

      while (!state && performance.now() - started < milliseconds) {
        state = step();
      }
    },
    destroy: () => engine?.destroy(),
  };
};
