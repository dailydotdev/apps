import type { Word } from './reel';

export const easeOut = (value: number): number =>
  1 - (1 - Math.min(1, Math.max(0, value))) ** 3;

/** Word by word, at the pace someone would read it. */
export const showWords = (
  parts: HTMLElement[],
  words: Word[],
  local: number,
  held: number,
  staying: number,
): void => {
  parts.forEach((part, index) => {
    const arrived = Math.max(held, easeOut((local - words[index].at) / 0.26));
    Object.assign(part.style, {
      opacity: String(arrived * staying),
      transform: `translateY(${(1 - arrived) * 0.32}em)`,
    });
  });
};

/** One box a line, so the picture stays free next to a short one. */
export const getLines = (
  sentence: HTMLElement,
  words: HTMLElement[],
): DOMRect[] => {
  const { top, left } = sentence.getBoundingClientRect();
  const lines = new Map<number, { right: number; height: number }>();
  words.forEach(({ offsetTop, offsetLeft, offsetWidth, offsetHeight }) =>
    lines.set(offsetTop, {
      right: Math.max(
        lines.get(offsetTop)?.right ?? 0,
        offsetLeft + offsetWidth,
      ),
      height: offsetHeight,
    }),
  );

  return Array.from(lines).map(
    ([line, { right, height }]) => new DOMRect(left, top + line, right, height),
  );
};
