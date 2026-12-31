export const sceneNumbers = { photo: 1, figure: 2 } as const;

export type SceneKind = keyof typeof sceneNumbers;

// Every grain is a small square that never dies. Each scene says where it is,
// how big, what color and how visible at any second, so the film can be opened
// at any moment.
export const vertex = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uFrom0, uFrom1, uTo0, uTo1, uQuiet, uFromPlate, uToPlate;
uniform int uWidth, uFromScene, uToScene;
uniform float uFromTime, uToTime;
uniform vec4 uFromCue, uToCue, uFromBox, uToBox;
uniform bool uFromHeld;
uniform float uMix, uLife, uPitch, uDpr, uQuietness;
uniform vec2 uFrame, uSweep;
uniform vec4 uFocus;
uniform vec3 uLens, uCamera;
uniform vec3 uPaper, uAlert, uGround;

in vec4 aHeld0;
in vec4 aHeld1;

out vec4 oHeld0;
out vec4 oHeld1;
out vec3 vColor;
out vec2 vUv;
out vec2 vHalf;
out float vAlpha, vDetail, vDetailFrom, vSolid, vPoint;

struct Grain {
  vec3 p;
  vec2 s;
  vec3 c;
  float a;
  float solid;
  float detail;
  float dark;
  vec2 uv;
};

const float PI = 3.14159265;

float hash(float n) { return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
float ease(float x) { x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
float easeOut(float x) { x = clamp(x, 0., 1.); return 1. - pow(1. - x, 3.); }
float easeInOut(float x) { x = clamp(x, 0., 1.); return x < .5 ? 4. * x * x * x : 1. - pow(-2. * x + 2., 3.) / 2.; }
vec3 unpack(float v) {
  float r = floor(v / 65536.);
  float g = floor((v - r * 65536.) / 256.);
  return vec3(r, g, v - r * 65536. - g * 256.) / 255.;
}
float light(vec3 c) { return dot(c, vec3(.299, .587, .114)); }

mat2 turned(float angle) { return mat2(cos(angle), sin(angle), -sin(angle), cos(angle)); }

vec3 gray(float strength) { return mix(uGround, uPaper, strength); }

void photo(inout Grain g, vec4 d0, float t, vec4 box, bool isTo) {
  // The screen stands still and the picture comes closer behind it.
  float near = 1. - .08 * (1. - exp(-t * .16));
  g.uv = box.xy + (d0.xy / uFrame - box.xy) * near;
  g.c = isTo ? textureLod(uToPlate, g.uv, 0.).rgb : textureLod(uFromPlate, g.uv, 0.).rgb;
  g.s = vec2(.56 + .4 * sqrt(light(g.c)));
}

void figure(inout Grain g, vec4 d0, vec4 d1, float t, vec4 k, vec4 box) {
  if (d0.z > 1.5 && d0.z < 2.5 || d0.z > 9.) {
    // What is left over hangs in the air around it.
    float slow = uLife * (.12 + .2 * d1.w);
    g.p.xy += vec2(sin(slow + d1.w * 40.), cos(slow * .8 + d1.w * 70.)) * 26.;
    g.p.z = -90.;
    g.a = step(d0.z, 9.);
    g.c = gray(.1 + .3 * (.5 + .5 * sin(uLife * (.6 + d1.w) + d1.w * 90.)));
    return;
  }
  vec2 home = d0.xy;
  vec2 onto = vec2(0.);
  int what = int(k.w + .5);
  float age = t - k.z;
  float hot = 0.;
  bool isCopy = d0.z > 2.5;
  if (what == 1) {
    // It breaks into pieces, and some of them fall out.
    float wide = box.y * 1.7;
    vec2 bent = home + vec2(sin(home.y / wide * 2.3 + 1.), cos(home.x / wide * 2.9)) * wide * .3;
    vec2 cell = floor(bent / wide);
    float who = hash(cell.x * 17.3 + cell.y * 5.71);
    float other = hash(cell.y * 31.7 - cell.x * 3.3);
    vec2 middle = (cell + .5) * wide;
    float open = easeOut(age / .22);
    float fell = step(.66, who) * max(0., age - .6 - other * 1.1);
    vec2 apart = (vec2(who, other) - .5) * wide * .2 * open;
    vec2 to = middle + turned((other - .5) * (.13 * open + 3. * fell)) * (home - middle) + apart;
    to += vec2((other - .5) * 160. * fell, 1300. * fell * fell);
    onto = to - home;
    g.a = 1. - ease((fell - .32) / .3);
    vec2 rim = abs(fract(bent / wide) - .5);
    hot = step(0., age) * (exp(-age * 2.2) * smoothstep(.3, .5, max(rim.x, rim.y)) + .8 * step(.0001, fell));
  } else if (what == 2) {
    // A second one was there all along, and leaves.
    if (isCopy) {
      float lift = easeInOut((age + d1.y * .1) / .6);
      float left = max(0., age - 1.15 - (1. - d1.y) * .16);
      onto = vec2(.7, -.95) * box.y * lift + vec2(2300. * left * left, -160. * left * left);
      g.a = step(.001, lift);
      hot = lift * .9;
    }
  } else if (what == 3) {
    // A wind from the left takes it, and a third of it stays.
    float loose = hash(home.x * .371 + home.y * .913);
    float gone = step(loose, .66) * max(0., age - d1.y * 1.5 - loose * .5);
    onto = vec2((40. * gone + 620. * gone * gone) * (.5 + loose), sin(home.x * .012 + loose * 4.) * 60. * gone * gone - 40. * gone * gone);
    g.s *= 1. - .7 * ease(gone / .9);
    g.a = 1. - ease((gone - .2) / .75);
  } else if (what > 3) {
    float size = what == 4 ? mix(.46, 1., easeInOut(age / 1.5)) : mix(1., .56, easeInOut(age / 1.3));
    vec2 foot = vec2(box.z, box.w);
    onto = (foot + (home - foot) * size) - home;
    g.s *= size;
  }
  g.p.xy += onto;
  // A solid block that swings a little, as if somebody walked by.
  float swing = sin(uLife * .5 + .9) * .85;
  vec2 deep = vec2(swing, .5) * box.y * easeOut((t - .5) / 1.5);
  float behind = d0.z > .5 && !isCopy ? d1.z : 0.;
  g.p.x = box.z + (g.p.x - box.z) * (1. - .05 * swing * swing);
  g.p.xy += deep * (behind - .5);
  g.p.z = -behind * 80. + (isCopy ? 20. : 0.);
  // Of a share only that much is lit, from the left like a bar.
  float isPart = step(box.x, .995);
  float level = box.x * easeInOut((t - k.x) / k.y);
  float lit = mix(1., 1. - smoothstep(-.004, .004, d1.y - level), isPart);
  if (d0.z > .5 && !isCopy) {
    float faces = .5 + .5 * cos(d1.w - 3.9);
    g.c = gray((.1 + .4 * faces) * mix(1., .35, behind) * mix(.45, 1., lit));
    g.c = mix(g.c, uAlert * (.35 + .3 * faces), min(1., hot) * .8);
    return;
  }
  float shine = exp(-pow((d1.y - d1.z * .16 - (fract(uLife * .14) * 2.1 - .5)) / .1, 2.));
  float edge = isPart * exp(-abs(d1.y - level) / .012) * (1. - ease((t - k.x - k.y) / .6));
  g.c = gray(mix(.2, .7 + .16 * d1.z + .22 * shine, lit) + .5 * edge);
  g.c = mix(g.c, uAlert, min(1., hot) * .82);
}

Grain act(int scene, vec4 d0, vec4 d1, float t, vec4 k, vec4 box, bool isTo) {
  Grain g;
  g.p = vec3(d0.xy, 0.);
  g.s = vec2(d0.w);
  g.c = unpack(d1.x);
  g.a = 1.;
  g.solid = 0.;
  g.detail = 1.;
  g.dark = 0.;
  g.uv = d0.xy / uFrame;
  if (scene == ${sceneNumbers.photo}) photo(g, d0, t, box, isTo);
  else {
    g.detail = 0.;
    figure(g, d0, d1, t, k, box);
  }
  return g;
}

void main() {
  ivec2 at = ivec2(gl_VertexID % uWidth, gl_VertexID / uWidth);
  float seed = hash(float(gl_VertexID) * .137);
  Grain g = act(uToScene, texelFetch(uTo0, at, 0), texelFetch(uTo1, at, 0), uToTime, uToCue, uToBox, true);
  g.s *= step(.001, g.a);
  g.p.xy = uCamera.yz + (g.p.xy - uCamera.yz) * uCamera.x;
  // A photo dims behind the words. A drawing is never behind them at all.
  float isPhoto = uToScene == ${sceneNumbers.photo} ? 1. : 0.;
  // A drawing makes way for the pointer.
  vec2 aside = g.p.xy - uLens.xy;
  g.p.xy += (1. - isPhoto) * uLens.z * normalize(aside + .01) * 20. * exp(-dot(aside, aside) / 5200.);
  float detail = 0.;
  float early = 0.;

  if (uMix < 1.6) {
    Grain f;
    if (uFromHeld) {
      f.p = aHeld0.xyz;
      f.s = vec2(aHeld0.w);
      f.c = aHeld1.rgb;
      f.a = aHeld1.a;
    } else {
      f = act(uFromScene, texelFetch(uFrom0, at, 0), texelFetch(uFrom1, at, 0), uFromTime, uFromCue, uFromBox, false);
    }
    f.s *= step(.001, f.a);
    vec2 place = mix(f.p.xy, g.p.xy, .5) / uFrame;
    float order = dot(place - .5, uSweep) + .5;
    float span = .42;
    float m = clamp((uMix - clamp(order, 0., 1.) * span - seed * .1) / .78, 0., 1.);
    float e = easeInOut(m);
    float air = sin(PI * e);
    vec3 p = mix(f.p, g.p, e);
    float river = uFrame.y * (.40 + .17 * sin(p.x / uFrame.x * 5.2 + uSweep.x * 2. + uMix * 1.2));
    p.y = mix(p.y, river + (p.y - river) * .34, air * .72);
    p.x += air * uSweep.x * 70. * sin(p.y * .02 + seed);
    p.z += air * 30. * seed;
    g.p = p;
    g.s = mix(f.s, g.s, e) * (1. - .3 * air);
    g.c = mix(f.c, g.c, e);
    g.a = mix(f.a, g.a, e);
    g.solid *= step(.999, e);
    early = uFromHeld ? 0. : f.detail * (1. - ease(e * 12.)) * (1. - ease(uMix / .34));
    if (uMix < .4) {
      g.detail = early;
      g.uv = f.uv;
    } else {
      g.detail *= ease((e - .9) * 10.);
    }
    g.dark = max(g.dark, f.dark * (1. - ease(e * 8.)));
  }

  oHeld0 = vec4(g.p, g.s.y);
  oHeld1 = vec4(g.c, g.a);

  float quiet = texture(uQuiet, g.p.xy / uFrame).r * uQuietness;
  float breath = .5 + .5 * sin(uLife * 1.1 + g.p.x * .011 + sin(g.p.y * .013 + uLife * .5) * 2.);
  // Letters stay even, or they look dirty.
  bool isType = uToScene == ${sceneNumbers.figure};
  g.s *= 1. - (isType ? .03 : .1) * breath;

  float ring = 1. - smoothstep(uFocus.z - 90., uFocus.z, distance(g.p.xy, uFocus.xy));
  float lens = uLens.z * (1. - smoothstep(40., 150., distance(g.p.xy, uLens.xy)));
  float sharp = max(ring * uFocus.w, lens) * (1. - quiet);
  detail = g.detail * sharp;
  g.s = mix(g.s, vec2(1.02) * step(.01, g.s.x) * vec2(g.s.x / max(g.s.y, .01), 1.), sharp * g.detail);

  float dimmed = mix(quiet * .74, 1., smoothstep(.76, 1., quiet));
  dimmed = max(dimmed, (1. - isPhoto) * smoothstep(.2, .72, quiet));
  dimmed = max(dimmed, g.dark);
  g.s *= 1. - .5 * quiet;
  g.c = mix(g.c, uGround, dimmed);

  vColor = g.c;
  vAlpha = g.a;
  vUv = g.uv;
  vDetail = detail;
  vDetailFrom = dimmed;
  vSolid = g.solid;
  vHalf = g.s * uPitch * uDpr * .5;
  float side = g.solid > .5 ? uPitch * uDpr : max(vHalf.x, vHalf.y) * 2.;
  vPoint = ceil(side) + 2.;
  bool hidden = g.a < .004 || g.s.x < .02;
  gl_PointSize = hidden ? 0. : vPoint;
  gl_Position = hidden
    ? vec4(2., 2., 2., 1.)
    : vec4(g.p.x / uFrame.x * 2. - 1., 1. - g.p.y / uFrame.y * 2., -g.p.z / 3000., 1.);
}
`;

export const fragment = `#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uPlate;
uniform vec2 uFrame;
uniform float uDpr, uQuietness, uBite;
uniform vec3 uGround, uCamera;

in vec3 vColor;
in vec2 vUv;
in vec2 vHalf;
in float vAlpha, vDetail, vDetailFrom, vSolid, vPoint;
out vec4 color;

void main() {
  vec2 off = (gl_PointCoord - .5) * vPoint;
  vec2 cover = clamp(vHalf - abs(off) + .5, 0., 1.);
  float inside = cover.x * cover.y;
  vec3 c = vColor;
  vec2 near = off / uDpr / uCamera.x;
  if (vDetail > .001) {
    vec3 real = texture(uPlate, vUv + near / uFrame).rgb;
    {
      // Small pictures get a bit of bite, and stay made of grains up close.
      vec2 step = 1.6 / uFrame;
      vec2 here = vUv + near / uFrame;
      vec3 around = texture(uPlate, here + vec2(step.x, 0.)).rgb + texture(uPlate, here - vec2(step.x, 0.)).rgb
        + texture(uPlate, here + vec2(0., step.y)).rgb + texture(uPlate, here - vec2(0., step.y)).rgb;
      real = clamp(real + (real - around * .25) * 1.1 * uBite, 0., 1.);
      vec2 rim = abs(off) / max(vHalf, vec2(.5));
      float grain = fract(sin(dot(vUv, vec2(1269.5, 3183.1))) * 43758.5453) - .5;
      real *= 1. + uQuietness * uBite * (.05 + .06 * grain - .26 * smoothstep(.45, 1., max(rim.x, rim.y)));
    }
    c = mix(c, mix(real, uGround, vDetailFrom), vDetail);
  }
  float a = inside * vAlpha;
  if (vSolid > .5) {
    c = mix(mix(uGround, c, .3), c, inside);
    a = 1.;
  }
  if (a < .01) discard;
  color = vec4(c * a, a);
}
`;
