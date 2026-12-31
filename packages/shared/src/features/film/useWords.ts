import type { RefObject } from 'react';
import { useEffect } from 'react';
import { easeOut } from './showWords';
import type { Player } from './usePlayer';

/**
 * Everything around the headline comes in together, and the picture goes dark
 * behind it.
 */
export const useWords = (
  stageRef: RefObject<HTMLElement | null>,
  onFrame: Player['onFrame'],
  isWide: boolean,
): void => {
  useEffect(
    () =>
      onFrame((moment) => {
        const { beat, local, held, staying, calm, calmPhoto } = moment;
        const stage = stageRef.current;

        if (!stage) {
          return;
        }

        const place = stage.getBoundingClientRect();

        stage.querySelectorAll<HTMLElement>('[data-then]').forEach((part) => {
          const after = beat.then + Number(part.dataset.then);
          const arrived = Math.max(held, easeOut((local - after) / 0.35));
          Object.assign(part.style, {
            opacity: String(arrived * staying),
            // What nobody can see yet, nobody can press by accident.
            visibility: arrived ? '' : 'hidden',
            transform: `translateY(${(1 - arrived) * 0.5}rem)`,
          });
        });
        stage.querySelectorAll<HTMLElement>('[data-calm]').forEach((part) => {
          const { opacity } = part.style;
          const isRight = part.dataset.calm === 'right';
          const isFolded = part.dataset.fold !== undefined;
          const strength =
            (opacity ? Number(opacity) : 1) * (isFolded ? held : 1);

          if (moment.isPhoto && isWide) {
            calmPhoto(
              part.getBoundingClientRect(),
              isRight ? 'right' : 'left',
              strength,
            );
            return;
          }

          calm(part.getBoundingClientRect(), {
            strength: 0.97 * strength,
            reach: 48,
            to: isWide
              ? [isRight ? 'right' : 'left', 'bottom']
              : ['left', 'right', 'bottom'],
          });
        });

        if (beat.kind === 'ad') {
          return;
        }
        if (isWide) {
          // Toward the list the picture becomes the page.
          calm(new DOMRect(place.left - 40, place.top, 40, place.height), {
            strength: 1,
            reach: 176,
          });
        } else {
          calm(new DOMRect(place.left, place.top - 40, place.width, 88), {
            strength: 0.9,
            reach: 56,
          });
        }
      }),
    [isWide, onFrame, stageRef],
  );
};
