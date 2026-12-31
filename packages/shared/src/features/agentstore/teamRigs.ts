type Vec4 = [number, number, number, number];

/** Every number is in pixels of the picture, except angles and speeds. */
export interface TeamRig {
  width: number;
  height: number;
  /** How far things move, for a picture that is shown smaller or larger. */
  strength: number;
  /** Where each Agent has its weight, then the floor under it and its height. */
  agents: { area: Vec4; floor: number; height: number }[];
  /** Center and half size of each eye, and the Agent it belongs to. */
  eyes: { area: Vec4; agent: number }[];
  /** Feathers, antennas and capes: they swing from the first point. */
  tips: {
    axis: Vec4;
    /** Full swing up to the first distance from the axis, none after the second. */
    reach: [number, number];
    degrees: number;
    speed: number;
  }[];
}

const FULL_HEIGHT = 100000;

export const teamRig: TeamRig = {
  width: 2064,
  height: 580,
  strength: 1,
  agents: [
    { area: [190, 0, 95, FULL_HEIGHT], floor: 555, height: 430 },
    { area: [420, 0, 95, FULL_HEIGHT], floor: 552, height: 400 },
    { area: [605, 0, 95, FULL_HEIGHT], floor: 556, height: 410 },
    { area: [825, 0, 85, FULL_HEIGHT], floor: 555, height: 375 },
    { area: [1035, 0, 105, FULL_HEIGHT], floor: 562, height: 470 },
    { area: [1250, 0, 95, FULL_HEIGHT], floor: 552, height: 380 },
    { area: [1445, 0, 95, FULL_HEIGHT], floor: 550, height: 400 },
    { area: [1675, 0, 95, FULL_HEIGHT], floor: 550, height: 360 },
    { area: [1895, 0, 100, FULL_HEIGHT], floor: 547, height: 350 },
  ],
  eyes: [
    { area: [187.4, 282.3, 11, 17.5], agent: 0 },
    { area: [234.1, 265.4, 11, 17], agent: 0 },
    { area: [394.1, 294.7, 9.5, 16], agent: 1 },
    { area: [438.4, 289.2, 10, 16], agent: 1 },
    { area: [614.1, 274.4, 10.5, 17], agent: 2 },
    { area: [660.3, 266.5, 9.5, 16], agent: 2 },
    { area: [804.8, 326.8, 8.5, 14], agent: 3 },
    { area: [846.4, 321.1, 8.5, 14.5], agent: 3 },
    { area: [1005.8, 226.7, 11, 20], agent: 4 },
    { area: [1067.4, 226.1, 11, 20], agent: 4 },
    { area: [1237.5, 254.8, 12, 18], agent: 5 },
    { area: [1283.7, 239.7, 11.5, 17.5], agent: 5 },
    { area: [1422.5, 285.4, 13, 13], agent: 6 },
    { area: [1475.3, 291.2, 14, 12], agent: 6 },
    { area: [1654.8, 306.4, 10, 15], agent: 7 },
    { area: [1696.3, 296.8, 9, 14.5], agent: 7 },
    { area: [1833.8, 302.6, 13, 20], agent: 8 },
    { area: [1895.4, 276.7, 11.5, 18], agent: 8 },
  ],
  tips: [
    { axis: [1195, 215, 1475, 8], reach: [72, 104], degrees: 2.6, speed: 0.9 },
    { axis: [275, 205, 355, 95], reach: [38, 55], degrees: 3, speed: 1.3 },
    { axis: [1872, 205, 1938, 133], reach: [26, 40], degrees: 5, speed: 1.7 },
    { axis: [1825, 215, 1745, 190], reach: [24, 38], degrees: 4.5, speed: 1.5 },
    { axis: [170, 400, 40, 490], reach: [50, 78], degrees: 2, speed: 1.1 },
    { axis: [1960, 385, 2050, 425], reach: [55, 80], degrees: 2.4, speed: 1.2 },
  ],
};

export const teamPhoneRig: TeamRig = {
  width: 1200,
  height: 1124,
  strength: 1.35,
  agents: [
    { area: [290, 300, 150, 190], floor: 640, height: 520 },
    { area: [600, 280, 120, 170], floor: 620, height: 500 },
    { area: [890, 300, 160, 190], floor: 640, height: 560 },
    { area: [240, 740, 150, 260], floor: 1090, height: 670 },
    { area: [600, 780, 140, 260], floor: 1100, height: 710 },
    { area: [945, 780, 150, 260], floor: 1090, height: 630 },
  ],
  eyes: [
    { area: [287.3, 315.8, 17.5, 26], agent: 0 },
    { area: [356.2, 283.5, 17.5, 25], agent: 0 },
    { area: [573.8, 305.3, 12, 22], agent: 1 },
    { area: [634.8, 304.8, 12.5, 22], agent: 1 },
    { area: [849.3, 328.1, 17.5, 25.5], agent: 2 },
    { area: [924.6, 297.6, 17.5, 24.5], agent: 2 },
    { area: [248.1, 629.6, 16, 27], agent: 3 },
    { area: [325.5, 611.4, 15.5, 26], agent: 3 },
    { area: [558, 590.6, 15.5, 28.5], agent: 4 },
    { area: [648, 587.4, 15, 28], agent: 4 },
    { area: [906.6, 636.1, 14.5, 25], agent: 5 },
    { area: [982.3, 651.5, 14.5, 25.5], agent: 5 },
  ],
  tips: [
    { axis: [850, 255, 1190, 15], reach: [105, 150], degrees: 2.6, speed: 0.9 },
    { axis: [410, 215, 523, 50], reach: [48, 70], degrees: 3, speed: 1.3 },
    { axis: [150, 850, 5, 950], reach: [75, 115], degrees: 2, speed: 1.1 },
    {
      axis: [1080, 900, 1197, 870],
      reach: [70, 110],
      degrees: 2.2,
      speed: 1.2,
    },
  ],
};
