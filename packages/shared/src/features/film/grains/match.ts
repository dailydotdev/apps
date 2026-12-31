/** Orders `ids` so that everything before `middle` has a smaller key. */
const partition = (
  ids: Uint32Array,
  keys: Float32Array,
  from: number,
  to: number,
  middle: number,
): void => {
  let left = from;
  let right = to - 1;

  while (left < right) {
    const pivot = keys[ids[Math.floor((left + right) / 2)]];
    let i = left;
    let j = right;

    while (i <= j) {
      while (keys[ids[i]] < pivot) {
        i += 1;
      }
      while (keys[ids[j]] > pivot) {
        j -= 1;
      }
      if (i <= j) {
        const swap = ids[i];
        // eslint-disable-next-line no-param-reassign
        ids[i] = ids[j];
        // eslint-disable-next-line no-param-reassign
        ids[j] = swap;
        i += 1;
        j -= 1;
      }
    }

    if (middle <= j) {
      right = j;
    } else if (middle >= i) {
      left = i;
    } else {
      return;
    }
  }
};

interface Spread {
  x: Float32Array;
  y: Float32Array;
  light: Float32Array;
}

const lightBands = 4;

/**
 * Finds every grain its place in a picture. The picture is split in halves over
 * and over: first light from dark, then left from right and top from bottom.
 * Every picture is split the same way, so whichever comes next, neighbors
 * travel together and it streams instead of exploding.
 */
export function* match(spread: Spread): Generator<void, Uint32Array, void> {
  const count = spread.x.length;
  const place = new Uint32Array(count).map((_, index) => index);
  const stack: [start: number, end: number, depth: number][] = [[0, count, 0]];
  const lightDepth = Math.log2(lightBands);
  let work = 0;

  while (stack.length) {
    const [start, end, depth] = stack.pop() as [number, number, number];

    if (end - start > 1) {
      const middle = Math.floor((start + end) / 2);
      const byLight = depth < lightDepth;
      const byX = (depth - lightDepth) % 2 === 0;
      const keys = (byLight && spread.light) || (byX && spread.x) || spread.y;

      partition(place, keys, start, end, middle);
      stack.push([start, middle, depth + 1], [middle, end, depth + 1]);

      work += end - start;
      if (work > 120000) {
        work = 0;
        yield;
      }
    }
  }

  return place;
}
