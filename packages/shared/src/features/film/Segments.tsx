import type { ReactElement } from 'react';
import React, { useEffect, useRef } from 'react';
import type { SceneId } from './types';
import type { Player } from './usePlayer';

interface SegmentsProps {
  ids: SceneId[];
  current: SceneId;
  onFrame: Player['onFrame'];
}

/** Where the film is, and when the next story comes. */
export const Segments = ({
  ids,
  current,
  onFrame,
}: SegmentsProps): ReactElement => {
  const ref = useRef<HTMLSpanElement>(null);
  const place = ids.indexOf(current);
  const played = place < 0 ? ids.length : place;

  useEffect(
    () =>
      onFrame(({ beat, local, held }) => {
        // It stands still while somebody reads.
        if (ref.current && beat.id === current && !held) {
          ref.current.style.transform = `scaleX(${Math.min(1, local / beat.length)})`;
        }
      }),
    [current, onFrame],
  );

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-4 top-2 z-1 flex gap-0.5"
    >
      {ids.map((id, index) => (
        <span
          key={id}
          className="h-0.5 min-w-0 flex-1 overflow-hidden rounded-2 bg-text-disabled"
        >
          {index < played && (
            <span className="block size-full bg-text-primary" />
          )}
          {index === played && (
            <span
              ref={ref}
              className="block size-full origin-left scale-x-0 bg-text-primary"
            />
          )}
        </span>
      ))}
    </div>
  );
};
