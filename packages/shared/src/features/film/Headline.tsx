import type { ReactElement, ReactNode } from 'react';
import React, { Fragment, useEffect, useRef } from 'react';
import classNames from 'classnames';
import type { Beat } from './reel';
import { getLines, showWords } from './showWords';
import type { Player } from './usePlayer';
import styles from './film.module.css';

interface HeadlineProps {
  beat: Beat;
  onFrame: Player['onFrame'];
  /** Words on the left, with the picture free on the right. */
  isWide: boolean;
  /** Comes in with the last word, on its line. */
  end?: ReactNode;
  className: string;
}

/** Word by word, and the same size whether the film plays or stands still. */
export const Headline = ({
  beat,
  onFrame,
  isWide,
  end,
  className,
}: HeadlineProps): ReactElement => {
  const ref = useRef<HTMLHeadingElement>(null);
  const { id, words } = beat;

  useEffect(
    () =>
      onFrame((moment) => {
        const { local, held, staying, calm, calmPhoto } = moment;
        const sentence = ref.current;

        if (!sentence || moment.beat.id !== id) {
          return;
        }

        const parts = Array.from(
          sentence.querySelectorAll<HTMLElement>('[data-word]'),
        );
        showWords(parts, words, local, held, staying);

        if (moment.isPhoto) {
          const lines = getLines(sentence, parts);
          lines.forEach((line) =>
            calmPhoto(line, isWide ? 'left' : 'right', 1),
          );
          return;
        }

        getLines(
          sentence,
          parts.filter(
            (_, index) => held > 0 || local > words[index].at - 0.25,
          ),
        ).forEach((line) =>
          calm(line, {
            strength: 0.9,
            reach: 48,
            to: isWide ? ['left', 'bottom'] : ['left', 'right', 'bottom'],
          }),
        );
      }),
    [id, isWide, onFrame, words],
  );

  return (
    <h2
      ref={ref}
      className={classNames(
        styles.headline,
        'relative font-bold text-text-primary',
        className,
      )}
    >
      {words.map(({ text, at, isNewLine }, index) => {
        const word = (
          <span data-word className="inline-block whitespace-pre opacity-0">
            {text}{' '}
          </span>
        );

        return (
          <Fragment key={at}>
            {isNewLine && isWide && <br />}
            {end && index === words.length - 1 ? (
              <span className="whitespace-nowrap">
                {word}
                {end}
              </span>
            ) : (
              word
            )}
          </Fragment>
        );
      })}
    </h2>
  );
};
