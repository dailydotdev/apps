import { fragment, sceneNumbers, vertex } from './material.glsl';
import type { SceneKind } from './material.glsl';

type Color = [number, number, number];
export type Box = [number, number, number, number];

export interface Palette {
  paper: Color;
  alert: Color;
  ground: Color;
}

/** The size of the picture in CSS pixels, and of one grain's cell. */
export interface Frame {
  width: number;
  height: number;
  pitch: number;
  columns: number;
  rows: number;
  count: number;
  dpr: number;
}

/** Where every grain sits in one scene, in the order of the grains. */
export interface GrainData {
  kind: SceneKind;
  box: Box;
  /** x, y, z, size. */
  place: Float32Array;
  /** Packed color, then three numbers that mean something to the scene. */
  traits: Float32Array;
  /** The sharp picture the grains are cut from. */
  plate?: HTMLCanvasElement;
}

export interface Shot {
  scene: string;
  time: number;
  cues: number[];
}

export interface DrawOptions {
  to: Shot;
  /** Left out when the grains start from wherever they were held. */
  from?: Shot;
  /** Seconds since the grains set off from the last picture. */
  mix: number;
  sweep: [number, number];
  life: number;
  /** x, y, radius and strength of the part that is in focus. */
  focus: Box;
  lens: [number, number, number];
  /** How much smaller the picture is, and the point it shrinks toward. */
  camera?: [number, number, number];
  /** 1 when there are words on the picture, 0 for the picture alone. */
  quietness?: number;
  /** 1 for a picture that shows its grains up close, 0 for one as it was made. */
  bite?: number;
}

export interface Engine {
  resize: (frame: Frame) => void;
  setScene: (name: string, data: GrainData) => void;
  hasScene: (name: string) => boolean;
  /** Forgets every scene that isn't needed soon. */
  drop: (name: string) => void;
  keepOnly: (names: string[]) => void;
  setQuiet: (map: Uint8Array, width: number, height: number) => void;
  hold: (options: DrawOptions) => void;
  draw: (options: DrawOptions) => void;
  destroy: () => void;
}

interface UploadedScene {
  kind: SceneKind;
  box: Box;
  place: WebGLTexture;
  traits: WebGLTexture;
  plate?: WebGLTexture;
}

const compile = (
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader => {
  const shader = gl.createShader(type) as WebGLShader;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed');
  }

  return shader;
};

const createProgram = (gl: WebGL2RenderingContext): WebGLProgram => {
  const program = gl.createProgram() as WebGLProgram;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
  gl.bindAttribLocation(program, 0, 'aHeld0');
  gl.bindAttribLocation(program, 1, 'aHeld1');
  gl.transformFeedbackVaryings(
    program,
    ['oHeld0', 'oHeld1'],
    gl.SEPARATE_ATTRIBS,
  );
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'Program failed');
  }

  return program;
};

const samplers = [
  'uFrom0',
  'uFrom1',
  'uTo0',
  'uTo1',
  'uQuiet',
  'uPlate',
  'uFromPlate',
  'uToPlate',
] as const;

export const dataWidth = 512;

export const createEngine = (
  canvas: HTMLCanvasElement,
  palette: Palette,
): Engine | undefined => {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });

  if (!context) {
    return undefined;
  }

  const gl = context;
  const program = createProgram(gl);
  const locations = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!locations.has(name)) {
      locations.set(name, gl.getUniformLocation(program, name));
    }

    return locations.get(name) ?? null;
  };
  const scenes = new Map<string, UploadedScene>();
  const feedback = gl.createTransformFeedback();
  const arrays = [gl.createVertexArray(), gl.createVertexArray()];
  let buffers: WebGLBuffer[][] = [];
  let live = 0;
  let frame: Frame | undefined;

  const createTexture = (filter: number) => {
    const texture = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    return texture;
  };

  const createData = (data: Float32Array) => {
    const texture = createTexture(gl.NEAREST);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA32F,
      dataWidth,
      data.length / 4 / dataWidth,
      0,
      gl.RGBA,
      gl.FLOAT,
      data,
    );

    return texture;
  };

  const createPicture = (picture: HTMLCanvasElement) => {
    const texture = createTexture(gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      picture,
    );

    return texture;
  };

  const drop = (name: string) => {
    const scene = scenes.get(name);

    if (scene) {
      gl.deleteTexture(scene.place);
      gl.deleteTexture(scene.traits);
      gl.deleteTexture(scene.plate ?? null);
      scenes.delete(name);
    }
  };

  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const empty = createTexture(gl.LINEAR);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array(4),
  );
  const quiet = createTexture(gl.LINEAR);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    1,
    1,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    new Uint8Array(1),
  );

  gl.useProgram(program);
  samplers.forEach((name, unit) => gl.uniform1i(at(name), unit));
  gl.uniform1i(at('uWidth'), dataWidth);
  gl.uniform3fv(at('uPaper'), palette.paper);
  gl.uniform3fv(at('uAlert'), palette.alert);
  gl.uniform3fv(at('uGround'), palette.ground);
  gl.clearColor(...palette.ground, 1);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);

  const bind = (unit: number, texture: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  };

  const setShot = (side: 'From' | 'To', shot: Shot, scene: UploadedScene) => {
    const unit = side === 'From' ? 0 : 2;
    const [a = 0, b = 0, c = 0, d = 0] = shot.cues;

    bind(unit, scene.place);
    bind(unit + 1, scene.traits);
    bind(side === 'From' ? 6 : 7, scene.plate ?? empty);
    gl.uniform1i(at(`u${side}Scene`), sceneNumbers[scene.kind]);
    gl.uniform1f(at(`u${side}Time`), shot.time);
    gl.uniform4f(at(`u${side}Cue`), a, b, c, d);
    gl.uniform4f(at(`u${side}Box`), ...scene.box);
  };

  /** Everything the shader needs for one frame. False while it isn't ready. */
  const prepare = (options: DrawOptions): boolean => {
    const to = scenes.get(options.to.scene);

    if (!frame || !to) {
      return false;
    }

    const from = options.from && scenes.get(options.from.scene);
    gl.useProgram(program);
    setShot('To', options.to, to);

    if (options.from && from) {
      setShot('From', options.from, from);
    } else {
      bind(0, to.place);
      bind(1, to.traits);
      bind(6, empty);
    }

    bind(4, quiet);
    // The sharp picture that was there stays until its grains set off.
    const sharp = from && options.mix < 0.4 ? from : to;
    bind(5, sharp.plate ?? empty);
    gl.uniform1i(at('uFromHeld'), from ? 0 : 1);
    gl.uniform1f(at('uMix'), options.mix);
    gl.uniform1f(at('uLife'), options.life);
    gl.uniform2f(at('uSweep'), ...options.sweep);
    gl.uniform4f(at('uFocus'), ...options.focus);
    gl.uniform3f(at('uLens'), ...options.lens);
    gl.uniform3f(at('uCamera'), ...(options.camera ?? [1, 0, 0]));
    gl.uniform1f(at('uQuietness'), options.quietness ?? 1);
    gl.uniform1f(at('uBite'), options.bite ?? 1);

    return true;
  };

  return {
    resize: (next) => {
      frame = next;
      Object.assign(canvas, {
        width: Math.round(next.width * next.dpr),
        height: Math.round(next.height * next.dpr),
      });
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      gl.uniform2f(at('uFrame'), next.width, next.height);
      gl.uniform1f(at('uPitch'), next.pitch);
      gl.uniform1f(at('uDpr'), next.dpr);

      // The very first picture is made out of dust.
      const { count } = next;
      const dust = [new Float32Array(count * 4), new Float32Array(count * 4)];
      for (let grain = 0; grain < count; grain += 1) {
        dust[0].set(
          [
            Math.random() * next.width,
            next.height * (0.4 + (Math.random() + Math.random() - 1) * 0.42),
            0,
            0.4,
          ],
          grain * 4,
        );
        dust[1].set(
          [...palette.ground.map((part) => part + 0.05), 1],
          grain * 4,
        );
      }

      buffers.flat().forEach((buffer) => gl.deleteBuffer(buffer));
      buffers = arrays.map((array) => {
        gl.bindVertexArray(array);

        return [0, 1].map((location) => {
          const buffer = gl.createBuffer() as WebGLBuffer;
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(gl.ARRAY_BUFFER, dust[location], gl.DYNAMIC_COPY);
          gl.enableVertexAttribArray(location);
          gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 0, 0);

          return buffer;
        });
      });
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      scenes.forEach((_, name) => drop(name));
    },
    setScene: (name, { kind, box, place, traits, plate }) => {
      const uploaded: UploadedScene = {
        kind,
        box,
        place: createData(place),
        traits: createData(traits),
      };

      if (plate) {
        uploaded.plate = createPicture(plate);
      }
      scenes.set(name, uploaded);
    },
    hasScene: (name) => scenes.has(name),
    drop,
    keepOnly: (names) =>
      Array.from(scenes.keys())
        .filter((name) => !names.includes(name))
        .forEach(drop),
    setQuiet: (map, width, height) => {
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, quiet);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.R8,
        width,
        height,
        0,
        gl.RED,
        gl.UNSIGNED_BYTE,
        map,
      );
    },
    /** Remembers where every grain is right now, to set off from there. */
    hold: (options) => {
      if (!prepare(options) || !frame) {
        return;
      }

      const next = 1 - live;
      gl.bindVertexArray(arrays[live]);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback);
      buffers[next].forEach((buffer, index) =>
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, index, buffer),
      );
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, frame.count);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      [0, 1].forEach((index) =>
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, index, null),
      );
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.bindVertexArray(null);
      live = next;
    },
    draw: (options) => {
      // eslint-disable-next-line no-bitwise
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      if (!prepare(options) || !frame) {
        return;
      }

      gl.bindVertexArray(arrays[live]);
      gl.drawArrays(gl.POINTS, 0, frame.count);
      gl.bindVertexArray(null);
    },
    destroy: () => {
      // A canvas has one context for life, and a hot reload needs it again.
      window.setTimeout(() => {
        if (!canvas.isConnected) {
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
      });
    },
  };
};
