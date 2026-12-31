import { goBack, goOn, start } from './playlist';
import { getAdId, isAdId } from './types';
import { placeAds } from './useFilmAds';

const stories = Array.from({ length: 24 }, (_, index) => `story-${index}`);
const template = { adStart: 3, adRepeat: 5, adJitter: 1 };

describe('placeAds', () => {
  it('should keep every story, with 3 to 5 of them between two ads', () => {
    const [first, second] = placeAds([stories, ['last']], template, 'seed');
    const runs = first
      .map((id) => (isAdId(id) ? '|' : '.'))
      .join('')
      .split('|')
      .slice(0, -1)
      .map(({ length }) => length);

    expect(first.filter((id) => !isAdId(id))).toEqual(stories);
    expect(second).toEqual(['last']);
    expect(runs.length).toBeGreaterThan(2);
    runs.forEach((length) => {
      expect(length).toBeGreaterThanOrEqual(3);
      expect(length).toBeLessThanOrEqual(5);
    });
  });
});

describe('playlist', () => {
  const ad = getAdId(1);
  const playlist = [['a', ad, 'b']];

  it('should play an ad once, and never go back to it', () => {
    const atAd = goOn(playlist, start(playlist));
    expect(atAd.id).toBe(ad);

    const after = goOn(playlist, atAd);
    expect(after.id).toBe('b');

    const back = goBack(playlist, after);
    expect(back.id).toBe('a');
    expect(goOn(playlist, back).id).toBe('b');
  });

  it('should stay on the end, and go back from it', () => {
    const last = { ...start(playlist), id: 'b' };
    const end = goOn(playlist, last);

    expect(goOn(playlist, end)).toBe(end);
    expect(goBack(playlist, end).id).toBe('b');
  });
});
