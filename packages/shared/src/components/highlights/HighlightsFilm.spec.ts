import type { FilmHighlight } from '../../graphql/highlights';
import { ONE_HOUR } from '../../lib/time';
import { getParts } from './HighlightsFilm';

const now = Date.parse('2026-04-05T12:00:00.000Z');

/** One for every number of hours. */
const createHighlights = (hours: number[]): FilmHighlight[] =>
  hours.map(
    (ago, index) =>
      ({
        id: `highlight-${index}`,
        headline: `Headline ${index}`,
        highlightedAt: new Date(now - ago * ONE_HOUR).toISOString(),
        post: { id: `post-${index}` },
      }) as FilmHighlight,
  );

const range = (length: number, step: number) =>
  Array.from({ length }, (_, index) => index * step);

describe('getParts', () => {
  it('should play the last day first', () => {
    const [today, earlier] = getParts(createHighlights(range(20, 2.5)), now);

    expect(today.stories).toHaveLength(10);
    expect(today.ending).toBe('That was the last day in tech.');
    expect(earlier.stories).toHaveLength(10);
  });

  it('should not call it a day when it is not', () => {
    const [quiet] = getParts(createHighlights(range(20, 12)), now);
    const [busy] = getParts(createHighlights(range(20, 0.5)), now);

    expect(quiet.stories).toHaveLength(8);
    expect(quiet.ending).toBe("You're all caught up.");
    expect(busy.stories).toHaveLength(12);
    expect(busy.ending).toBe("You're all caught up.");
  });

  it('should leave out an empty part', () => {
    expect(getParts(createHighlights([1, 2]), now)).toHaveLength(1);
    expect(getParts([], now)).toEqual([]);
  });
});
