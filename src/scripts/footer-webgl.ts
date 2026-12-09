import {
  type CancellablePromise,
  clamp,
  easePower1InOut,
  easePower3Out,
  lerp,
  reducedMotion,
  tween,
} from "./utils";

const HAND_SOURCE_TEXT = `// FooterCodeHands - raymarched ASCII SDF hands
export class FooterCodeHands {
  private renderer;
  private quad;
  private shapeMaterial;
  private typeMaterial;
  private shapeTarget;
  private glyphCanvas;
  private glyphs;
  private letters;
  private cell = { x: 0, y: 0 };
  private grid = { x: 1, y: 1 };
  private reach = 0;
  private near = 0;
  constructor(host) {
    this.renderer = { domElement: host, antialias: false, alpha: true };
    const box = host.getBoundingClientRect();
    const pixels = Math.min(window.devicePixelRatio || 1, 2);
    const small = box.width < 760;
    const scale = Math.round(box.height * pixels);
    const rows = Math.ceil((box.height * pixels) / Math.max(1, this.cell.y));
    const columns = Math.ceil((box.width * pixels) / Math.max(1, this.cell.x));
    this.typeMaterial = {
      uniforms: {
        shape: { value: this.shapeTarget },
        letters: { value: this.letters },
        glyphs: { value: this.glyphs },
        grid: { value: [columns, rows] },
        cell: { value: [this.cell.x, this.cell.y] },
        view: { value: [1, 1] },
        pointer: { value: [0, 0, 0] },
        shadow: { value: srgb(0x00684a) },
        colour: { value: srgb(0x34c797) },
        paper: { value: srgb(0xfaf5ec) },
        hot: { value: srgb(0xff9ec4) },
        accent: { value: srgb(0x8f7a55) },
        ink: { value: srgb(0x1d2b25) },
      },
      vertexShader: vertex,
      fragmentShader: shader,
    };
    this.resize();
    document.fonts?.ready.then(() => this.drawGlyphs());
  }
  private drawGlyphs() {
    const { x, y } = this.cell;
    if (!x || !y) return;
    this.glyphCanvas.width = x * 16;
    this.glyphCanvas.height = y * 6;
    const ctx = this.glyphCanvas.getContext("2d");
    ctx.font = "600 " + Math.round(y * 0.84) + "px monospace";
  }
  pose(t, breath) {
    const away = (1 - this.reach) * 5; // The one on the left hangs limp until scroll settles
    const { capsuleA, capsuleB } = this.shapeMaterial.uniforms;
    const right = handCapsules({
      drop: -0.3 + breath(0.7, 0) * 0.025,
      slope: 0.26,
      tilt: 0.55,
      curl: [0.24 + breath(0.9, 0) * 0.02, 0.46 + breath(0.9, 1) * 0.02, 0.58 + breath(0.9, 2) * 0.02, 0.68],
      tip: [-0.12 - away, -0.58 + breath(0.7, 0) * 0.02],
    });
    const left = handCapsules({
      drop: -0.08 + breath(0.6, 2) * 0.02,
      slope: 0.04,
      tilt: 0.55,
      curl: [0.02 + breath(0.8, 3) * 0.015, 0.62 + breath(0.8, 4) * 0.02, 0.8 + breath(0.8, 5) * 0.02, 0.9],
      tip: [-0.12 - away, -0.42 + breath(0.6, 2) * 0.02],
    });
    return [right, left].map(([a, ra, b, rb]) => ({ axis: unit(cross(a, b)), along: dot(a, b), r: mix(ra, rb, 0.5) }));
  }
  render(delta) {
    const smooth = 1 - Math.pow(0.001, delta / 0.5);
    this.quad.material = this.typeMaterial;
    this.renderer.setRenderTarget(null);
    const type = this.typeMaterial.uniforms;
    const changed = (type.cell.value[0] !== this.cell.x || type.cell.value[1] !== this.cell.y);
    if (changed) this.drawGlyphs();
  }
}
precision highp float;
uniform vec4 capsuleA[42];
uniform vec4 capsuleB[42];
float capsule(vec3 p, vec4 a, vec4 b) {
  vec3 pa = p - a.xyz, ba = b.xyz - a.xyz;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(a.w, b.w, h);
}
float smoothUnion(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.012, -0.012);
  return normalize(e.xyy * scene(p + e.xyy) + e.yyx * scene(p + e.yyx) + e.yxy * scene(p + e.yxy) + e.xxx * scene(p + e.xxx));
}`.replace(/[^!-~]/g, "");

const HAND_FINGERS = [
  { across: 0.36, length: 1.0, radius: 0.122, fan: 0.16 },
  { across: 0.12, length: 1.12, radius: 0.128, fan: 0.05 },
  { across: -0.12, length: 1.04, radius: 0.122, fan: -0.06 },
  { across: -0.35, length: 0.8, radius: 0.104, fan: -0.18 },
];

type Vec3 = [number, number, number];
type Segment = [Vec3, number, Vec3, number];

const vAdd = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const vCross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const vDot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vUnit = (a: Vec3): Vec3 => {
  const m = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / m, a[1] / m, a[2] / m];
};
const vTurn = (v: Vec3, axis: Vec3, ang: number): Vec3 => {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const k = vDot(axis, v) * (1 - c);
  const cr = vCross(axis, v);
  return [
    v[0] * c + cr[0] * s + axis[0] * k,
    v[1] * c + cr[1] * s + axis[1] * k,
    v[2] * c + cr[2] * s + axis[2] * k,
  ];
};

function buildCodeHand(cfg: {
  drop: number;
  slope: number;
  tilt: number;
  curl: number[];
  tip: [number, number];
}): Segment[] {
  const forward: Vec3 = [Math.cos(cfg.drop), Math.sin(cfg.drop), 0];
  const rightRaw: Vec3 = [-forward[1], forward[0], 0];
  const across = vUnit(
    vAdd([rightRaw[0] * Math.cos(cfg.tilt), rightRaw[1] * Math.cos(cfg.tilt), 0], [
      0,
      0,
      Math.sin(cfg.tilt),
    ])
  );
  const up = vCross(forward, across);
  const root: Vec3 = [0, 0, 0];
  const segs: Segment[] = [];

  const backDir: Vec3 = [-Math.cos(cfg.slope), -Math.sin(cfg.slope), 0];
  const forearm = vAdd(root, backDir, 2.1);
  segs.push([root, 0.29, forearm, 0.43], [forearm, 0.43, vAdd(forearm, backDir, 7.0), 0.5]);

  const knuckles = HAND_FINGERS.map((f) =>
    vAdd(vAdd(root, forward, 0.98 - Math.abs(f.across) * 0.25), across, f.across)
  );
  knuckles.forEach((kn, i) =>
    segs.push([vAdd(root, across, HAND_FINGERS[i].across * 0.55), 0.23, kn, 0.15])
  );

  let indexTip: Vec3 = root;
  HAND_FINGERS.forEach((f, i) => {
    let base = knuckles[i];
    let dir = vTurn(forward, up, -f.fan);
    const curlAxis = vUnit(vCross(up, dir));
    [0.46, 0.31, 0.23].forEach((frac, j) => {
      dir = vTurn(dir, curlAxis, cfg.curl[i]);
      const tip = vAdd(base, dir, f.length * frac);
      segs.push([base, f.radius * (1 - j * 0.11), tip, f.radius * (0.89 - j * 0.11)]);
      base = tip;
    });
    if (i === 0) indexTip = base;
  });

  let thumbBase = vAdd(vAdd(root, across, 0.34), forward, 0.18);
  let thumbDir = vUnit(
    vAdd(vAdd([forward[0] * 0.9, forward[1] * 0.9, forward[2] * 0.9], across, 0.42), up, -0.3)
  );
  const thumbAxis = vUnit(vCross(across, thumbDir));
  [0.48, 0.36, 0.28].forEach((len, j) => {
    const tip = vAdd(thumbBase, thumbDir, len);
    segs.push([thumbBase, 0.16 - j * 0.02, tip, 0.14 - j * 0.02]);
    thumbBase = tip;
    thumbDir = vTurn(thumbDir, thumbAxis, -0.35);
  });

  const shift: Vec3 = [cfg.tip[0] - indexTip[0], cfg.tip[1] - indexTip[1], -indexTip[2]];
  return segs.map(([a, ra, b, rb]) => [vAdd(a, shift), ra, vAdd(b, shift), rb]);
}

interface GLProg {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

interface RenderTarget {
  tex: WebGLTexture | null;
  fbo: WebGLFramebuffer | null;
  w: number;
  h: number;
}

function createGlHelpers(gl: WebGL2RenderingContext) {
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || "shader err");
    }
    return sh;
  };
  const makeProg = (vs: string, fs: string): GLProg => {
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p) || "link err");
    }
    const u: Record<string, WebGLUniformLocation | null> = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      if (info) {
        const base = info.name.replace(/\[0\]$/, "");
        u[base] = gl.getUniformLocation(p, info.name);
      }
    }
    return { p, u };
  };
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const runPass = (
    prog: GLProg,
    target: WebGLFramebuffer | null,
    w: number,
    h: number,
    bindFn: (u: Record<string, WebGLUniformLocation | null>) => void
  ) => {
    gl.useProgram(prog.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, w, h);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    const loc = gl.getAttribLocation(prog.p, "position");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    bindFn(prog.u);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  return { makeProg, runPass };
}

export class FooterCodeHands {
  private canvas: HTMLCanvasElement;
  public reach: number;
  private time = 0;
  private near = 0;
  private nearTarget = 0;
  private ptr = { x: 0, y: 0 };
  private cell = { x: 0, y: 0 };
  private grid = { x: 1, y: 1 };
  private capA = new Float32Array(42 * 4);
  private capB = new Float32Array(42 * 4);
  private gl!: WebGL2RenderingContext;
  private gh!: ReturnType<typeof createGlHelpers>;
  private shapeProg!: GLProg;
  private typeProg!: GLProg;
  private shapeTex!: WebGLTexture | null;
  private shapeFbo!: WebGLFramebuffer | null;
  private glyphCanvas!: HTMLCanvasElement;
  private glyphTex!: WebGLTexture | null;
  private letterTex!: WebGLTexture | null;
  private view: [number, number] = [1, 1];
  public useGL: boolean;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.reach = reducedMotion ? 1 : 0;
    this.useGL = this.initGL();
    if (this.useGL) {
      this.resize();
      document.fonts?.ready.then(() => this.drawGlyphs());
    }
  }

  private initGL(): boolean {
    const gl = this.canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
    });
    if (!gl) return false;
    this.gl = gl;
    try {
      this.gh = createGlHelpers(gl);
      const vs = `#version 300 es
        in vec2 position;
        out vec2 vUv;
        void main() {
          vUv = 0.5 + position * 0.5;
          gl_Position = vec4(position, 0.0, 1.0);
        }`;

      this.shapeProg = this.gh.makeProg(
        vs,
        `#version 300 es
        precision highp float;
        uniform vec4 capsuleA[42];
        uniform vec4 capsuleB[42];
        uniform vec2 view;
        in vec2 vUv;
        out vec4 fragColor;

        float capsule(vec3 p, vec4 a, vec4 b) {
          vec3 pa = p - a.xyz;
          vec3 ba = b.xyz - a.xyz;
          float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
          return length(pa - ba * h) - mix(a.w, b.w, h);
        }
        float smoothUnion(float a, float b, float k) {
          float h = max(k - abs(a - b), 0.0) / k;
          return min(a, b) - h * h * k * 0.25;
        }
        float scene(vec3 p) {
          float palm = 1e3;
          float fingers = 1e3;
          if (p.x < 0.0) {
            for (int i = 0; i < 6; i++) palm = smoothUnion(palm, capsule(p, capsuleA[i], capsuleB[i]), 0.2);
            for (int i = 6; i < 21; i++) fingers = min(fingers, capsule(p, capsuleA[i], capsuleB[i]));
          } else {
            for (int i = 21; i < 27; i++) palm = smoothUnion(palm, capsule(p, capsuleA[i], capsuleB[i]), 0.2);
            for (int i = 27; i < 42; i++) fingers = min(fingers, capsule(p, capsuleA[i], capsuleB[i]));
          }
          return smoothUnion(palm, fingers, 0.09);
        }
        vec3 normalAt(vec3 p) {
          vec2 e = vec2(0.012, -0.012);
          return normalize(e.xyy * scene(p + e.xyy) + e.yyx * scene(p + e.yyx) + e.yxy * scene(p + e.yxy) + e.xxx * scene(p + e.xxx));
        }
        void main() {
          vec3 p = vec3((vUv - 0.5) * view, 3.0);
          for (int i = 0; i < 32; i++) {
            float d = scene(p);
            if (d < 0.004) {
              vec3 n = normalAt(p);
              float light = max(dot(n, normalize(vec3(-0.15, 0.35, 0.92))), 0.0) * smoothstep(0.0, 0.3, n.z);
              light *= mix(0.5, 1.0, smoothstep(-0.7, 0.25, p.z));
              fragColor = vec4(0.1 + 0.9 * light, 1.0, 0.0, 1.0);
              return;
            }
            p.z -= d;
            if (p.z < -3.0) break;
          }
          fragColor = vec4(0.0);
        }`
      );

      this.typeProg = this.gh.makeProg(
        vs,
        `#version 300 es
        precision highp float;
        uniform sampler2D shape;
        uniform sampler2D glyphs;
        uniform sampler2D letters;
        uniform vec2 grid;
        uniform vec2 cell;
        uniform vec2 glyphGrid;
        uniform vec2 letterGrid;
        uniform float roll;
        uniform vec3 pointer;
        uniform vec3 shadow;
        uniform vec3 colour;
        uniform vec3 paper;
        uniform vec3 hot;
        out vec4 fragColor;

        void main() {
          vec2 at = gl_FragCoord.xy / cell;
          vec2 id = floor(at);
          vec4 lit = texture(shape, (id + 0.5) / grid);
          if (lit.g < 0.5) {
            fragColor = vec4(0.0);
            return;
          }
          float letter = floor(texture(letters, (id - vec2(0.0, roll) + 0.5) / letterGrid).r * 255.0 + 0.5);
          vec2 place = vec2(mod(letter, glyphGrid.x), floor(letter / glyphGrid.x));
          vec2 inside = fract(at);
          float ink = texture(glyphs, (place + vec2(inside.x, 1.0 - inside.y)) / glyphGrid).a;
          float near = pointer.z * (1.0 - smoothstep(0.0, 1.0, distance((id + 0.5) * cell, pointer.xy) / (grid.y * cell.y * 0.32)));
          float shade = smoothstep(0.10, 0.95, lit.r);
          float alpha = ink * max(mix(0.09, 1.0, pow(shade, 1.15)), near * 0.95);
          vec3 baseCol = mix(shadow, colour, smoothstep(0.08, 0.65, lit.r));
          vec3 litCol = mix(baseCol, paper, smoothstep(0.68, 0.98, lit.r) * 0.6);
          vec3 finalCol = mix(litCol, hot, smoothstep(0.32, 0.78, near));
          fragColor = vec4(finalCol * alpha, alpha);
        }`
      );

      this.shapeTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.shapeTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.shapeFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shapeFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shapeTex, 0);

      this.glyphCanvas = document.createElement("canvas");
      this.glyphTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.glyphTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const lw = 256;
      const lh = 128;
      const lData = new Uint8Array(lw * lh);
      for (let i = 0; i < lData.length; i++) {
        lData[i] = Math.max(0, Math.min(94, HAND_SOURCE_TEXT.charCodeAt(i % HAND_SOURCE_TEXT.length) - 32));
      }
      this.letterTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.letterTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, lw, lh, 0, gl.RED, gl.UNSIGNED_BYTE, lData);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);

      this.view = [1, 1];
      return true;
    } catch {
      return false;
    }
  }

  resize(): void {
    if (!this.useGL) return;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const mobile = w < 760;
    const cell = {
      x: Math.max(5, Math.round((mobile ? 5.5 : 7.5) * dpr)),
      y: Math.max(8, Math.round((mobile ? 9 : 12.5) * dpr)),
    };
    const cellChanged = cell.x !== this.cell.x || cell.y !== this.cell.y;
    this.cell = cell;

    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));

    const gw = Math.max(1, Math.ceil((w * dpr) / cell.x));
    const gh = Math.max(1, Math.ceil((h * dpr) / cell.y));
    this.grid = { x: gw, y: gh };

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.shapeTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const p = Math.min(w / (mobile ? 3.3 : 6.1), h / 2.5);
    this.view = [(gw * cell.x) / dpr / p, (gh * cell.y) / dpr / p];
    if (cellChanged) this.drawGlyphs();
  }

  private drawGlyphs(): void {
    if (!this.useGL || !this.cell.x) return;
    const { x: cw, y: ch } = this.cell;
    this.glyphCanvas.width = cw * 16;
    this.glyphCanvas.height = ch * 6;
    const ctx = this.glyphCanvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, this.glyphCanvas.width, this.glyphCanvas.height);
    ctx.font = `600 ${Math.round(ch * 0.84)}px "JetBrains Mono", ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    for (let r = 0; r < 95; r++) {
      ctx.fillText(String.fromCharCode(32 + r), ((r % 16) + 0.5) * cw, (Math.floor(r / 16) + 0.5) * ch);
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.glyphTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.glyphCanvas);
  }

  pointAt(clientX: number | null, clientY?: number): void {
    if (clientX === null || clientY === undefined) {
      this.nearTarget = 0;
      return;
    }
    this.nearTarget = 1;
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const sx = this.canvas.width / r.width;
    this.ptr.x = (clientX - r.left) * sx;
    this.ptr.y = (r.bottom - clientY) * sx;
  }

  private pose(): void {
    const t = this.time;
    const s = (freq: number, ph: number) => Math.sin(t * freq + ph);
    const pull = (1 - this.reach) * 5;
    const handR = buildCodeHand({
      drop: -0.3 + s(0.7, 0) * 0.025,
      slope: 0.26,
      tilt: 0.55,
      curl: [0.24 + s(0.9, 0) * 0.02, 0.46 + s(0.9, 1) * 0.02, 0.58 + s(0.9, 2) * 0.02, 0.68],
      tip: [-0.12 - pull, -0.58 + s(0.7, 0) * 0.02],
    });
    const handL = buildCodeHand({
      drop: -0.08 + s(0.6, 2) * 0.02,
      slope: 0.04,
      tilt: 0.55,
      curl: [0.02 + s(0.8, 3) * 0.015, 0.62 + s(0.8, 4) * 0.02, 0.8 + s(0.8, 5) * 0.02, 0.9],
      tip: [-0.12 - pull, -0.42 + s(0.6, 2) * 0.02],
    });
    [handR, handL].forEach((hand, hIdx) => {
      const sign = hIdx === 0 ? 1 : -1;
      hand.forEach(([a, ra, b, rb], cIdx) => {
        const off = (hIdx * 21 + cIdx) * 4;
        this.capA[off] = a[0] * sign;
        this.capA[off + 1] = a[1];
        this.capA[off + 2] = a[2];
        this.capA[off + 3] = ra;
        this.capB[off] = b[0] * sign;
        this.capB[off + 1] = b[1];
        this.capB[off + 2] = b[2];
        this.capB[off + 3] = rb;
      });
    });
  }

  frame(dt: number): void {
    if (!this.useGL || !this.canvas.width || !this.canvas.height) return;
    this.time += dt;
    this.near += (this.nearTarget - this.near) * (1 - Math.pow(0.001, dt / 0.5));
    this.pose();

    const gl = this.gl;
    gl.disable(gl.BLEND);
    this.gh.runPass(this.shapeProg, this.shapeFbo, this.grid.x, this.grid.y, (u) => {
      gl.uniform4fv(u.capsuleA, this.capA);
      gl.uniform4fv(u.capsuleB, this.capB);
      gl.uniform2f(u.view, this.view[0], this.view[1]);
    });

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.gh.runPass(this.typeProg, null, this.canvas.width, this.canvas.height, (u) => {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.shapeTex);
      gl.uniform1i(u.shape, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.glyphTex);
      gl.uniform1i(u.glyphs, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.letterTex);
      gl.uniform1i(u.letters, 2);
      gl.uniform2f(u.grid, this.grid.x, this.grid.y);
      gl.uniform2f(u.cell, this.cell.x, this.cell.y);
      gl.uniform2f(u.glyphGrid, 16, 6);
      gl.uniform2f(u.letterGrid, 256, 128);
      gl.uniform1f(u.roll, Math.floor(this.time * 2));
      gl.uniform3f(u.pointer, this.ptr.x, this.ptr.y, this.near);
      gl.uniform3f(u.shadow, 0 / 255, 104 / 255, 74 / 255);
      gl.uniform3f(u.colour, 52 / 255, 199 / 255, 151 / 255);
      gl.uniform3f(u.paper, 250 / 255, 245 / 255, 236 / 255);
      gl.uniform3f(u.hot, 255 / 255, 158 / 255, 196 / 255);
    });
    gl.disable(gl.BLEND);
  }
}

export class FooterFluidField {
  private canvas: HTMLCanvasElement;
  private dpr = 1;
  private pointer = { x: 0.5, y: 0.5 };
  private smoothPointer = { x: 0.5, y: 0.5 };
  private lastPointer = { x: 0.5, y: 0.5 };
  private hasPointer = false;
  private maskCanvas: HTMLCanvasElement;
  private maskAllocated = { w: 0, h: 0 };
  private gl!: WebGL2RenderingContext;
  private gh!: ReturnType<typeof createGlHelpers>;
  private progs!: Record<"advect" | "div" | "press" | "proj" | "force" | "comp", GLProg>;
  private vel!: [RenderTarget, RenderTarget];
  private prs!: [RenderTarget, RenderTarget];
  private div!: RenderTarget;
  private maskTex!: WebGLTexture | null;
  private fboSize: [number, number] = [8, 8];
  private px: [number, number] = [1 / 8, 1 / 8];
  private forceScale: [number, number] = [0.06, 0.12];
  public useGL: boolean;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.maskCanvas = document.createElement("canvas");
    this.useGL = this.initGL();
  }

  private initGL(): boolean {
    const gl = this.canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
    });
    if (!gl) return false;
    const ext = gl.getExtension("EXT_color_buffer_float");
    if (!ext) return false;
    this.gl = gl;

    try {
      this.gh = createGlHelpers(gl);
      const simVS = `#version 300 es
        in vec2 position;
        uniform vec2 boundarySpace;
        out vec2 vUv;
        void main() {
          vec2 pos = position * (1.0 - boundarySpace * 2.0);
          vUv = 0.5 + pos * 0.5;
          gl_Position = vec4(pos, 0.0, 1.0);
        }`;
      const compVS = `#version 300 es
        in vec2 position;
        out vec2 vUv;
        void main() {
          vUv = 0.5 + position * 0.5;
          gl_Position = vec4(position, 0.0, 1.0);
        }`;

      this.progs = {
        advect: this.gh.makeProg(
          simVS,
          `#version 300 es
          precision highp float;
          uniform sampler2D velocity;
          uniform float dt;
          uniform float dissipation;
          uniform vec2 fboSize;
          in vec2 vUv;
          out vec4 fragColor;
          void main() {
            vec2 ratio = max(fboSize.x, fboSize.y) / fboSize;
            vec2 spotNew = vUv;
            vec2 velOld = texture(velocity, vUv).xy;
            vec2 spotOld = spotNew - velOld * dt * ratio;
            vec2 velNew1 = texture(velocity, spotOld).xy;
            vec2 spotNew2 = spotOld + velNew1 * dt * ratio;
            vec2 error = spotNew2 - spotNew;
            vec2 spotNew3 = spotNew - error / 2.0;
            vec2 vel2 = texture(velocity, spotNew3).xy;
            vec2 spotOld2 = spotNew3 - vel2 * dt * ratio;
            fragColor = vec4(texture(velocity, spotOld2).xy * dissipation, 0.0, 1.0);
          }`
        ),
        div: this.gh.makeProg(
          simVS,
          `#version 300 es
          precision highp float;
          uniform sampler2D velocity;
          uniform float dt;
          uniform vec2 px;
          in vec2 vUv;
          out vec4 fragColor;
          void main() {
            float x0 = texture(velocity, vUv - vec2(px.x, 0.0)).x;
            float x1 = texture(velocity, vUv + vec2(px.x, 0.0)).x;
            float y0 = texture(velocity, vUv - vec2(0.0, px.y)).y;
            float y1 = texture(velocity, vUv + vec2(0.0, px.y)).y;
            fragColor = vec4((x1 - x0 + y1 - y0) / 2.0 / dt, 0.0, 0.0, 1.0);
          }`
        ),
        press: this.gh.makeProg(
          simVS,
          `#version 300 es
          precision highp float;
          uniform sampler2D pressure;
          uniform sampler2D divergence;
          uniform vec2 px;
          in vec2 vUv;
          out vec4 fragColor;
          void main() {
            float p0 = texture(pressure, vUv + vec2(px.x * 2.0, 0.0)).r;
            float p1 = texture(pressure, vUv - vec2(px.x * 2.0, 0.0)).r;
            float p2 = texture(pressure, vUv + vec2(0.0, px.y * 2.0)).r;
            float p3 = texture(pressure, vUv - vec2(0.0, px.y * 2.0)).r;
            float div = texture(divergence, vUv).r;
            fragColor = vec4((p0 + p1 + p2 + p3) / 4.0 - div, 0.0, 0.0, 1.0);
          }`
        ),
        proj: this.gh.makeProg(
          simVS,
          `#version 300 es
          precision highp float;
          uniform sampler2D pressure;
          uniform sampler2D velocity;
          uniform float dt;
          uniform vec2 px;
          in vec2 vUv;
          out vec4 fragColor;
          void main() {
            float p0 = texture(pressure, vUv + vec2(px.x, 0.0)).r;
            float p1 = texture(pressure, vUv - vec2(px.x, 0.0)).r;
            float p2 = texture(pressure, vUv + vec2(0.0, px.y)).r;
            float p3 = texture(pressure, vUv - vec2(0.0, px.y)).r;
            vec2 v = texture(velocity, vUv).xy;
            fragColor = vec4(v - vec2(p0 - p1, p2 - p3) * 0.5 * dt, 0.0, 1.0);
          }`
        ),
        force: this.gh.makeProg(
          compVS,
          `#version 300 es
          precision highp float;
          uniform sampler2D velocity;
          uniform vec2 center;
          uniform vec2 force;
          uniform vec2 scale;
          in vec2 vUv;
          out vec4 fragColor;
          void main() {
            vec2 v = texture(velocity, vUv).xy;
            vec2 d = (vUv - center) / scale;
            float len = dot(d, d);
            float w = len < 1.0 ? 1.0 - len : 0.0;
            w = w * w;
            fragColor = vec4(v + force * w, 0.0, 1.0);
          }`
        ),
        comp: this.gh.makeProg(
          compVS,
          `#version 300 es
          precision highp float;
          uniform sampler2D velocity;
          uniform sampler2D mask;
          uniform vec3 blue;
          uniform vec3 orange;
          uniform vec3 paper;
          in vec2 vUv;
          out vec4 fragColor;
          void main() {
            vec2 v = texture(velocity, vUv).xy;
            float speed = length(v);
            float turn = 0.5 + 0.5 * cos(atan(v.y, v.x) * 2.0);
            vec3 colour = mix(blue, orange, turn);
            colour = mix(colour, paper, smoothstep(0.8, 2.2, speed) * 0.6);
            float alpha = smoothstep(0.01, 0.45, speed) * texture(mask, vUv).a;
            fragColor = vec4(colour * alpha, alpha);
          }`
        ),
      };

      const makeRT = (filter: number): RenderTarget => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return { tex, fbo, w: 1, h: 1 };
      };
      this.vel = [makeRT(gl.LINEAR), makeRT(gl.LINEAR)];
      this.prs = [makeRT(gl.LINEAR), makeRT(gl.LINEAR)];
      this.div = makeRT(gl.NEAREST);
      this.maskTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.resize();
      return true;
    } catch {
      return false;
    }
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.round(w * this.dpr));
    this.canvas.height = Math.max(1, Math.round(h * this.dpr));
    if (!this.useGL) return;

    const gl = this.gl;
    const rw = Math.max(16, Math.round(0.2 * w));
    const rh = Math.max(16, Math.round(0.2 * h));
    for (const rt of [this.vel[0], this.vel[1], this.prs[0], this.prs[1], this.div]) {
      rt.w = rw;
      rt.h = rh;
      gl.bindTexture(gl.TEXTURE_2D, rt.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, rw, rh, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo);
      gl.viewport(0, 0, rw, rh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    this.fboSize = [rw, rh];
    this.px = [1 / rw, 1 / rh];
    const radiusPx = 26;
    this.forceScale = [
      clamp((radiusPx * 2) / w, 0.04, 0.35),
      clamp((radiusPx * 2) / h, 0.08, 0.65),
    ];
  }

  maskLetters(spans: HTMLElement[]): void {
    if (!this.useGL || !spans.length) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const w = Math.max(1, Math.round(rect.width * this.dpr));
    const h = Math.max(1, Math.round(rect.height * this.dpr));
    if (this.maskCanvas.width !== w) this.maskCanvas.width = w;
    if (this.maskCanvas.height !== h) this.maskCanvas.height = h;
    const ctx = this.maskCanvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    const cs = getComputedStyle(spans[0]);
    const fs = parseFloat(cs.fontSize) * this.dpr;
    ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "alphabetic";
    for (const sp of spans) {
      const ch = sp.textContent ?? "";
      if (!ch.trim()) continue;
      const lr = sp.getBoundingClientRect();
      const m = ctx.measureText(ch);
      const asc = m.fontBoundingBoxAscent || fs * 0.8;
      const desc = m.fontBoundingBoxDescent || fs * 0.2;
      const y = (lr.top - rect.top) * this.dpr + (lr.height * this.dpr - (asc + desc)) / 2 + asc;
      ctx.fillText(ch, (lr.left - rect.left) * this.dpr, y);
    }

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    if (this.maskAllocated.w !== w || this.maskAllocated.h !== h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.maskCanvas);
      this.maskAllocated = { w, h };
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.maskCanvas);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }

  pointAt(clientX: number, clientY: number): void {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = clamp((clientX - r.left) / r.width, 0, 1);
    const ny = clamp(1 - (clientY - r.top) / r.height, 0, 1);
    this.pointer.x = nx;
    this.pointer.y = ny;
    if (!this.hasPointer) {
      this.smoothPointer.x = nx;
      this.smoothPointer.y = ny;
      this.lastPointer.x = nx;
      this.lastPointer.y = ny;
      this.hasPointer = true;
    }
  }

  frame(dtSec: number): void {
    if (!this.useGL || !this.canvas.width || !this.canvas.height) return;
    const gl = this.gl;
    const [rw, rh] = this.fboSize;
    const stepScale = clamp(dtSec * 60, 0.25, 1.5);
    const simDt = 0.014 * stepScale;
    const dissipation = Math.pow(0.98, stepScale);
    const bindTex = (
      unit: number,
      tex: WebGLTexture | null,
      uni: WebGLUniformLocation | null
    ) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(uni, unit);
    };

    gl.disable(gl.BLEND);
    this.gh.runPass(this.progs.advect, this.vel[1].fbo, rw, rh, (u) => {
      bindTex(0, this.vel[0].tex, u.velocity);
      gl.uniform1f(u.dt, simDt);
      gl.uniform1f(u.dissipation, dissipation);
      gl.uniform2f(u.fboSize, rw, rh);
      gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
    });
    [this.vel[0], this.vel[1]] = [this.vel[1], this.vel[0]];

    if (this.hasPointer) {
      const followK = 1 - Math.exp(-26 * dtSec);
      this.smoothPointer.x = lerp(this.smoothPointer.x, this.pointer.x, followK);
      this.smoothPointer.y = lerp(this.smoothPointer.y, this.pointer.y, followK);
      const dx = this.smoothPointer.x - this.lastPointer.x;
      const dy = this.smoothPointer.y - this.lastPointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1e-4) {
        const steps = clamp(Math.ceil(dist / 0.008), 1, 10);
        const maxVel = 0.1;
        const velClamp = dist > maxVel ? maxVel / dist : 1;
        const fx = (dx * velClamp * 72) / steps;
        const fy = (dy * velClamp * 72) / steps;
        const ox = this.forceScale[0] + this.px[0];
        const oy = this.forceScale[1] + this.px[1];
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const cx = clamp(lerp(this.lastPointer.x, this.smoothPointer.x, t), ox, 1 - ox);
          const cy = clamp(lerp(this.lastPointer.y, this.smoothPointer.y, t), oy, 1 - oy);
          this.gh.runPass(this.progs.force, this.vel[1].fbo, rw, rh, (u) => {
            bindTex(0, this.vel[0].tex, u.velocity);
            gl.uniform2f(u.center, cx, cy);
            gl.uniform2f(u.force, fx, fy);
            gl.uniform2f(u.scale, this.forceScale[0], this.forceScale[1]);
          });
          [this.vel[0], this.vel[1]] = [this.vel[1], this.vel[0]];
        }
        this.lastPointer.x = this.smoothPointer.x;
        this.lastPointer.y = this.smoothPointer.y;
      }
    }

    this.gh.runPass(this.progs.div, this.div.fbo, rw, rh, (u) => {
      bindTex(0, this.vel[0].tex, u.velocity);
      gl.uniform1f(u.dt, simDt);
      gl.uniform2f(u.px, this.px[0], this.px[1]);
      gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
    });

    for (let i = 0; i < 6; i++) {
      this.gh.runPass(this.progs.press, this.prs[1].fbo, rw, rh, (u) => {
        bindTex(0, this.prs[0].tex, u.pressure);
        bindTex(1, this.div.tex, u.divergence);
        gl.uniform2f(u.px, this.px[0], this.px[1]);
        gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
      });
      [this.prs[0], this.prs[1]] = [this.prs[1], this.prs[0]];
    }

    this.gh.runPass(this.progs.proj, this.vel[1].fbo, rw, rh, (u) => {
      bindTex(0, this.prs[0].tex, u.pressure);
      bindTex(1, this.vel[0].tex, u.velocity);
      gl.uniform1f(u.dt, simDt);
      gl.uniform2f(u.px, this.px[0], this.px[1]);
      gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
    });
    [this.vel[0], this.vel[1]] = [this.vel[1], this.vel[0]];

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.gh.runPass(this.progs.comp, null, this.canvas.width, this.canvas.height, (u) => {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      bindTex(0, this.vel[0].tex, u.velocity);
      bindTex(1, this.maskTex, u.mask);
      gl.uniform3f(u.blue, 0 / 255, 104 / 255, 74 / 255);
      gl.uniform3f(u.orange, 255 / 255, 158 / 255, 196 / 255);
      gl.uniform3f(u.paper, 250 / 255, 245 / 255, 236 / 255);
    });
    gl.disable(gl.BLEND);
  }
}

export function initFooterEffects(): void {
  const foot = document.querySelector<HTMLElement>(".foot");
  const handsCanvas = document.querySelector<HTMLCanvasElement>(".foot__hands");
  const flowCanvas = document.querySelector<HTMLCanvasElement>(".foot__flow");
  const word = document.querySelector<HTMLElement>(".foot__word");
  const main = document.querySelector<HTMLElement>("main");
  if (!foot || !word) return;

  const updateFootOver = () => {
    const over = Math.max(0, foot.offsetHeight - innerHeight);
    foot.style.setProperty("--foot-over", `${Math.round(over)}px`);
  };
  updateFootOver();
  new ResizeObserver(updateFootOver).observe(foot);
  addEventListener("resize", updateFootOver);

  const label = word.dataset.text || word.textContent?.trim() || "wahid firnas";
  word.dataset.text = label;
  word.textContent = "";
  const letterSpans = [...label].map((ch) => {
    const sp = document.createElement("span");
    sp.textContent = ch === " " ? "\u00a0" : ch;
    sp.setAttribute("aria-hidden", "true");
    word.append(sp);
    return sp;
  });

  let hands: FooterCodeHands | null = null;
  let fluid: FooterFluidField | null = null;

  const fitFootWord = () => {
    word.style.fontSize = "100px";
    const spanW =
      letterSpans[letterSpans.length - 1].getBoundingClientRect().right -
      letterSpans[0].getBoundingClientRect().left;
    const avail = foot.clientWidth - parseFloat(getComputedStyle(foot).paddingLeft) * 2;
    if (spanW > 0 && avail > 0) word.style.fontSize = `${((100 * avail) / spanW).toFixed(2)}px`;
    fluid?.maskLetters(letterSpans);
    updateFootOver();
  };

  fitFootWord();
  new ResizeObserver(fitFootWord).observe(foot);
  document.fonts?.ready.then(fitFootWord);

  if (handsCanvas) {
    hands = new FooterCodeHands(handsCanvas);
    new ResizeObserver(() => {
      hands?.resize();
      if (reducedMotion) hands?.frame(0);
    }).observe(handsCanvas);
  }
  if (flowCanvas && !reducedMotion) {
    fluid = new FooterFluidField(flowCanvas);
    new ResizeObserver(() => {
      fluid?.resize();
      fluid?.maskLetters(letterSpans);
    }).observe(flowCanvas);
  }
  document.fonts?.ready.then(() => {
    hands?.resize();
    if (reducedMotion) hands?.frame(0);
    fluid?.maskLetters(letterSpans);
  });

  let lastPtrTime = -1e9;
  let lastSweepTime = -1e9;
  let sweepActive: CancellablePromise | null = null;
  let sweepDir = true;
  let entered = false;

  const runIdleSweep = () => {
    if (!fluid || reducedMotion) return;
    const forward = sweepDir;
    sweepDir = !sweepDir;
    lastSweepTime = performance.now();
    sweepActive = tween(2.2, easePower1InOut, (_, raw) => {
      const wr = word.getBoundingClientRect();
      const prog = forward ? raw : 1 - raw;
      fluid?.pointAt(
        wr.left + wr.width * (0.02 + 0.96 * prog),
        wr.top + wr.height * (0.48 + 0.2 * Math.sin(raw * Math.PI * 3))
      );
      if (raw >= 1) sweepActive = null;
    });
  };

  foot.addEventListener(
    "pointermove",
    (e) => {
      hands?.pointAt(e.clientX, e.clientY);
      fluid?.pointAt(e.clientX, e.clientY);
      lastPtrTime = performance.now();
      sweepActive?.cancel();
      sweepActive = null;
    },
    { passive: true }
  );
  foot.addEventListener("pointerleave", () => {
    hands?.pointAt(null);
  });

  const isRevealed = () => !main || main.getBoundingClientRect().bottom < window.innerHeight + 60;
  let footerRevealed = isRevealed();
  let rafId = 0;
  let lastTs = performance.now();

  if (reducedMotion) {
    hands?.frame(0);
    return;
  }

  const loop = (now: number) => {
    rafId = 0;
    if (!footerRevealed || document.hidden) return;
    const dt = Math.min((now - lastTs) / 1000, 0.05);
    lastTs = now;
    if (!entered && (!main || main.getBoundingClientRect().bottom < window.innerHeight * 0.92)) {
      entered = true;
      if (hands) {
        tween(2.2, easePower3Out, (v) => {
          if (hands) hands.reach = v;
        });
      }
      setTimeout(() => {
        if (performance.now() - lastPtrTime > 1500) runIdleSweep();
      }, 600);
    }
    hands?.frame(dt);
    fluid?.frame(dt);
    rafId = requestAnimationFrame(loop);
  };

  const ensureLoop = () => {
    if (footerRevealed && !document.hidden && !rafId) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  };

  const refreshRevealed = () => {
    footerRevealed = isRevealed();
    if (footerRevealed) ensureLoop();
  };

  if (main && "IntersectionObserver" in window) {
    // Also observe a sentinel / scroll events so sticky footer stays completely asleep off-screen
    addEventListener("scroll", refreshRevealed, { passive: true });
    addEventListener("resize", refreshRevealed, { passive: true });
    new ResizeObserver(refreshRevealed).observe(main);
  } else {
    addEventListener("scroll", refreshRevealed, { passive: true });
    addEventListener("resize", refreshRevealed, { passive: true });
  }
  document.addEventListener("visibilitychange", refreshRevealed);

  setInterval(() => {
    if (!footerRevealed || document.hidden) return;
    const now = performance.now();
    if (!sweepActive && now - lastPtrTime > 6000 && now - lastSweepTime > 6000) {
      runIdleSweep();
    }
  }, 1000);

  ensureLoop();
}
