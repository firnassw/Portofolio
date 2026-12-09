import { getGhosts } from "./ghosts";
import { isDarkTheme } from "./nav";
import {
  type CancellablePromise,
  clamp,
  easeElasticOut,
  easePower1InOut,
  easePower2InOut,
  easePower2Out,
  easePower3Out,
  html,
  lerp,
  mixHex,
  reducedMotion,
  smoothstep,
  tween,
} from "./utils";

function runLoaderExit(): Promise<void> {
  const loader = document.querySelector<HTMLElement>(".loader");
  if (!loader) return Promise.resolve();
  const cleanup = () => {
    loader.remove();
    html.classList.remove("is-loading");
  };
  if (reducedMotion) {
    loader.style.opacity = "0";
    return new Promise((r) =>
      setTimeout(() => {
        cleanup();
        r();
      }, 450)
    );
  }
  const wait = window.sbFilled || Promise.resolve();
  return wait.then(
    () =>
      new Promise((resolve) => {
        loader.classList.add("is-leaving");
        const baseSpans = [...loader.querySelectorAll<HTMLElement>(".loader__word--base span")];
        const fillSpans = [...loader.querySelectorAll<HTMLElement>(".loader__word--fill span")];
        const countEl = loader.querySelector<HTMLElement>(".loader__count");
        setTimeout(() => {
          if (countEl) countEl.style.opacity = "0";
          baseSpans.forEach((sp, i) => {
            const fsp = fillSpans[i];
            const d = i * 40;
            [sp, fsp].forEach((el) => {
              if (!el) return;
              el.style.transition = `transform .45s cubic-bezier(.55,.05,.68,.53) ${d}ms, opacity .45s ease-in ${d}ms`;
              el.style.transform = "translateY(-120%)";
              el.style.opacity = "0";
            });
          });
          const slideDelay = Math.max(250, baseSpans.length * 40 + 180);
          setTimeout(() => {
            loader.style.transform = "translateY(-100%)";
            setTimeout(() => {
              cleanup();
              resolve();
            }, 920);
          }, slideDelay);
        }, 200);
      })
  );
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

export class HeroLiquid {
  private canvas: HTMLCanvasElement;
  public intro = 1;
  public leave = 0;
  public tint = 1;
  private time = 0;
  private pointer = { x: 0.5, y: 0.5 };
  private smoothPointer = { x: 0.5, y: 0.5 };
  private lastPointer = { x: 0.5, y: 0.5 };
  private hasPointer = false;
  private sheet: HTMLCanvasElement;
  private tintCanvas?: HTMLCanvasElement;
  private lettersAllocated = { w: 0, h: 0 };
  private dpr: number;
  private w = 1;
  private h = 1;
  private gl!: WebGL2RenderingContext;
  private quadBuf!: WebGLBuffer | null;
  private progs!: Record<"advect" | "div" | "press" | "proj" | "force" | "comp", GLProg>;
  private vel!: [RenderTarget, RenderTarget];
  private prs!: [RenderTarget, RenderTarget];
  private div!: RenderTarget;
  private lettersTex!: WebGLTexture | null;
  private px: [number, number] = [1 / 110, 1 / 110];
  private fboSize: [number, number] = [8, 8];
  private forceScale: [number, number] = [0.1, 0.1];
  public useGL: boolean;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.sheet = document.createElement("canvas");
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.useGL = this.initGL();
  }

  private initGL(): boolean {
    const gl = this.canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
    }) as WebGL2RenderingContext | null;
    if (!gl) return false;
    const ext = gl.getExtension("EXT_color_buffer_float");
    if (!ext) return false;
    this.gl = gl;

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
      const uniforms: Record<string, WebGLUniformLocation | null> = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        if (info) uniforms[info.name] = gl.getUniformLocation(p, info.name);
      }
      return { p, u: uniforms };
    };

    try {
      const quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );
      this.quadBuf = quadBuf;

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
        advect: makeProg(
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
        div: makeProg(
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
            fragColor = vec4((x1 - x0 + y1 - y0) / 2.0 / dt);
          }`
        ),
        press: makeProg(
          simVS,
          `#version 300 es
          precision highp float;
          uniform sampler2D pressure;
          uniform sampler2D divergence;
          uniform float straightness;
          uniform vec2 px;
          in vec2 vUv;
          out vec4 fragColor;
          void main() {
            float p0 = texture(pressure, vUv + vec2(px.x * 2.0, 0.0)).r;
            float p1 = texture(pressure, vUv - vec2(px.x * 2.0, 0.0)).r;
            float p2 = texture(pressure, vUv + vec2(0.0, px.y * 2.0)).r;
            float p3 = texture(pressure, vUv - vec2(0.0, px.y * 2.0)).r;
            float d = texture(divergence, vUv).r;
            fragColor = vec4((p0 + p1 + p2 + p3) / (4.0 + straightness) - d);
          }`
        ),
        proj: makeProg(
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
            vec2 gradP = vec2(p0 - p1, p2 - p3) * 0.5;
            fragColor = vec4(v - gradP * dt, 0.0, 1.0);
          }`
        ),
        force: makeProg(
          simVS,
          `#version 300 es
          precision highp float;
          uniform sampler2D velocity;
          uniform vec2 center;
          uniform vec2 force;
          uniform vec2 scale;
          in vec2 vUv;
          out vec4 fragColor;
          void main() {
            vec2 circle = (vUv - center) / scale;
            float d = 1.0 - min(length(circle), 1.0);
            d *= d;
            fragColor = vec4(texture(velocity, vUv).xy + force * d, 0.0, 1.0);
          }`
        ),
        comp: makeProg(
          compVS,
          `#version 300 es
          precision highp float;
          uniform sampler2D letters;
          uniform sampler2D velocity;
          uniform float time;
          uniform float intro;
          uniform float leave;
          uniform vec3 blue;
          uniform vec3 hot;
          uniform vec3 paper;
          uniform vec3 shadowCol;
          uniform vec2 shadowOff;
          uniform float shadowAlpha;
          in vec2 vUv;
          out vec4 fragColor;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          void main() {
            vec2 v = texture(velocity, vUv).xy;
            vec2 push = v * 0.016;
            float column = noise(vec2(vUv.x * 14.0, 3.0));
            float fall = clamp(intro * 1.7 - column * 0.7, 0.0, 1.0);
            fall = fall * fall * (3.0 - 2.0 * fall);
            vec2 pour = vec2(sin(vUv.y * 18.0 + time * 4.0) * 0.004 * fall, fall * 0.9);
            float rise = leave * (0.35 + 0.65 * noise(vec2(vUv.x * 9.0, 7.0)));
            vec2 melt = vec2((noise(vUv * vec2(5.0, 2.0) + time * 0.2) - 0.5) * 0.06 * leave, rise * 0.8);
            vec2 uv = vUv - push - pour - melt;
            float ink = texture(letters, uv).a;
            float trail = texture(letters, uv - push * 1.6).a;
            float smear = clamp(trail - ink, 0.0, 1.0);
            float shadow = texture(letters, uv + shadowOff).a * shadowAlpha;
            float fade = 1.0 - smoothstep(0.55, 1.0, leave);
            float smearA = smear * 0.92;
            vec3 colour = shadowCol * shadow;
            float alpha = shadow;
            colour = hot * smearA + colour * (1.0 - smearA);
            alpha = smearA + alpha * (1.0 - smearA);
            colour = blue * ink + colour * (1.0 - ink);
            alpha = ink + alpha * (1.0 - ink);
            fragColor = vec4(colour * fade, alpha * fade);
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
      this.lettersTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.lettersTex);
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
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(w * this.dpr));
    this.canvas.height = Math.max(1, Math.round(h * this.dpr));
    this.w = w;
    this.h = h;

    if (!this.useGL) return;
    const gl = this.gl;
    const rw = Math.max(16, Math.round(0.18 * w));
    const rh = Math.max(16, Math.round(0.18 * h));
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
    this.forceScale = [0.095, 0.095 * (w / h)];
  }

  drawLetters(glyphs: HTMLElement[]): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = this.dpr;
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.sheet.width !== w || this.sheet.height !== h) {
      this.sheet.width = w;
      this.sheet.height = h;
    }
    const ctx = this.sheet.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (glyphs.length) {
      const cs = getComputedStyle(glyphs[0]);
      const scaleF =
        glyphs[0].getBoundingClientRect().height / Math.max(1, glyphs[0].offsetHeight);
      ctx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize) * scaleF * dpr}px ${cs.fontFamily}`;
      ctx.fillStyle = "#fff";
      ctx.textBaseline = "alphabetic";
      for (const el of glyphs) {
        const lr = el.getBoundingClientRect();
        const ch = el.textContent ?? "";
        const m = ctx.measureText(ch);
        const boxH =
          (m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8) +
          (m.fontBoundingBoxDescent || parseFloat(cs.fontSize) * 0.2);
        const y =
          (lr.top - rect.top) * dpr +
          (lr.height * dpr - boxH) / 2 +
          (m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8);
        ctx.fillText(ch, (lr.left - rect.left) * dpr, y);
      }
    }
    if (this.useGL) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.lettersTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      if (this.lettersAllocated.w !== w || this.lettersAllocated.h !== h) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sheet);
        this.lettersAllocated = { w, h };
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.sheet);
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    }
  }

  pointAt(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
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

  private runPass(
    prog: GLProg,
    target: WebGLFramebuffer | null,
    w: number,
    h: number,
    bindFn: (u: Record<string, WebGLUniformLocation | null>) => void
  ): void {
    const gl = this.gl;
    gl.useProgram(prog.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, w, h);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    const loc = gl.getAttribLocation(prog.p, "position");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    bindFn(prog.u);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private stepFluid(dtSec: number): void {
    const gl = this.gl;
    const [rw, rh] = this.fboSize;
    const stepScale = clamp(dtSec * 60, 0.25, 1.5);
    const simDt = 0.014 * stepScale;
    const dissipation = Math.pow(0.972, stepScale);
    const bindTex = (
      unit: number,
      tex: WebGLTexture | null,
      uni: WebGLUniformLocation | null
    ) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(uni, unit);
    };

    this.runPass(this.progs.advect, this.vel[1].fbo, rw, rh, (u) => {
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
        const maxVel = 0.09;
        const velClamp = dist > maxVel ? maxVel / dist : 1;
        const fx = (dx * velClamp * 58) / steps;
        const fy = (dy * velClamp * 58) / steps;
        const ox = this.forceScale[0] + this.px[0];
        const oy = this.forceScale[1] + this.px[1];
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const cx = clamp(lerp(this.lastPointer.x, this.smoothPointer.x, t), ox, 1 - ox);
          const cy = clamp(lerp(this.lastPointer.y, this.smoothPointer.y, t), oy, 1 - oy);
          this.runPass(this.progs.force, this.vel[1].fbo, rw, rh, (u) => {
            bindTex(0, this.vel[0].tex, u.velocity);
            gl.uniform2f(u.center, cx, cy);
            gl.uniform2f(u.force, fx, fy);
            gl.uniform2f(u.scale, this.forceScale[0], this.forceScale[1]);
            gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
          });
          [this.vel[0], this.vel[1]] = [this.vel[1], this.vel[0]];
        }
        this.lastPointer.x = this.smoothPointer.x;
        this.lastPointer.y = this.smoothPointer.y;
      }
    }

    this.runPass(this.progs.div, this.div.fbo, rw, rh, (u) => {
      bindTex(0, this.vel[0].tex, u.velocity);
      gl.uniform1f(u.dt, simDt);
      gl.uniform2f(u.px, this.px[0], this.px[1]);
      gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
    });

    for (let i = 0; i < 6; i++) {
      this.runPass(this.progs.press, this.prs[1].fbo, rw, rh, (u) => {
        bindTex(0, this.prs[0].tex, u.pressure);
        bindTex(1, this.div.tex, u.divergence);
        gl.uniform1f(u.straightness, 1.0);
        gl.uniform2f(u.px, this.px[0], this.px[1]);
        gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
      });
      [this.prs[0], this.prs[1]] = [this.prs[1], this.prs[0]];
    }

    this.runPass(this.progs.proj, this.vel[1].fbo, rw, rh, (u) => {
      bindTex(0, this.prs[0].tex, u.pressure);
      bindTex(1, this.vel[0].tex, u.velocity);
      gl.uniform1f(u.dt, simDt);
      gl.uniform2f(u.px, this.px[0], this.px[1]);
      gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
    });
    [this.vel[0], this.vel[1]] = [this.vel[1], this.vel[0]];
  }

  frame(dt: number): void {
    this.time += dt;
    if (!this.useGL) {
      this.frameFallback();
      return;
    }
    this.stepFluid(clamp(dt, 0.004, 0.025));
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const dark = isDarkTheme();
    const inkR = lerp(dark ? 250 : 29, 255, this.tint) / 255;
    const inkG = lerp(dark ? 245 : 43, 158, this.tint) / 255;
    const inkB = lerp(dark ? 236 : 37, 196, this.tint) / 255;
    const offPx = Math.max(4, Math.min(14, this.w * 0.0065));

    this.runPass(this.progs.comp, null, this.canvas.width, this.canvas.height, (u) => {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.lettersTex);
      gl.uniform1i(u.letters, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.vel[0].tex);
      gl.uniform1i(u.velocity, 1);
      gl.uniform1f(u.time, this.time);
      gl.uniform1f(u.intro, this.intro);
      gl.uniform1f(u.leave, this.leave);
      gl.uniform3f(u.blue, inkR, inkG, inkB);
      gl.uniform3f(
        u.hot,
        dark ? 52 / 255 : 0 / 255,
        dark ? 199 / 255 : 104 / 255,
        dark ? 151 / 255 : 74 / 255
      );
      gl.uniform3f(u.paper, 250 / 255, 245 / 255, 236 / 255);
      gl.uniform3f(
        u.shadowCol,
        0 / 255,
        dark ? 135 / 255 : 104 / 255,
        dark ? 96 / 255 : 74 / 255
      );
      gl.uniform2f(
        u.shadowOff,
        -offPx / Math.max(1, this.w),
        (offPx * 1.1) / Math.max(1, this.h)
      );
      gl.uniform1f(u.shadowAlpha, this.tint);
    });
    gl.disable(gl.BLEND);
  }

  private frameFallback(): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!this.sheet.width || !this.sheet.height) return;
    if (!this.tintCanvas) this.tintCanvas = document.createElement("canvas");
    if (this.tintCanvas.width !== w || this.tintCanvas.height !== h) {
      this.tintCanvas.width = w;
      this.tintCanvas.height = h;
    }
    const tCtx = this.tintCanvas.getContext("2d");
    if (!tCtx) return;
    const drawTint = (color: string) => {
      tCtx.setTransform(1, 0, 0, 1, 0, 0);
      tCtx.clearRect(0, 0, w, h);
      tCtx.globalCompositeOperation = "source-over";
      tCtx.drawImage(this.sheet, 0, 0);
      tCtx.globalCompositeOperation = "source-in";
      tCtx.fillStyle = color;
      tCtx.fillRect(0, 0, w, h);
    };
    const dark = isDarkTheme();
    const fade = 1 - smoothstep(0.55, 1, this.leave);
    const offPx = Math.max(4, Math.min(14, this.w * 0.0065));
    ctx.save();
    if (this.tint > 0.01) {
      drawTint(dark ? "#008760" : "#00684a");
      ctx.globalAlpha = fade * this.tint;
      ctx.drawImage(this.tintCanvas, offPx * this.dpr, offPx * 1.1 * this.dpr);
    }
    drawTint(mixHex(dark ? "#faf5ec" : "#1d2b25", "#ff9ec4", this.tint));
    ctx.globalAlpha = fade;
    ctx.drawImage(this.tintCanvas, 0, 0);
    ctx.restore();
  }
}

export function initHero(): void {
  const section = document.querySelector<HTMLElement>(".hero");
  const word = document.querySelector<HTMLElement>(".hero__word");
  const inkCanvas = document.querySelector<HTMLCanvasElement>(".hero__ink");
  const markPath = document.querySelector<SVGPathElement>(".hero__mark path");
  const markEl = document.querySelector<HTMLElement>(".hero__mark");
  const claim = document.querySelector<HTMLElement>(".hero__claim");
  if (!section || !word || !inkCanvas || !markPath) return;

  const ghosts = getGhosts();
  const glyphSpans = [...word.querySelectorAll(":scope > span")]
    .map((sp) => sp.firstElementChild as HTMLElement | null)
    .filter((el): el is HTMLElement => Boolean(el));
  const frameEl = section.querySelector<HTMLElement>(".build__frame");
  const boxEl = section.querySelector<HTMLElement>(".build__box");
  const sizeEl = section.querySelector<HTMLElement>(".build__size");
  const paletteEl = section.querySelector<HTMLElement>(".build__palette");
  const guideEl = section.querySelector<HTMLElement>(".build__guide");

  const fitWord = () => {
    const split = section.clientWidth < 760;
    word.classList.toggle("is-split", split);
    if (split) {
      word.style.fontSize = `${section.clientWidth * 0.3}px`;
      return;
    }
    word.style.fontSize = "100px";
    const spans = [...word.querySelectorAll<HTMLElement>(":scope > span")];
    if (!spans.length) return;
    const spanW =
      spans[spans.length - 1].offsetLeft +
      spans[spans.length - 1].offsetWidth -
      spans[0].offsetLeft;
    const inner = section.querySelector<HTMLElement>(".hero__inner");
    const innerPad = inner ? parseFloat(getComputedStyle(inner).paddingLeft) * 2 : 0;
    const avail = section.clientWidth - innerPad;
    if (spanW > 0) word.style.fontSize = `${(100 * avail) / spanW}px`;
  };

  fitWord();
  new ResizeObserver(fitWord).observe(section);
  document.fonts?.ready.then(fitWord);

  let ink: HeroLiquid | null = null;
  if (!reducedMotion) {
    ink = new HeroLiquid(inkCanvas);
    section.classList.add("is-ink");
    const syncInk = () => {
      fitWord();
      ink?.resize();
      ink?.drawLetters(glyphSpans);
    };
    new ResizeObserver(syncInk).observe(section);
    document.fonts?.ready.then(syncInk);
    syncInk();
    window.addEventListener("wf-theme-change", () => ink?.frame(0));
  }

  const markLen = markPath.getTotalLength();
  markPath.style.strokeDasharray = `${markLen} ${markLen}`;
  markPath.style.strokeDashoffset = reducedMotion ? "0" : String(markLen);

  markEl?.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "touch") return;
    tween(0.7, easePower2InOut, (v) => {
      markPath.style.strokeDashoffset = String(markLen * (1 - v));
    });
  });

  if (reducedMotion) return;

  const restEls = [...section.querySelectorAll<HTMLElement>(".hero__kicker > span, .hero__meta > *")];
  restEls.forEach((el) => {
    el.style.opacity = "0";
    el.style.transform = "translateY(20px)";
  });

  const glyphBox = () => {
    const rects = glyphSpans.map((g) => g.getBoundingClientRect());
    const l = Math.min(...rects.map((r) => r.left));
    const t = Math.min(...rects.map((r) => r.top));
    const r = Math.max(...rects.map((x) => x.right));
    const b = Math.max(...rects.map((x) => x.bottom));
    return new DOMRect(l, t, r - l, b - t);
  };
  const placeOverlay = (
    el: HTMLElement | null,
    rect: { left: number; top: number; width: number; height: number }
  ) => {
    if (!el) return;
    const sr = section.getBoundingClientRect();
    el.style.transform = `translate(${rect.left - sr.left}px, ${rect.top - sr.top}px)`;
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
  };
  const positionBoxOverlay = (scale = 1) => {
    const gb = glyphBox();
    placeOverlay(boxEl, {
      left: gb.left - 10,
      top: gb.top - 10,
      width: gb.width + 20,
      height: gb.height + 20,
    });
    const baseFs = parseFloat(getComputedStyle(word).fontSize);
    if (sizeEl) sizeEl.textContent = `Bricolage · ${Math.round(baseFs * scale)} px`;
  };
  const setWordScale = (scale: number) => {
    word.style.transform = scale === 1 ? "" : `scale(${scale})`;
    ink?.drawLetters(glyphSpans);
    positionBoxOverlay(scale);
  };
  let pendingDragScale: number | null = null;

  let lastMoveTime = -Infinity;
  let lastSweepTime = -Infinity;
  let sweepAlt = true;
  let introPlaying = false;
  let heroVisible = true;
  let activeSweep: CancellablePromise | null = null;

  section.addEventListener(
    "pointermove",
    (e) => {
      if (!ink) return;
      ink.pointAt(e.clientX, e.clientY);
      lastMoveTime = performance.now();
      activeSweep?.cancel();
      activeSweep = null;
    },
    { passive: true }
  );

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      heroVisible = e?.isIntersecting ?? true;
    }).observe(section);
  }

  setInterval(() => {
    const now = performance.now();
    if (
      heroVisible &&
      !introPlaying &&
      !activeSweep &&
      ink &&
      ink.intro === 0 &&
      now - lastMoveTime > 6000 &&
      now - lastSweepTime > 6000
    ) {
      lastSweepTime = now;
      const forward = sweepAlt;
      sweepAlt = !sweepAlt;
      activeSweep = tween(2.4, easePower1InOut, (p) => {
        const wr = word.getBoundingClientRect();
        const prog = forward ? p : 1 - p;
        ink?.pointAt(
          wr.left + wr.width * (0.03 + 0.94 * prog),
          wr.top + wr.height * (0.5 + 0.28 * Math.sin(p * Math.PI * 3))
        );
      });
      activeSweep.then(() => {
        activeSweep = null;
      });
    }
  }, 1000);

  const updateHeroScroll = () => {
    const sr = section.getBoundingClientRect();
    const prog = clamp(-sr.top / Math.max(1, sr.height * 0.7), 0, 1);
    if (ink) ink.leave = prog;
    const metaFade = clamp(-sr.top / Math.max(1, sr.height * 0.55), 0, 1);
    if (!introPlaying) {
      const k = section.querySelector<HTMLElement>(".hero__kicker");
      const m = section.querySelector<HTMLElement>(".hero__meta");
      if (k) {
        k.style.opacity = String(1 - metaFade);
        k.style.transform = `translateY(${-60 * metaFade}px)`;
      }
      if (m) {
        m.style.opacity = String(1 - metaFade);
        m.style.transform = `translateY(${-60 * metaFade}px)`;
      }
    }
  };
  addEventListener("scroll", updateHeroScroll, { passive: true });

  const enableInteractiveBox = () => {
    const state = { scale: 1 };
    let dragging = false;
    let startScale = 1;
    let startDist = 1;
    let activeSpring: CancellablePromise | null = null;
    const quips = [
      "Back on the grid 😉",
      "Nice, but it was better before",
      "Pixel-perfect, please",
      "We spent a long time on that",
    ];
    const center = () => {
      const gb = glyphBox();
      return { x: gb.left + gb.width / 2, y: gb.top + gb.height / 2 };
    };

    section.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      if (dragging) {
        const c = center();
        state.scale = clamp(
          startScale * (Math.hypot(e.clientX - c.x, e.clientY - c.y) / startDist),
          0.35,
          1.45
        );
        pendingDragScale = state.scale;
        return;
      }
      const gb = glyphBox();
      const near =
        (ink ? ink.leave < 0.01 : true) &&
        e.clientX > gb.left - 40 &&
        e.clientX < gb.right + 40 &&
        e.clientY > gb.top - 40 &&
        e.clientY < gb.bottom + 40;
      if (near && !boxEl?.classList.contains("is-on")) positionBoxOverlay(state.scale);
      boxEl?.classList.toggle("is-on", near);
      boxEl?.classList.toggle("is-live", near);
    });

    const hideBox = () => {
      if (!dragging) boxEl?.classList.remove("is-on", "is-live");
    };
    addEventListener("scroll", hideBox, { passive: true });
    section.addEventListener("pointerleave", hideBox);

    boxEl?.addEventListener("pointerdown", (e) => {
      const tgt = e.target as Element | null;
      if (!tgt?.closest("[data-handle]")) return;
      e.preventDefault();
      activeSpring?.cancel();
      dragging = true;
      startScale = state.scale;
      const c = center();
      startDist = Math.max(20, Math.hypot(e.clientX - c.x, e.clientY - c.y));
      section.classList.add("is-pulling");
    });

    addEventListener("pointerup", () => {
      if (!dragging) return;
      dragging = false;
      pendingDragScale = null;
      section.classList.remove("is-pulling");
      const movedEnough = Math.abs(state.scale - 1) > 0.06;
      const from = state.scale;
      activeSpring = tween(1.1, easeElasticOut, (v) => {
        state.scale = lerp(from, 1, v);
        setWordScale(state.scale);
      });
      if (movedEnough) ghosts?.say(1, quips[Math.floor(Math.random() * quips.length)], 2200);
    });
  };

  runLoaderExit().then(() => {
    if (!ink) return;
    introPlaying = true;
    const isTouch = !matchMedia("(hover: hover)").matches;
    const frameLabel = frameEl?.querySelector("em");
    if (frameLabel) frameLabel.textContent = section.clientWidth < 760 ? "Mobile" : "Desktop";
    ink.intro = 1;
    ink.tint = 0;
    setWordScale(0.42);
    markPath.style.strokeDashoffset = String(markLen);

    const targetFrameRect = () => {
      const sr = section.getBoundingClientRect();
      const inner = section.querySelector<HTMLElement>(".hero__inner");
      const padL = inner ? parseFloat(getComputedStyle(inner).paddingLeft) : 0;
      return {
        left: sr.left + padL * 0.5,
        top: sr.top + 74,
        width: sr.width - padL,
        height: sr.height - 96,
      };
    };

    const r0 = targetFrameRect();
    ghosts?.place(0, r0.left, r0.top, true);
    frameEl?.classList.add("is-on");
    placeOverlay(frameEl, { ...r0, width: 0, height: 0 });

    tween(
      0.85,
      easePower2InOut,
      (v) => {
        const fr = targetFrameRect();
        const w = fr.width * v;
        const h = fr.height * v;
        placeOverlay(frameEl, { left: fr.left, top: fr.top, width: w, height: h });
        ghosts?.place(0, fr.left + w, fr.top + h);
      },
      0.35
    );

    setTimeout(() => {
      const gb = glyphBox();
      ghosts?.place(1, gb.left + gb.width * 0.55, gb.top + gb.height * 0.6);
      ghosts?.say(1, "Bricolage, bold", 1600);
    }, 1200);
    tween(
      1.1,
      easePower2Out,
      (v) => {
        if (ink) ink.intro = 1 - v;
      },
      1.25
    );

    setTimeout(() => {
      boxEl?.classList.add("is-on");
      setWordScale(0.42);
      const br = boxEl?.getBoundingClientRect();
      if (br) ghosts?.place(0, br.right, br.bottom);
    }, 2150);
    tween(
      1.05,
      easePower2InOut,
      (v) => {
        setWordScale(lerp(0.42, 1, v));
        const br = boxEl?.getBoundingClientRect();
        if (br) ghosts?.place(0, br.right, br.bottom);
      },
      2.5
    );

    setTimeout(() => {
      const br = boxEl?.getBoundingClientRect();
      const sr = section.getBoundingClientRect();
      if (paletteEl && br) {
        paletteEl.style.transform = `translate(${Math.min(br.right - sr.left - 110, sr.width - 200)}px, ${Math.max(70, br.top - sr.top - 54)}px)`;
        paletteEl.classList.add("is-on");
        const dot = paletteEl.lastElementChild?.getBoundingClientRect();
        if (dot) ghosts?.place(1, dot.left + dot.width / 2, dot.top + dot.height / 2);
      }
    }, 3650);

    setTimeout(() => {
      paletteEl?.classList.add("is-picked");
      ghosts?.say(1, "#ff9ec4 🩷", 1500);
    }, 4200);
    tween(
      0.55,
      easePower1InOut,
      (v) => {
        if (ink) ink.tint = v;
      },
      4.2
    );

    setTimeout(() => {
      paletteEl?.classList.remove("is-on");
      boxEl?.classList.remove("is-on");
      restEls.forEach((el, idx) => {
        tween(
          0.9,
          easePower3Out,
          (v) => {
            el.style.opacity = String(v);
            el.style.transform = `translateY(${20 * (1 - v)}px)`;
          },
          idx * 0.08
        );
      });
    }, 4750);

    const markPtAt = (t: number) => {
      const pt = markPath.getPointAtLength(markLen * t);
      const ctm = markPath.getScreenCTM();
      return ctm ? new DOMPoint(pt.x, pt.y).matrixTransform(ctm) : new DOMPoint(0, 0);
    };
    setTimeout(() => {
      const p = markPtAt(0);
      ghosts?.place(0, p.x, p.y);
    }, 5050);
    tween(
      0.85,
      easePower2InOut,
      (v) => {
        markPath.style.strokeDashoffset = String(markLen * (1 - v));
        const p = markPtAt(v);
        ghosts?.place(0, p.x, p.y);
      },
      5.4
    );

    setTimeout(() => {
      if (!guideEl || !claim) return;
      const gb = glyphBox();
      const cr = claim.getBoundingClientRect();
      const sr = section.getBoundingClientRect();
      const gx = cr.left + 40;
      const gh = Math.max(0, cr.top - gb.bottom);
      guideEl.style.transform = `translate(${gx - sr.left}px, ${gb.bottom - sr.top}px)`;
      guideEl.style.height = `${gh}px`;
      const sp = guideEl.querySelector("span");
      if (sp) sp.textContent = String(Math.round(gh));
      guideEl.classList.add("is-on");
    }, 6250);

    setTimeout(() => {
      guideEl?.classList.remove("is-on");
      frameEl?.classList.remove("is-on");
      introPlaying = false;
      ghosts?.idle(1);
      ghosts?.say(0, isTouch ? "Done ✓" : "Done. Go ahead, pull the frame 👆", 2600);
      enableInteractiveBox();
      setTimeout(() => ghosts?.idle(0), 2250);
    }, 6950);
  });

  let lastT = performance.now();
  const loop = (now: number) => {
    const dt = clamp((now - lastT) / 1000, 0.001, 0.05);
    lastT = now;
    if (!document.hidden) {
      if (pendingDragScale !== null) {
        setWordScale(pendingDragScale);
        pendingDragScale = null;
      }
      if (heroVisible) ink?.frame(dt);
      ghosts?.tick(dt);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
