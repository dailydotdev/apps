import type { ReactElement, ReactNode } from 'react';
import React, { useEffect, useRef } from 'react';
import classNames from 'classnames';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import type { Progress } from './playlist';
import { Row } from './Row';
import type { SceneId } from './types';
import type { Player } from './usePlayer';
import styles from './film.module.css';

interface ListProps {
  player: Pick<Player, 'pictures' | 'onFrame'>;
  progress: Progress;
  parts: { title: string; ids: SceneId[] }[];
  getTitle: (id: SceneId) => string;
  onPick: (id: SceneId, part: number) => void;
  header?: ReactNode;
  className?: string;
}

/** How much of the list stays in sight around the row that plays. */
const margin = 104;

/** Everything there is. Nothing leaves it, only the highlight moves down. */
export const List = ({
  player: { pictures, onFrame },
  progress: { id: current, seen },
  parts,
  getTitle,
  onPick,
  header,
  className,
}: ListProps): ReactElement => {
  const ref = useRef<HTMLDivElement>(null);
  const isReduced = usePrefersReducedMotion();

  useEffect(
    () =>
      onFrame(({ beat, local, held }) => {
        const line = ref.current?.querySelector<HTMLElement>('[data-progress]');

        // It stands still while somebody reads.
        if (line && !held) {
          line.style.transform = `scaleX(${Math.min(1, local / beat.length)})`;
        }
      }),
    [onFrame],
  );

  useEffect(() => {
    const list = ref.current;
    const row = list?.querySelector<HTMLElement>('[aria-current="true"]');

    // Never moves a row away from under a hand.
    if (!list || !row || list.matches(':hover')) {
      return;
    }
    const place = list.getBoundingClientRect();
    const { top, bottom } = row.getBoundingClientRect();
    const above = top - place.top - margin;
    const below = bottom - place.bottom + margin;
    const by = above < 0 ? above : Math.max(0, below);

    if (by) {
      list.scrollBy({ top: by, behavior: isReduced ? 'auto' : 'smooth' });
    }
  }, [current, isReduced]);

  return (
    <div
      ref={ref}
      className={classNames(
        styles.list,
        'flex min-h-0 flex-1 shrink flex-col gap-4 overflow-y-auto overscroll-contain px-3 pb-10',
        className,
      )}
    >
      {header}
      {parts.map(({ title, ids }, part) => (
        <section key={title}>
          <h2 className="flex h-9 items-center px-2 font-bold typo-body">
            {title}
          </h2>
          <ul>
            {ids.map((id) => (
              <Row
                key={id}
                title={getTitle(id)}
                picture={pictures[id]}
                isCurrent={id === current}
                isSeen={seen.includes(id)}
                onClick={() => onPick(id, part)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};
