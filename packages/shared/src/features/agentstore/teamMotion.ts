import type { TeamRig } from './teamRigs';
import { teamPhoneRig, teamRig } from './teamRigs';

const FRAME_MS = 1000 / 33;
const POINTER_SECONDS = 2.5;
/** Between two looks at the buttons. */
const LOOK_UP_SECONDS = 9;
/** Room around the picture, so a swinging feather isn't cut. */
const MARGIN_X = 0.02;
const MARGIN_Y = 0.05;

const vertexShader = `
attribute vec2 corner;
varying vec2 point;
uniform vec2 size;
uniform vec2 margin;
void main() {
  point = corner * (size + 2. * margin) - margin;
  gl_Position = vec4(corner.x * 2. - 1., 1. - corner.y * 2., 0., 1.);
}`;

// For every pixel, finds the place in the picture that has moved there
const getFragmentShader = ({ agents, eyes, tips }: TeamRig): string => `
precision highp float;
varying vec2 point;
uniform sampler2D picture;
uniform vec2 size;
uniform vec4 agentArea[${agents.length}];
uniform vec4 agentPose[${agents.length}];
uniform vec4 tipAxis[${tips.length}];
uniform vec4 tipPose[${tips.length}];
uniform vec4 eyeArea[${eyes.length}];
uniform vec4 eyePose[${eyes.length}];

void main() {
  vec2 p = point;

  // Breathing and leaning, more the higher above the floor
  vec2 moved = vec2(0.);
  float total = 1e-5;
  for (int i = 0; i < ${agents.length}; i++) {
    vec2 q = (p - agentArea[i].xy) / agentArea[i].zw;
    float weight = exp(-dot(q, q));
    float up = clamp((agentPose[i].x - p.y) / agentPose[i].y, 0., 1.15);
    moved += weight * vec2(agentPose[i].w * up * up, agentPose[i].z * up);
    total += weight;
  }
  p -= moved / total;

  for (int i = 0; i < ${tips.length}; i++) {
    vec2 axis = tipAxis[i].zw - tipAxis[i].xy;
    float len = length(axis);
    axis /= len;
    vec2 q = p - tipAxis[i].xy;
    float along = dot(q, axis) / len;
    float away = abs(q.x * axis.y - q.y * axis.x);
    float weight = smoothstep(0., 1., along)
      * (1. - smoothstep(tipPose[i].x, tipPose[i].y, away))
      * (1. - smoothstep(1.2, 1.5, along));
    float angle = -tipPose[i].z * weight;
    float c = cos(angle);
    float s = sin(angle);
    p = tipAxis[i].xy + vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  }

  // Looking around, and lids that close by squeezing the eye
  for (int i = 0; i < ${eyes.length}; i++) {
    vec2 radius = eyeArea[i].zw;
    vec2 u = p - eyeArea[i].xy;
    float r = length(u / radius);
    if (r < 2.3) {
      u -= eyePose[i].yz * (1. - smoothstep(1.05, 2.2, r));
      float open = mix(
        1.,
        eyePose[i].x,
        1. - smoothstep(1.05, 1.6, abs(u.x) / radius.x)
      );
      float y = abs(u.y);
      float edge = radius.y * 1.75;
      if (y < edge) {
        float lid = radius.y * open;
        y = y < lid
          ? y / open
          : radius.y + (y - lid) * (edge - radius.y) / (edge - lid);
        u.y = u.y < 0. ? -y : y;
      }
      p = eyeArea[i].xy + u;
      break;
    }
  }

  vec2 uv = p / size;
  bool isOutside = uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.;
  gl_FragColor = isOutside ? vec4(0.) : texture2D(picture, uv);
}`;

const smoothstep = (from: number, to: number, value: number): number => {
  const x = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

/** Always the same number for the same seed, from 0 to 1. */
const random = (seed: number): number => {
  const x = Math.sin(seed * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const getBlink = (seconds: number): number => {
  if (seconds < 0 || seconds > 0.26) {
    return 0;
  }
  if (seconds < 0.08) {
    return seconds / 0.08;
  }
  return seconds < 0.12 ? 1 : 1 - (seconds - 0.12) / 0.14;
};

const getEyeOpening = (time: number, agent: number): number => {
  const every = 3.6 + 2.6 * random(agent + 1);
  const shifted = time + random(agent + 9) * every;
  const round = Math.floor(shifted / every);
  const seconds = shifted - round * every - 0.3 * random(round + agent * 7);
  const isDouble = random(round * 3 + agent) > 0.75;
  const closed = Math.max(
    getBlink(seconds),
    isDouble ? getBlink(seconds - 0.34) : 0,
  );

  return 1 - 0.84 * closed;
};

const getPose = (time: number, agent: number, strength: number) => {
  const phase = random(agent + 3) * 2 * Math.PI;
  const breath =
    0.5 + 0.5 * Math.sin(time * (1.35 + 0.35 * random(agent + 5)) + phase);

  // All of them look up at the buttons, one after the other
  const sinceLook = time - 1.2 - agent * 0.1;
  const look = sinceLook % LOOK_UP_SECONDS;
  const lookUp =
    sinceLook < 0
      ? 0
      : smoothstep(0, 0.35, look) * (1 - smoothstep(1.9, 2.4, look));

  // In between, each looks aside every now and then
  const every = 2.7 + random(agent + 13);
  const turn = (time + random(agent + 17) * every) / every;
  const round = Math.floor(turn);
  const getSide = (n: number): number =>
    random(n * 5 + agent * 3) < 0.45 ? 0 : random(n + agent * 11) * 2 - 1;
  const side =
    getSide(round - 1) +
    (getSide(round) - getSide(round - 1)) * smoothstep(0, 0.12, turn - round);

  return {
    rise: -strength * (3.4 * breath + 3 * lookUp),
    lean: strength * 3.2 * Math.sin(time * 0.55 + phase * 1.7),
    eyeX: strength * 4.5 * side * (1 - lookUp),
    eyeY: strength * -5.5 * lookUp,
  };
};

const createShader = (
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader => {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};

const createProgram = (
  gl: WebGLRenderingContext,
  rig: TeamRig,
): WebGLProgram | null => {
  const program = gl.createProgram()!;
  gl.attachShader(program, createShader(gl, gl.VERTEX_SHADER, vertexShader));
  gl.attachShader(
    program,
    createShader(gl, gl.FRAGMENT_SHADER, getFragmentShader(rig)),
  );
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
};

/**
 * Brings the picture of the Agents to life: a canvas on top of it draws the
 * same pixels, slightly moved. Without WebGL the picture just stays as it is.
 */
export const startTeamMotion = (image: HTMLImageElement): (() => void) => {
  const host = image.parentElement;
  if (!host || !window.WebGLRenderingContext) {
    return () => {};
  }

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) {
    return () => {};
  }

  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'absolute', pointerEvents: 'none' });

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  let rig: TeamRig | undefined;
  let program: WebGLProgram | null = null;
  let scale = 1;
  let frame = 0;
  let startedAt = 0;
  let drawnAt = 0;
  let time = 0;
  let isVisible = true;
  let pointer = { x: 0, y: 0, time: -POINTER_SECONDS };
  let follow = 0;

  const setVectors = (name: string, values: number[]): void =>
    gl.uniform4fv(gl.getUniformLocation(program!, name), values);

  /** Where the picture itself is, inside the box of its element. */
  const getPictureBox = ({ width, height }: TeamRig) => {
    const box = image.getBoundingClientRect();
    return {
      left: box.left + (box.width - width * scale) / 2,
      top: box.top + (box.height - height * scale) / 2,
    };
  };

  const place = (): void => {
    if (!rig) {
      return;
    }
    const box = image.getBoundingClientRect();
    const hostBox = host.getBoundingClientRect();
    scale = Math.min(box.width / rig.width, box.height / rig.height);
    if (!scale) {
      return;
    }
    const { left, top } = getPictureBox(rig);
    const width = rig.width * (1 + 2 * MARGIN_X) * scale;
    const height = rig.height * (1 + 2 * MARGIN_Y) * scale;
    // No sharper than the picture is
    const density = Math.min(window.devicePixelRatio || 1, 1.25 / scale);

    Object.assign(canvas.style, {
      left: `${left - hostBox.left - rig.width * MARGIN_X * scale}px`,
      top: `${top - hostBox.top - rig.height * MARGIN_Y * scale}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const draw = (): void => {
    if (!rig) {
      return;
    }
    const { agents, eyes, tips, strength } = rig;
    const poses = agents.map((_, index) => getPose(time, index, strength));
    const isFollowing = time - pointer.time < POINTER_SECONDS;
    follow += ((isFollowing ? 1 : 0) - follow) * 0.08;
    const box = getPictureBox(rig);

    setVectors(
      'agentPose',
      agents.flatMap(({ floor, height }, index) => [
        floor,
        height,
        poses[index].rise,
        poses[index].lean,
      ]),
    );
    setVectors(
      'tipPose',
      tips.flatMap(({ reach, degrees, speed }, index) => {
        const swing =
          Math.sin(time * speed + index * 2) +
          0.35 * Math.sin(time * speed * 2.3 + index);
        return [...reach, (degrees * Math.PI * swing) / 180, 0];
      }),
    );
    setVectors(
      'eyePose',
      eyes.flatMap(({ area: [x, y], agent }) => {
        const { eyeX, eyeY } = poses[agent];
        const toX = (pointer.x - box.left) / scale - x;
        const toY = (pointer.y - box.top) / scale - y;
        const distance = Math.hypot(toX, toY) || 1;
        const reach = (Math.min(1, distance / 160) * 5.5 * strength) / distance;

        return [
          getEyeOpening(time, agent),
          eyeX + (toX * reach - eyeX) * follow,
          eyeY + (toY * reach - eyeY) * follow,
          0,
        ];
      }),
    );
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  /** The picture changes with the width of the screen, and the rig with it. */
  const load = (): void => {
    const nextRig =
      image.naturalWidth === teamRig.width ? teamRig : teamPhoneRig;
    if (nextRig !== rig) {
      gl.deleteProgram(program);
      program = createProgram(gl, nextRig);
      if (!program) {
        return;
      }
      rig = nextRig;
      gl.useProgram(program);
      const corner = gl.getAttribLocation(program, 'corner');
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image,
      );
      gl.uniform2f(
        gl.getUniformLocation(program, 'size'),
        rig.width,
        rig.height,
      );
      gl.uniform2f(
        gl.getUniformLocation(program, 'margin'),
        rig.width * MARGIN_X,
        rig.height * MARGIN_Y,
      );
      setVectors(
        'agentArea',
        rig.agents.flatMap(({ area }) => area),
      );
      setVectors(
        'eyeArea',
        rig.eyes.flatMap(({ area }) => area),
      );
      setVectors(
        'tipAxis',
        rig.tips.flatMap(({ axis }) => axis),
      );
    }
    place();
    draw();
    host.append(canvas);
    Object.assign(image.style, { opacity: '0' });
  };

  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick);
    if (!isVisible || now - drawnAt < FRAME_MS) {
      return;
    }
    startedAt = startedAt || now;
    drawnAt = now;
    time = (now - startedAt) / 1000;
    draw();
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') {
      pointer = { x: event.clientX, y: event.clientY, time };
    }
  };

  const resizeObserver = new ResizeObserver(() => {
    place();
    draw();
  });
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting;
  });

  const stop = (): void => {
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    image.removeEventListener('load', load);
    window.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('webglcontextlost', stop);
    canvas.remove();
    image.style.removeProperty('opacity');
  };

  if (image.complete && image.naturalWidth) {
    load();
  }
  image.addEventListener('load', load);
  resizeObserver.observe(host);
  visibilityObserver.observe(host);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('webglcontextlost', stop);
  frame = requestAnimationFrame(tick);

  return () => {
    stop();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
};
