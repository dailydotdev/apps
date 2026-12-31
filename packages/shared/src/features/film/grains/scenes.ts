import { getImage } from '../images';
import type { Picture } from '../reel';
import { createEngine } from './engine';
import type { Engine, Frame, GrainData } from './engine';
import { buildFigure } from './figure';
import { match } from './match';
import { buildAd, buildPhoto } from './photos';
import { getCount } from './slots';
import type { Look, Rgb, Slots } from './slots';

const readColor = (element: Element, token: string): Rgb => {
  const probe = document.createElement('span');
  probe.style.color = `var(${token})`;
  element.append(probe);
  const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g) ?? [];
  probe.remove();

  return [Number(r), Number(g), Number(b)];
};

const toUnit = ([r, g, b]: Rgb): Rgb => [r / 255, g / 255, b / 255];

export interface Paint {
  font: string;
  ground: Rgb;
  paper: Rgb;
  alert: Rgb;
}

/** The colors and the type of the page that a picture is on. */
export const createPaint = (page: Element): Paint => ({
  font: getComputedStyle(page).fontFamily,
  ground: readColor(page, '--theme-background-default'),
  paper: readColor(page, '--theme-text-primary'),
  alert: readColor(page, '--theme-accent-bun-default'),
});

export const createPainter = (
  canvas: HTMLCanvasElement,
  { ground, paper, alert }: Paint,
): Engine | undefined =>
  createEngine(canvas, {
    ground: toUnit(ground),
    paper: toUnit(paper),
    alert: toUnit(alert),
  });

export const getFrame = (
  width: number,
  height: number,
  cell = width < 600 ? 2 : 3,
  dpr = Math.min(2, window.devicePixelRatio || 1),
): Frame => {
  const mostGrains = 190000;
  const devicePitch = Math.max(
    Math.round(cell * dpr),
    Math.ceil(Math.sqrt((width * height * dpr * dpr) / mostGrains)),
  );
  const pitch = devicePitch / dpr;
  const columns = Math.ceil(width / pitch);
  const rows = Math.ceil(height / pitch);

  return {
    width,
    height,
    pitch,
    columns,
    rows,
    dpr,
    count: getCount(columns, rows),
  };
};

const draw = (
  picture: Picture,
  frame: Frame,
  { font, ground }: Paint,
): Slots | undefined => {
  if (picture.kind === 'figure') {
    const { text, act } = picture;

    return buildFigure(frame, { text, font, hasCopy: act === 'copied' });
  }

  const photo = getImage(picture.src);

  if (photo === 'failed') {
    return buildFigure(frame, { text: '', font });
  }
  if (!photo) {
    return undefined;
  }

  return picture.kind === 'ad'
    ? buildAd(frame, photo, picture.sentence, ground)
    : buildPhoto(frame, photo, picture, ground);
};

/** Everything a picture needs is worked out bit by bit, so the film never stops for it. */
export function* build(
  id: string,
  picture: Picture,
  frame: Frame,
  paint: Paint,
  engine: Engine,
): Generator<'waiting' | void, Look, void> {
  let made = draw(picture, frame, paint);

  while (!made) {
    yield 'waiting';
    made = draw(picture, frame, paint);
  }
  const slots = made;
  yield;

  const { count } = frame;
  const place = yield* match(slots);
  const data: GrainData = {
    kind: slots.kind,
    box: slots.box,
    plate: slots.plate,
    place: new Float32Array(count * 4),
    traits: new Float32Array(count * 4),
  };

  for (let grain = 0; grain < count; grain += 1) {
    const slot = place[grain];
    for (let part = 0; part < 4; part += 1) {
      data.place[grain * 4 + part] = slots.place[slot * 4 + part];
      data.traits[grain * 4 + part] = slots.traits[slot * 4 + part];
    }
  }
  yield;

  engine.setScene(id, data);

  return slots.look;
}
