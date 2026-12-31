// Where the pictures are, in every size the film comes in.

export interface Size {
  width: number;
  height: number;
}

/** A card in the feed, or a band above it, instead of a whole page. */
export const getIsSmall = ({ height }: Size): boolean => height < 500;

export const getIsTall = ({ width, height }: Size): boolean =>
  width < height * 0.85 || width < 480;

/** The free space above the words, or below them on a computer. */
export const getRoom = (size: Size) => {
  const { width, height } = size;
  const isTall = getIsTall(size);
  const small = isTall
    ? [18, width - 18, 58, height - 164]
    : [64, width - 64, 30, height - 158];
  const [left, right, top, bottom] =
    (getIsSmall(size) && small) ||
    (isTall
      ? [20, width - 20, 40, Math.min(height * 0.66, height - 230)]
      : [80, width - 80, 322, height - 44]);

  return {
    left,
    right,
    top,
    bottom,
    width: right - left,
    height: bottom - top,
    middle: (left + right) / 2,
    center: (top + bottom) / 2,
  };
};

/** How much of an ad's sentence fits on a line, and how high that line is. */
const adLine = { letters: 43, height: 48 };

/** An ad stands next to the words with its whole picture, as large as it can. */
export const getAdBox = (
  size: Size,
  shape: number,
  sentence: string,
): [x: number, y: number, width: number, height: number] => {
  const { width, height } = size;
  const isTall = getIsTall(size);
  // It comes a little closer while it's on, and never touches anything.
  const grows = 1.05;
  const [left, right, top, bottom] = isTall
    ? [0, width, 24, Math.min(height * 0.66, height - 264)]
    : [
        88,
        width - 56,
        220 + adLine.height * Math.ceil(sentence.length / adLine.letters),
        height - 36,
      ];
  const wide = Math.min(right - left, (bottom - top) * shape) / grows;
  const high = wide / shape;

  return [
    (left + right - wide) / 2,
    isTall ? top + (bottom - top - high) * 0.56 : (top + bottom - high) / 2,
    wide,
    high,
  ];
};

export type Camera = [scale: number, x: number, y: number];

/** The words get more room to read, so a drawing steps back a little. */
export const getCamera = (size: Size, held: number): Camera => {
  const isTall = getIsTall(size);
  const { middle, top, bottom } = getRoom(size);

  return [
    1 - (isTall ? 0.44 : 0.2) * held,
    middle,
    isTall ? top * 0.7 : (bottom + size.height) / 2,
  ];
};
