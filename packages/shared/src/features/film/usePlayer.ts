import type { RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getNext, goBack, goOn, jumpTo, markSeen, start } from './playlist';
import type { Playlist, Progress } from './playlist';
import type { Beat, Reel } from './reel';
import { getImage } from './images';
import { isAdId, isEndId, isStoryId } from './types';
import type { SceneId } from './types';
import type { DrawOptions, Shot } from './grains/engine';
import { createPictures } from './grains/pictures';
import type { Pictures } from './grains/pictures';
import type { QuietCorner, QuietSpot } from './grains/quiet';
import { getCamera, getIsTall, getRoom } from './grains/shapes';
import { createStage } from './grains/stage';
import type { Stage } from './grains/stage';

type Edge = 'left' | 'right' | 'top' | 'bottom';

interface CalmOptions {
  strength: number;
  reach: number;
  /** Goes on to these edges of the picture. */
  to?: Edge[];
}

export interface Moment {
  beat: Beat;
  isPhoto: boolean;
  /** Seconds into the beat. */
  local: number;
  /** 0 while it plays, 1 once it has stopped. */
  held: number;
  /** Since the grains set off for this picture. They are there at 1.6. */
  mix: number;
  /** 1 until the words have to go. */
  staying: number;
  /** Has the picture step back behind something on the page. */
  calm: (place: DOMRect, options: CalmOptions) => void;
  /** The same for a photo, which goes dark without an edge anywhere. */
  calmPhoto: (place: DOMRect, side: 'left' | 'right', strength: number) => void;
}

type FrameListener = (moment: Moment) => void;

export interface PlayerOptions {
  reel: Reel;
  playlist: Playlist;
  progress: Progress;
  onProgress: (progress: Progress) => void;
  isReduced: boolean;
  /** Something lies over the film, so it waits. */
  getIsCovered: () => boolean;
  /** Makes small pictures of these, for a list. */
  pictured: SceneId[];
  /** There is no film on this device after all. */
  onFail: () => void;
}

export interface Player {
  /** A canvas has one context for life, so a lost one needs a new canvas. */
  canvasKey: number;
  /** Small pictures of the scenes, for the list. */
  pictures: Partial<Record<SceneId, string>>;
  read: (at?: { x: number; y: number }) => void;
  /** Closes what there is to read, and the same story plays on. */
  resume: () => void;
  goOn: () => void;
  goBack: () => void;
  /** To a row of a list, which becomes the one that plays. */
  jumpTo: (id: SceneId, part?: number) => void;
  /** A part from its first story. */
  restart: (part: number) => void;
  onFrame: (listener: FrameListener) => () => void;
}

const approach = (value: number, target: number, step: number): number =>
  value < target
    ? Math.min(target, value + step)
    : Math.max(target, value - step);

const ease = (value: number): number => value * value * (3 - 2 * value);

/** A device that keeps losing them can't play it. */
const mostCanvases = 3;
const mixPace = 1.5;
const fade = 0.16;

/** A stop has said everything, and leaves this much to go on with. */
const getSaid = ({ length }: Beat): number => length - 0.25;

/** Everything is said by now, and there is still a moment to look at it. */
const getReturn = ({ then, length }: Beat, left: number): number =>
  Math.max(then + 1, Math.min(left, length - 2.5));

const getIsReader = ({ id, isReading }: Progress): boolean =>
  isReading && isStoryId(id);

/** A photo that didn't load plays as a figure. */
const isPhoto = (reel: Reel, id: SceneId): boolean => {
  const picture = reel.getPicture(id);

  return picture.kind === 'photo' && getImage(picture.src) !== 'failed';
};

export const usePlayer = (
  canvasRef: RefObject<HTMLCanvasElement | null>,
  {
    reel,
    playlist,
    progress,
    onProgress,
    isReduced,
    getIsCovered,
    pictured,
    onFail,
  }: PlayerOptions,
): Player => {
  const [canvasKey, setCanvasKey] = useState(0);
  const [pictures, setPictures] = useState<Player['pictures']>({});
  const listeners = useRef(new Set<FrameListener>());
  const first = reel.getBeat(progress.id);
  const isLater = progress.isReading || isEndId(progress.id);
  const state = useRef({
    playlist,
    progress,
    onProgress,
    pictured,
    onFail,
    /** Where the words are. */
    local: isLater ? getSaid(first) : 0,
    /** The picture, which can still be the last one while the next is made. */
    picture: {
      id: progress.id,
      time: progress.isReading ? first.rest : Number(isLater) * first.length,
      mix: isLater ? 99 : 0,
      from: undefined as { id: SceneId; time: number } | undefined,
    },
    /** Where the words were when somebody began to read. */
    left: 0,
    held: Number(getIsReader(progress)),
    /** The same for the words, which start over in every story. */
    open: Number(getIsReader(progress)),
    life: 0,
    focus: { x: 0, y: 0, radius: progress.isReading ? 9999 : 0 },
    pointer: { x: -999, y: -999, strength: 0, isOn: false },
    isReduced,
    getIsCovered,
    change: undefined as ((next: Progress) => void) | undefined,
  });
  Object.assign(state.current, {
    playlist,
    onProgress,
    pictured,
    onFail,
    isReduced,
    getIsCovered,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const now = state.current;

    if (!canvas) {
      return undefined;
    }
    if (canvasKey) {
      // Nothing is left of the last picture.
      now.picture = { ...now.picture, id: now.progress.id, mix: 99 };
      now.picture.from = undefined;
    }

    const stage: Stage | undefined = createStage(
      canvas,
      now.progress.id,
      reel.getPicture,
    );

    if (!stage) {
      now.onFail();
      return undefined;
    }

    let small: Pictures | undefined;
    let request = 0;
    let last = performance.now();
    let isFirst = true;

    const getShot = ({ id, time }: { id: SceneId; time: number }): Shot => ({
      scene: id,
      time,
      cues: reel.getBeat(id).cues,
    });

    const getOptions = (): DrawOptions => {
      const { picture, focus, pointer } = now;
      const size = stage.getSize();
      // Every other picture comes from the other side.
      const side = picture.id.charCodeAt(picture.id.length - 1) % 2 ? 1 : -1;

      return {
        to: getShot(picture),
        from: picture.from && getShot(picture.from),
        mix: picture.mix,
        sweep: getIsTall(size)
          ? [side * 0.3, side * -0.8]
          : [side * 0.8, side * -0.35],
        life: now.life,
        focus: [focus.x, focus.y, focus.radius, focus.radius > 1 ? 1 : 0],
        // An advertiser gets the picture back the way it was made.
        bite: isAdId(picture.id)
          ? 1 - 0.85 * ease(Math.min(1, Math.max(0, picture.mix - 1.35) / 0.9))
          : 1,
        camera:
          isPhoto(reel, picture.id) || isAdId(picture.id)
            ? [1, 0, 0]
            : getCamera(size, ease(now.held)),
        lens: [pointer.x, pointer.y, pointer.strength],
      };
    };

    /** The next picture takes over the grains from the last one. */
    const turnTo = (id: SceneId, isJump: boolean) => {
      const { picture } = now;

      if (isJump) {
        stage.hold(getOptions());
      }
      now.picture = {
        id,
        time: 0,
        mix: now.isReduced ? 99 : 0,
        from: isJump ? undefined : { id: picture.id, time: picture.time },
      };
    };

    const change = (next: Progress, isJump = true) => {
      const isSame = next.id === now.progress.id;
      now.progress = next;
      now.onProgress(next);

      if (!isSame) {
        now.local = 0;
        now.left = 0;
        now.open = 0;
        now.focus.radius = 0;

        if (stage.isReady(next.id)) {
          turnTo(next.id, isJump);
        }
      }
    };
    now.change = change;

    const next = (isJump = true) => {
      const step = goOn(now.playlist, now.progress);
      change(
        { ...step, isReading: now.isReduced && isStoryId(step.id) },
        isJump,
      );
    };

    const advance = (seconds: number) => {
      const { id } = now.progress;
      const beat = reel.getBeat(id);
      const { picture } = now;

      if (picture.id !== id) {
        if (!stage.isReady(id)) {
          return;
        }
        turnTo(id, true);
      }

      const shown = now.picture;

      if (getIsReader(now.progress)) {
        // A stop takes the picture to where the rest of the story needs it.
        const step = now.isReduced ? 99 : seconds;
        now.local = Math.max(
          now.local,
          approach(now.local, getSaid(beat), step * 1.7),
        );
        shown.time = approach(
          shown.time,
          beat.rest,
          step * (shown.time > beat.rest ? 2.6 : 1.7),
        );
        return;
      }
      if (now.getIsCovered()) {
        return;
      }

      now.local = Math.min(
        beat.length,
        now.local + (now.isReduced ? 99 : seconds),
      );
      shown.time = Math.min(
        beat.length,
        shown.time + (now.isReduced ? 99 : seconds),
      );

      const goesOn =
        beat.kind === 'story' || (beat.kind === 'ad' && !now.isReduced);
      const after = getNext(now.playlist, now.progress);

      if (!goesOn || now.local < beat.length || !after) {
        return;
      }
      if (stage.isReady(after)) {
        next(false);
      } else if (isAdId(after)) {
        // The film never waits for an ad.
        change(markSeen(now.progress, after));
      }
    };

    const tick = () => {
      request = requestAnimationFrame(tick);
      const time = performance.now();
      const seconds = isFirst ? 0 : Math.min(0.05, (time - last) / 1000);
      last = time;
      isFirst = false;

      const { id } = now.progress;
      const after = getNext(now.playlist, now.progress);
      stage.want([id, ...(after ? [after] : []), now.picture.id]);
      const isLate = !stage.isReady(id);
      if (!stage.prepare(isLate ? 12 : 5) && now.pictured.length) {
        small ??= createPictures(
          canvas.parentElement as HTMLElement,
          reel,
          (scene, picture) =>
            setPictures((current) => ({ ...current, [scene]: picture })),
        );
        small.want(now.pictured);
        small.prepare(6);
      }

      if (stage.isReady(now.picture.id)) {
        now.picture.mix += seconds * mixPace;
      }
      advance(seconds);

      now.life += now.isReduced ? 0 : seconds;
      const isReader = getIsReader(now.progress);
      const stop = now.isReduced ? 1 : seconds / 0.45;
      now.held = approach(now.held, Number(isReader), stop);
      now.open = approach(now.open, Number(isReader), stop);

      const { width, height } = stage.getSize();
      const origin = canvas.getBoundingClientRect();
      const far = Math.hypot(width, height) + 100;
      const pace = now.isReduced ? 99 : seconds;
      const beat = reel.getBeat(now.progress.id);
      // An ad gets sharp by itself once it's there, and turns to grains to go.
      const isShown =
        beat.kind === 'ad' &&
        now.picture.id === beat.id &&
        now.picture.mix > 1.35 &&
        (now.isReduced || now.local < beat.length - 0.45);
      if (isShown && !now.focus.radius) {
        const room = getRoom({ width, height });
        now.focus.x = room.middle;
        now.focus.y = room.center;
      }
      now.focus.radius =
        isReader || isShown
          ? Math.min(far, now.focus.radius + (pace * far) / 0.85)
          : Math.max(0, now.focus.radius - (pace * far) / 0.4);
      now.pointer.strength = approach(
        now.pointer.strength,
        now.pointer.isOn ? 1 : 0,
        seconds / 0.25,
      );
      const spots: QuietSpot[] = [];
      let corner: QuietCorner | undefined;
      const isOver =
        beat.kind === 'end'
          ? 1
          : Math.max(now.open, (beat.length - now.local) / fade);
      const moment: Moment = {
        beat,
        isPhoto: isPhoto(reel, beat.id),
        local: now.local,
        held: now.open,
        mix: now.picture.id === beat.id ? now.picture.mix : 0,
        staying:
          now.isReduced && beat.kind === 'ad'
            ? 1
            : Math.min(1, Math.max(0, isOver)),
        calm: ({ left, right, top, bottom }, { strength, reach, to = [] }) => {
          // Nothing of an ad is behind the words, once its grains are there.
          const isNeeded =
            beat.kind === 'ad'
              ? 1 - Math.min(1, Math.max(0, now.picture.mix - 1.2) / 0.5)
              : 1;
          const from = to.includes('left') ? 0 : left - origin.left;
          const upTo = to.includes('right') ? width : right - origin.left;
          const down = to.includes('bottom') ? height : bottom - origin.top;
          const y = to.includes('top') ? 0 : top - origin.top;
          spots.push({
            rect: new DOMRect(from, y, upTo - from, Math.max(0, down - y)),
            strength: strength * isNeeded,
            reach,
          });
        },
        calmPhoto: (place, side, strength) => {
          const top = place.top - origin.top;
          const { right, bottom, low, ...rest } = corner ?? {
            bottom: 0,
            right: 0,
            strength: 1,
            low: height + 40,
          };
          corner =
            side === 'left'
              ? {
                  ...rest,
                  low,
                  bottom: Math.max(
                    bottom,
                    (place.bottom - origin.top) * strength,
                  ),
                  right: Math.max(
                    right,
                    place.left - origin.left + place.width * strength,
                  ),
                }
              : {
                  ...rest,
                  right,
                  bottom,
                  low: Math.min(
                    low,
                    height + 40 - (height + 40 - top) * strength,
                  ),
                };
        },
      };
      listeners.current.forEach((listener) => listener(moment));
      stage.render(
        getOptions(),
        spots,
        corner,
        now.life < 0.02 ? 1 : Math.min(1, seconds * 11),
      );
    };

    const onPointerMove = ({ clientX, clientY, pointerType }: PointerEvent) => {
      const { left, top } = canvas.getBoundingClientRect();
      now.pointer.x = clientX - left;
      now.pointer.y = clientY - top;
      now.pointer.isOn = pointerType === 'mouse' && clientX > left;
    };
    const onPointerLeave = () => {
      now.pointer.isOn = false;
    };
    let resizeTimer = 0;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const { width, height } = stage.getSize();
        if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
          stage.resize(now.picture.id);
        }
      }, 120);
    });

    const onLost = () => {
      if (canvasKey < mostCanvases) {
        setCanvasKey(canvasKey + 1);
      } else {
        now.onFail();
      }
    };

    observer.observe(canvas);
    canvas.addEventListener('webglcontextlost', onLost);
    window.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerleave', onPointerLeave);
    tick();

    return () => {
      cancelAnimationFrame(request);
      window.clearTimeout(resizeTimer);
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      stage.destroy();
      small?.destroy();
    };
  }, [canvasKey, canvasRef, reel]);

  const actions = useMemo(() => {
    const now = state.current;
    const update = (next: Progress) => {
      if (now.change) {
        now.change(next);
      } else {
        now.progress = next;
        now.onProgress(next);
      }
    };
    const lookAt = (at?: { x: number; y: number }) => {
      const canvas = canvasRef.current;

      if (canvas) {
        const { left, top } = canvas.getBoundingClientRect();
        const room = getRoom({
          width: canvas.clientWidth,
          height: canvas.clientHeight,
        });
        now.focus.x = at ? at.x - left : room.middle;
        now.focus.y = at ? at.y - top : room.center;
      }
    };

    return {
      read: (at?: { x: number; y: number }) => {
        lookAt(at);
        now.left = now.local;
        update({ ...now.progress, isReading: true });
      },
      resume: () => {
        now.local = getReturn(reel.getBeat(now.progress.id), now.left);
        update({ ...now.progress, isReading: false });
      },
      goOn: () => {
        const step = goOn(now.playlist, now.progress);
        update({ ...step, isReading: now.isReduced && isStoryId(step.id) });
      },
      goBack: () => {
        lookAt();
        update(goBack(now.playlist, now.progress));
      },
      jumpTo: (id: SceneId, part?: number) => {
        lookAt();
        update(jumpTo(now.progress, id, part));
      },
      restart: (part: number) => {
        update({
          ...start(now.playlist, part, now.progress.seen),
          isReading: now.isReduced,
        });
      },
      onFrame: (listener: FrameListener) => {
        listeners.current.add(listener);

        return () => {
          listeners.current.delete(listener);
        };
      },
    };
  }, [canvasRef, reel]);

  return { canvasKey, pictures, ...actions };
};
