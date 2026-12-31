import type { Picture } from '../reel';
import type { SceneId } from '../types';
import type { DrawOptions, Frame } from './engine';
import { createQuiet } from './quiet';
import type { QuietCorner, QuietSpot } from './quiet';
import { build, createPainter, createPaint, getFrame } from './scenes';

export interface Stage {
  isReady: (scene: SceneId) => boolean;
  /** What is needed now and soon, the most urgent first. */
  want: (scenes: SceneId[]) => void;
  /** Does a little of the work that is left. False when there is none. */
  prepare: (milliseconds: number) => boolean;
  render: (
    options: DrawOptions,
    spots: QuietSpot[],
    corner: QuietCorner | undefined,
    pace: number,
  ) => void;
  hold: (options: DrawOptions) => void;
  /** Fits the window again, with this scene first. */
  resize: (scene: SceneId) => void;
  getSize: () => { width: number; height: number };
  destroy: () => void;
}

/** Scenes that stay for a while in case somebody goes back. */
const mostScenes = 6;

export const createStage = (
  canvas: HTMLCanvasElement,
  first: SceneId,
  getPicture: (scene: SceneId) => Picture,
): Stage | undefined => {
  const paint = createPaint(canvas.parentElement as Element);
  const engine = createPainter(canvas, paint);

  if (!engine) {
    return undefined;
  }

  const quiet = createQuiet();
  let frame: Frame;
  let recent: SceneId[] = [];
  let wanted: SceneId[] = [first];
  let work: { id: SceneId; steps: ReturnType<typeof build> } | undefined;

  const step = (): 'done' | 'waiting' | void => {
    const id = wanted.find((scene) => !engine.hasScene(scene));

    if (!id) {
      work = undefined;
      return 'done';
    }
    if (work?.id !== id) {
      work = { id, steps: build(id, getPicture(id), frame, paint, engine) };
    }

    const { done, value } = work.steps.next();

    if (done) {
      work = undefined;
      recent = [id, ...recent.filter((scene) => scene !== id)].slice(
        0,
        mostScenes,
      );
      engine.keepOnly([...wanted, ...recent]);
    }

    return value === 'waiting' ? 'waiting' : undefined;
  };

  const resize = (scene: SceneId) => {
    const { clientWidth, clientHeight } = canvas;
    frame = getFrame(clientWidth, clientHeight);
    engine.resize(frame);
    quiet.resize(frame);
    work = undefined;
    recent = [];
    wanted = [scene];

    // The one that is on comes back at once, unless its photo is on its way.
    let state = step();
    while (!state) {
      state = step();
    }
  };
  resize(first);

  return {
    resize,
    getSize: () => ({ width: frame.width, height: frame.height }),
    isReady: engine.hasScene,
    want: (scenes) => {
      wanted = scenes;
    },
    hold: (options) => {
      // The canvas is empty once shown, and holding alone would leave it so.
      engine.draw(options);
      engine.hold(options);
    },
    prepare: (milliseconds) => {
      const started = performance.now();
      let state = step();

      while (!state && performance.now() - started < milliseconds) {
        state = step();
      }

      return state !== 'done';
    },
    render: (options, spots, corner, pace) => {
      const { bytes, width, height } = quiet.update(spots, corner, pace);
      engine.setQuiet(bytes, width, height);
      engine.draw(options);
    },
    destroy: engine.destroy,
  };
};
