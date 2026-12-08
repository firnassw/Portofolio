const html = document.documentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const easePower2InOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easePower2Out = (t) => 1 - (1 - t) * (1 - t);
const easePower3Out = (t) => 1 - Math.pow(1 - t, 3);
const easePower1InOut = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeElasticOut = (t) => {
  if (t === 0 || t === 1) return t;
  const p = 0.45;
  return Math.pow(2, -10 * t) * Math.sin(((t - p / 4) * (2 * Math.PI)) / p) + 1;
};
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const mixHex = (a, b, t) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(lerp(v, pb[i], t)).toString(16).padStart(2, "0")).join("");
};

function tween(durationSec, easeFn, onUpdate, delaySec = 0) {
  let cancelled = false;
  const promise = new Promise((resolve) => {
    const startAt = performance.now() + delaySec * 1000;
    const durMs = Math.max(1, durationSec * 1000);
    const step = (now) => {
      if (cancelled) return resolve();
      if (now < startAt) {
        requestAnimationFrame(step);
        return;
      }
      const raw = clamp((now - startAt) / durMs, 0, 1);
      onUpdate(easeFn(raw), raw);
      if (raw < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
  promise.cancel = () => {
    cancelled = true;
  };
  return promise;
}

/* --- Header auto-hide & slide-out navigation drawer --- */
const bar = document.querySelector(".bar");
const toggle = document.querySelector(".bar__menu-btn");
const menu = document.getElementById("menu");
const drawerCloseBtn = menu?.querySelector(".drawer__close");

function setMenuOpen(open) {
  if (!toggle || !menu) return;
  const wasFocusedInside = menu.contains(document.activeElement);
  html.classList.toggle("menu-open", open);
  menu.classList.toggle("is-open", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  if (open) {
    menu.removeAttribute("inert");
    bar?.classList.remove("is-away");
    requestAnimationFrame(() => drawerCloseBtn?.focus({ preventScroll: true }));
  } else {
    menu.setAttribute("inert", "");
    if (wasFocusedInside) toggle.focus({ preventScroll: true });
  }
}

toggle?.addEventListener("click", () => setMenuOpen(!menu?.classList.contains("is-open")));
menu?.querySelectorAll("[data-drawer-close]").forEach((el) =>
  el.addEventListener("click", () => setMenuOpen(false))
);
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu?.classList.contains("is-open")) setMenuOpen(false);
});
menu?.querySelectorAll("a").forEach((a) =>
  a.addEventListener("click", () => {
    if (menu.classList.contains("is-open")) setMenuOpen(false);
  })
);

const themeBtn = document.querySelector(".bar__theme");
const themeMedia = matchMedia("(prefers-color-scheme: dark)");
const isDarkTheme = () => html.dataset.theme === "dark";

function syncThemeButton(theme) {
  if (!themeBtn) return;
  const dark = theme === "dark";
  themeBtn.setAttribute("aria-pressed", String(dark));
  themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
}

function applyTheme(theme, persist = false) {
  html.dataset.theme = theme;
  html.style.colorScheme = theme;
  if (persist) {
    try {
      localStorage.setItem("wf-theme", theme);
    } catch {}
  }
  syncThemeButton(theme);
  window.dispatchEvent(new CustomEvent("wf-theme-change", { detail: { theme } }));
  if (typeof updateScrollAnimations === "function") {
    try {
      updateScrollAnimations();
    } catch {}
  }
}

syncThemeButton(html.dataset.theme || (themeMedia.matches ? "dark" : "light"));

let themeFadeTimer = 0;
let activeThemeVT = null;

function toggleThemeWithAnimation(triggerEl) {
  const next = isDarkTheme() ? "light" : "dark";
  const goingDark = next === "dark";
  if (reducedMotion) {
    applyTheme(next, true);
    return;
  }

  if (typeof document.startViewTransition === "function") {
    const r = triggerEl?.getBoundingClientRect();
    const x = r ? r.left + r.width / 2 : innerWidth - 40;
    const y = r ? r.top + r.height / 2 : 34;
    const endRadius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    html.dataset.themeDir = goingDark ? "to-dark" : "to-light";
    html.classList.add("is-theme-vt");
    const vt = document.startViewTransition(() => {
      applyTheme(next, true);
    });
    activeThemeVT = vt;
    vt.ready
      .then(() => {
        if (activeThemeVT !== vt) return;
        if (goingDark) {
          document.documentElement.animate(
            {
              clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
              transform: ["scale(1.015)", "scale(1)"],
              transformOrigin: [`${x}px ${y}px`, `${x}px ${y}px`],
            },
            {
              duration: 820,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              fill: "both",
              pseudoElement: "::view-transition-new(root)",
            }
          );
        } else {
          document.documentElement.animate(
            {
              clipPath: [`circle(${endRadius}px at ${x}px ${y}px)`, `circle(0px at ${x}px ${y}px)`],
              transform: ["scale(1)", "scale(1.012)"],
              transformOrigin: [`${x}px ${y}px`, `${x}px ${y}px`],
            },
            {
              duration: 760,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              fill: "both",
              pseudoElement: "::view-transition-old(root)",
            }
          );
        }
      })
      .catch(() => {});
    vt.finished.finally(() => {
      if (activeThemeVT === vt) {
        activeThemeVT = null;
        html.classList.remove("is-theme-vt");
        delete html.dataset.themeDir;
      }
    });
    return;
  }

  clearTimeout(themeFadeTimer);
  html.classList.add("is-theme-fade");
  applyTheme(next, true);
  themeFadeTimer = setTimeout(() => html.classList.remove("is-theme-fade"), 580);
}

themeBtn?.addEventListener("click", () => toggleThemeWithAnimation(themeBtn));

themeMedia.addEventListener?.("change", (e) => {
  try {
    const saved = localStorage.getItem("wf-theme");
    if (saved === "dark" || saved === "light") return;
  } catch {}
  applyTheme(e.matches ? "dark" : "light", false);
});

let lastScrollY = scrollY;
let barAnchorY = scrollY;
addEventListener(
  "scroll",
  () => {
    if (!bar) return;
    const y = scrollY;
    const menuOpen = menu?.classList.contains("is-open");
    if (menuOpen || y < 120) {
      bar.classList.remove("is-away");
      barAnchorY = y;
    } else {
      const dirChangedDown = y > lastScrollY && barAnchorY > lastScrollY;
      const dirChangedUp = y < lastScrollY && barAnchorY < lastScrollY;
      if (dirChangedDown || dirChangedUp) barAnchorY = lastScrollY;
      if (y - barAnchorY >= 10) {
        bar.classList.add("is-away");
        barAnchorY = y;
      } else if (barAnchorY - y >= 10) {
        bar.classList.remove("is-away");
        barAnchorY = y;
      }
    }
    lastScrollY = y;
  },
  { passive: true }
);

document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    if (!id || id === "#") return;
    const target = id === "#top" ? document.body : document.querySelector(id);
    if (target) {
      e.preventDefault();
      const dest = id === "#top" ? 0 : target.getBoundingClientRect().top + scrollY;
      if (window.__wfScrollTo && !reducedMotion) {
        window.__wfScrollTo(dest);
      } else {
        window.scrollTo({ top: dest, behavior: reducedMotion ? "auto" : "smooth" });
      }
    }
  });
});

/* --- Ghost Cursors (Antigravity & Claude Code) --- */
const GHOST_SVG = '<svg viewBox="0 0 22 22"><path d="M3 2l15 8.2-6.6 1.6L8 18.4z" fill="currentColor" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';

function darkenForContrast(hex) {
  let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lum = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const rel = () => 0.2126 * lum(r) + 0.7152 * lum(g) + 0.0722 * lum(b);
  while (1.05 / (rel() + 0.05) < 4.5) {
    r *= 0.97;
    g *= 0.97;
    b *= 0.97;
  }
  return "#" + [r, g, b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
}

class Ghosts {
  constructor(container) {
    this.phone = matchMedia("(max-width: 760px)");
    this.noteTimer = 0;
    this.time = 0;
    this.present = false;
    const homes = [
      [0.06, 0.82],
      [0.9, 0.24],
    ];
    const specs = [
      { name: "Antigravity", color: "#00684a" },
      { name: "Claude Code", color: "#8f7a55" },
    ];
    this.cursors = specs.map((spec, idx) => {
      const el = document.createElement("div");
      el.className = "ghost is-away";
      el.style.setProperty("--tone", spec.color);
      el.style.setProperty("--tag", darkenForContrast(spec.color));
      el.style.color = spec.color;
      el.innerHTML = `${GHOST_SVG}<span class="ghost__tag">${spec.name}</span><span class="ghost__say"></span>`;
      container.append(el);
      const h = homes[idx];
      const startX = h[0] < 0.5 ? -60 : innerWidth + 60;
      const startY = h[1] * innerHeight;
      return {
        el,
        name: spec.name,
        color: spec.color,
        sayEl: el.querySelector(".ghost__say"),
        x: startX,
        y: startY,
        px: startX,
        py: startY,
        mode: "idle",
        target: null,
        home: h,
        sayTimer: 0,
        reach: 90,
      };
    });
    this.note = document.createElement("p");
    this.note.className = "ghosts__note";
    container.append(this.note);

    const measureReach = () => {
      for (const c of this.cursors) {
        c.reach = 18 + (c.el.querySelector(".ghost__tag")?.offsetWidth || 48) + 12;
      }
    };
    measureReach();
    document.fonts?.ready.then(measureReach);
  }

  place(idx, x, y, snap = false) {
    const c = this.cursors[idx];
    if (!c) return;
    c.mode = "placed";
    c.px = x;
    c.py = y;
    if (snap) {
      c.x = x;
      c.y = y;
    }
  }

  follow(idx, el) {
    const c = this.cursors[idx];
    if (!c || !el) return;
    c.mode = "follow";
    c.target = el;
  }

  idle(idx) {
    const c = this.cursors[idx];
    if (!c) return;
    c.mode = "idle";
    c.target = null;
  }

  say(idx, text, duration = 2800) {
    const c = this.cursors[idx];
    if (!c) return;
    if (this.phone.matches) {
      this.note.innerHTML = "<b></b> <span></span>";
      const bEl = this.note.querySelector("b");
      bEl.textContent = c.name;
      bEl.style.color = darkenForContrast(c.color);
      this.note.querySelector("span").textContent = text;
      this.note.classList.add("is-on");
      clearTimeout(this.noteTimer);
      this.noteTimer = setTimeout(() => this.note.classList.remove("is-on"), duration);
      return;
    }
    c.sayEl.textContent = text;
    c.el.classList.add("is-saying");
    clearTimeout(c.sayTimer);
    c.sayTimer = setTimeout(() => c.el.classList.remove("is-saying"), duration);
  }

  tick(dt) {
    this.time += dt;
    const vw = innerWidth;
    const vh = innerHeight;
    this.cursors.forEach((c, idx) => {
      let tx = c.px;
      let ty = c.py;
      let speed = 0.35;
      const targetRect = c.mode === "follow" && c.target ? c.target.getBoundingClientRect() : null;
      if (targetRect && (targetRect.bottom < 0 || targetRect.top > vh)) this.idle(idx);

      if (c.mode === "follow" && targetRect) {
        tx = targetRect.left + targetRect.width * 0.72;
        ty = targetRect.top + Math.min(targetRect.height * 0.35, 90);
        speed = 0.09;
      } else if (c.mode === "idle" && this.present) {
        tx = c.home[0] * vw + Math.sin(this.time * 0.5 + idx * 2) * 40;
        ty = c.home[1] * vh + Math.cos(this.time * 0.37 + idx) * 30;
        speed = 0.03;
      } else if (c.mode === "idle") {
        tx = c.home[0] < 0.5 ? -160 : vw + 160;
        ty = c.y;
        speed = 0.04;
      }

      const away = c.mode === "idle" && !this.present;
      c.el.classList.toggle("is-away", away);
      if (c.mode !== "placed" && !away) {
        tx = clamp(tx, 12, Math.max(12, vw - c.reach));
        ty = clamp(ty, 70, Math.max(70, vh - 110));
      }
      const k = 1 - Math.pow(1 - speed, dt * 60);
      c.x += (tx - c.x) * k;
      c.y += (ty - c.y) * k;
      c.el.style.transform = `translate3d(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px, 0)`;
      c.el.classList.toggle("is-left", c.x > Math.max(vw - 280, vw / 2));
    });
  }
}

const ghostsContainer = document.querySelector(".ghosts");
const ghosts = ghostsContainer && !reducedMotion ? new Ghosts(ghostsContainer) : null;
if (ghosts) {
  const stayEls = [...document.querySelectorAll("[data-ghosts-stay]")];
  const visibleSet = new Set();
  if (stayEls.length && "IntersectionObserver" in window) {
    const gio = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visibleSet.add(e.target);
        else visibleSet.delete(e.target);
      }
      ghosts.present = visibleSet.size > 0;
    });
    stayEls.forEach((el) => gio.observe(el));
  }
}

/* --- Preloader exit --- */
function runLoaderExit() {
  const loader = document.querySelector(".loader");
  if (!loader) return Promise.resolve();
  const cleanup = () => {
    loader.remove();
    html.classList.remove("is-loading");
  };
  if (reducedMotion) {
    loader.style.opacity = "0";
    return new Promise((r) => setTimeout(() => { cleanup(); r(); }, 450));
  }
  const wait = window.sbFilled || Promise.resolve();
  return wait.then(
    () =>
      new Promise((resolve) => {
        loader.classList.add("is-leaving");
        const baseSpans = [...loader.querySelectorAll(".loader__word--base span")];
        const fillSpans = [...loader.querySelectorAll(".loader__word--fill span")];
        const countEl = loader.querySelector(".loader__count");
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

/* --- WebGL Fluid Displacement HeroLiquid (faithful port of FluidCursor + HeroLiquid shaders) --- */
class HeroLiquid {
  constructor(canvas) {
    this.canvas = canvas;
    this.intro = 1;
    this.leave = 0;
    this.tint = 1;
    this.time = 0;
    this.pointer = { x: 0.5, y: 0.5 };
    this.smoothPointer = { x: 0.5, y: 0.5 };
    this.lastPointer = { x: 0.5, y: 0.5 };
    this.hasPointer = false;
    this.sheet = document.createElement("canvas");
    this.lettersAllocated = { w: 0, h: 0 };
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.useGL = this.initGL();
  }

  initGL() {
    const opts = { alpha: true, premultipliedAlpha: true, antialias: false };
    const gl = this.canvas.getContext("webgl2", opts);
    if (!gl) return false;
    const ext = gl.getExtension("EXT_color_buffer_float");
    if (!ext) return false;
    this.gl = gl;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || "shader err");
      return sh;
    };
    const makeProg = (vs, fs) => {
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link err");
      const uniforms = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        uniforms[info.name] = gl.getUniformLocation(p, info.name);
      }
      return { p, u: uniforms };
    };

    try {
      const quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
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
            float speed = length(v);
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

      const makeRT = (filter) => {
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

      this.px = [1 / 110, 1 / 110];
      this.fboSize = [8, 8];
      this.forceScale = [0.1, 0.1];
      this.resize();
      return true;
    } catch {
      return false;
    }
  }

  resize() {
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

  drawLetters(glyphs) {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = this.dpr;
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.sheet.width !== w || this.sheet.height !== h) {
      this.sheet.width = w;
      this.sheet.height = h;
    }
    const ctx = this.sheet.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    if (glyphs.length) {
      const cs = getComputedStyle(glyphs[0]);
      const scaleF = glyphs[0].getBoundingClientRect().height / Math.max(1, glyphs[0].offsetHeight);
      ctx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize) * scaleF * dpr}px ${cs.fontFamily}`;
      ctx.fillStyle = "#fff";
      ctx.textBaseline = "alphabetic";
      for (const el of glyphs) {
        const lr = el.getBoundingClientRect();
        const ch = el.textContent ?? "";
        const m = ctx.measureText(ch);
        const boxH = (m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8) + (m.fontBoundingBoxDescent || parseFloat(cs.fontSize) * 0.2);
        const y = (lr.top - rect.top) * dpr + (lr.height * dpr - boxH) / 2 + (m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8);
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

  pointAt(clientX, clientY) {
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

  runPass(prog, target, w, h, bindFn) {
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

  stepFluid(dtSec) {
    const gl = this.gl;
    const [rw, rh] = this.fboSize;
    const stepScale = clamp(dtSec * 60, 0.25, 1.5);
    const simDt = 0.014 * stepScale;
    const dissipation = Math.pow(0.972, stepScale);
    const bindTex = (unit, tex, uni) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(uni, unit);
    };

    // Advect
    this.runPass(this.progs.advect, this.vel[1].fbo, rw, rh, (u) => {
      bindTex(0, this.vel[0].tex, u.velocity);
      gl.uniform1f(u.dt, simDt);
      gl.uniform1f(u.dissipation, dissipation);
      gl.uniform2f(u.fboSize, rw, rh);
      gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
    });
    [this.vel[0], this.vel[1]] = [this.vel[1], this.vel[0]];

    // Smooth continuous cursor wake with sub-stepped splats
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

    // Divergence
    this.runPass(this.progs.div, this.div.fbo, rw, rh, (u) => {
      bindTex(0, this.vel[0].tex, u.velocity);
      gl.uniform1f(u.dt, simDt);
      gl.uniform2f(u.px, this.px[0], this.px[1]);
      gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
    });

    // Pressure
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

    // Project
    this.runPass(this.progs.proj, this.vel[1].fbo, rw, rh, (u) => {
      bindTex(0, this.prs[0].tex, u.pressure);
      bindTex(1, this.vel[0].tex, u.velocity);
      gl.uniform1f(u.dt, simDt);
      gl.uniform2f(u.px, this.px[0], this.px[1]);
      gl.uniform2f(u.boundarySpace, this.px[0], this.px[1]);
    });
    [this.vel[0], this.vel[1]] = [this.vel[1], this.vel[0]];
  }

  frame(dt) {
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
      gl.uniform3f(u.hot, dark ? 52 / 255 : 0 / 255, dark ? 199 / 255 : 104 / 255, dark ? 151 / 255 : 74 / 255);
      gl.uniform3f(u.paper, 250 / 255, 245 / 255, 236 / 255);
      gl.uniform3f(u.shadowCol, 0 / 255, dark ? 135 / 255 : 104 / 255, dark ? 96 / 255 : 74 / 255);
      gl.uniform2f(u.shadowOff, -offPx / Math.max(1, this.w), (offPx * 1.1) / Math.max(1, this.h));
      gl.uniform1f(u.shadowAlpha, this.tint);
    });
    gl.disable(gl.BLEND);
  }

  frameFallback() {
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
    const drawTint = (color) => {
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

/* --- Hero Init, Build Intro Choreography, Handle Drag & Scroll Leave --- */
function initHero() {
  const section = document.querySelector(".hero");
  const word = document.querySelector(".hero__word");
  const inkCanvas = document.querySelector(".hero__ink");
  const markPath = document.querySelector(".hero__mark path");
  const markEl = document.querySelector(".hero__mark");
  const claim = document.querySelector(".hero__claim");
  if (!section || !word || !inkCanvas || !markPath) return;

  const glyphSpans = [...word.querySelectorAll(":scope > span")].map((sp) => sp.firstElementChild).filter(Boolean);
  const frameEl = section.querySelector(".build__frame");
  const boxEl = section.querySelector(".build__box");
  const sizeEl = section.querySelector(".build__size");
  const paletteEl = section.querySelector(".build__palette");
  const guideEl = section.querySelector(".build__guide");

  const fitWord = () => {
    const split = section.clientWidth < 760;
    word.classList.toggle("is-split", split);
    if (split) {
      word.style.fontSize = `${section.clientWidth * 0.3}px`;
      return;
    }
    word.style.fontSize = "100px";
    const spans = [...word.querySelectorAll(":scope > span")];
    if (!spans.length) return;
    const spanW = spans[spans.length - 1].offsetLeft + spans[spans.length - 1].offsetWidth - spans[0].offsetLeft;
    const innerPad = parseFloat(getComputedStyle(section.querySelector(".hero__inner")).paddingLeft) * 2;
    const avail = section.clientWidth - innerPad;
    if (spanW > 0) word.style.fontSize = `${(100 * avail) / spanW}px`;
  };

  fitWord();
  new ResizeObserver(fitWord).observe(section);
  document.fonts?.ready.then(fitWord);

  let ink = null;
  if (!reducedMotion) {
    ink = new HeroLiquid(inkCanvas);
    section.classList.add("is-ink");
    const syncInk = () => {
      fitWord();
      ink.resize();
      ink.drawLetters(glyphSpans);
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

  const restEls = [...section.querySelectorAll(".hero__kicker > span, .hero__meta > *")];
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
  const placeOverlay = (el, rect) => {
    if (!el) return;
    const sr = section.getBoundingClientRect();
    el.style.transform = `translate(${rect.left - sr.left}px, ${rect.top - sr.top}px)`;
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
  };
  const positionBoxOverlay = (scale = 1) => {
    const gb = glyphBox();
    placeOverlay(boxEl, { left: gb.left - 10, top: gb.top - 10, width: gb.width + 20, height: gb.height + 20 });
    const baseFs = parseFloat(getComputedStyle(word).fontSize);
    if (sizeEl) sizeEl.textContent = `Bricolage · ${Math.round(baseFs * scale)} px`;
  };
  const setWordScale = (scale) => {
    word.style.transform = scale === 1 ? "" : `scale(${scale})`;
    ink?.drawLetters(glyphSpans);
    positionBoxOverlay(scale);
  };
  let pendingDragScale = null;

  let lastMoveTime = -Infinity;
  let lastSweepTime = -Infinity;
  let sweepAlt = true;
  let introPlaying = false;
  let heroVisible = true;
  let activeSweep = null;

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
    if (heroVisible && !introPlaying && !activeSweep && ink && ink.intro === 0 && now - lastMoveTime > 6000 && now - lastSweepTime > 6000) {
      lastSweepTime = now;
      const forward = sweepAlt;
      sweepAlt = !sweepAlt;
      activeSweep = tween(2.4, easePower1InOut, (p) => {
        const wr = word.getBoundingClientRect();
        const prog = forward ? p : 1 - p;
        ink.pointAt(wr.left + wr.width * (0.03 + 0.94 * prog), wr.top + wr.height * (0.5 + 0.28 * Math.sin(p * Math.PI * 3)));
      });
      activeSweep.then(() => {
        activeSweep = null;
      });
    }
  }, 1000);

  // Scroll melt on hero leave
  const updateHeroScroll = () => {
    const sr = section.getBoundingClientRect();
    const prog = clamp(-sr.top / Math.max(1, sr.height * 0.7), 0, 1);
    if (ink) ink.leave = prog;
    const metaFade = clamp(-sr.top / Math.max(1, sr.height * 0.55), 0, 1);
    if (!introPlaying) {
      const k = section.querySelector(".hero__kicker");
      const m = section.querySelector(".hero__meta");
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

  // Interactive box handle drag after intro
  const enableInteractiveBox = () => {
    const state = { scale: 1 };
    let dragging = false;
    let startScale = 1;
    let startDist = 1;
    let activeSpring = null;
    const quips = ["Back on the grid 😉", "Nice, but it was better before", "Pixel-perfect, please", "We spent a long time on that"];
    const center = () => {
      const gb = glyphBox();
      return { x: gb.left + gb.width / 2, y: gb.top + gb.height / 2 };
    };

    section.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      if (dragging) {
        const c = center();
        state.scale = clamp(startScale * (Math.hypot(e.clientX - c.x, e.clientY - c.y) / startDist), 0.35, 1.45);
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
      if (!e.target.closest("[data-handle]")) return;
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

  // Start loader + intro choreography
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
      const padL = parseFloat(getComputedStyle(section.querySelector(".hero__inner")).paddingLeft);
      return { left: sr.left + padL * 0.5, top: sr.top + 74, width: sr.width - padL, height: sr.height - 96 };
    };

    const r0 = targetFrameRect();
    ghosts?.place(0, r0.left, r0.top, true);
    frameEl?.classList.add("is-on");
    placeOverlay(frameEl, { ...r0, width: 0, height: 0 });

    // 0.35s: Draw outer Hero frame
    tween(0.85, easePower2InOut, (v) => {
      const fr = targetFrameRect();
      const w = fr.width * v;
      const h = fr.height * v;
      placeOverlay(frameEl, { left: fr.left, top: fr.top, width: w, height: h });
      ghosts?.place(0, fr.left + w, fr.top + h);
    }, 0.35);

    // 1.20s: Sam comments + ink pours in
    setTimeout(() => {
      const gb = glyphBox();
      ghosts?.place(1, gb.left + gb.width * 0.55, gb.top + gb.height * 0.6);
      ghosts?.say(1, "Bricolage, bold", 1600);
    }, 1200);
    tween(1.1, easePower2Out, (v) => {
      ink.intro = 1 - v;
    }, 1.25);

    // 2.15s - 3.55s: Box appears & Alex scales wordmark 0.42 -> 1
    setTimeout(() => {
      boxEl?.classList.add("is-on");
      setWordScale(0.42);
      const br = boxEl?.getBoundingClientRect();
      if (br) ghosts?.place(0, br.right, br.bottom);
    }, 2150);
    tween(1.05, easePower2InOut, (v) => {
      setWordScale(lerp(0.42, 1, v));
      const br = boxEl?.getBoundingClientRect();
      if (br) ghosts?.place(0, br.right, br.bottom);
    }, 2.5);

    // 3.65s: Palette pops up, picker selects #ff9ec4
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
    tween(0.55, easePower1InOut, (v) => {
      ink.tint = v;
    }, 4.2);

    // 4.75s: Hide palette & box, reveal kicker & meta
    setTimeout(() => {
      paletteEl?.classList.remove("is-on");
      boxEl?.classList.remove("is-on");
      restEls.forEach((el, idx) => {
        tween(0.9, easePower3Out, (v) => {
          el.style.opacity = String(v);
          el.style.transform = `translateY(${20 * (1 - v)}px)`;
        }, idx * 0.08);
      });
    }, 4750);

    // 5.05s - 6.25s: Alex draws orange mark under "won't forget."
    const markPtAt = (t) => {
      const pt = markPath.getPointAtLength(markLen * t);
      const ctm = markPath.getScreenCTM();
      return ctm ? new DOMPoint(pt.x, pt.y).matrixTransform(ctm) : new DOMPoint(0, 0);
    };
    setTimeout(() => {
      const p = markPtAt(0);
      ghosts?.place(0, p.x, p.y);
    }, 5050);
    tween(0.85, easePower2InOut, (v) => {
      markPath.style.strokeDashoffset = String(markLen * (1 - v));
      const p = markPtAt(v);
      ghosts?.place(0, p.x, p.y);
    }, 5.4);

    // 6.25s: Spacing guide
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

    // 6.95s: Clean resting state!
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

  // Main ticker for HeroLiquid + Ghosts
  let lastT = performance.now();
  const loop = (now) => {
    const dt = clamp((now - lastT) / 1000, 0.001, 0.05);
    lastT = now;
    if (pendingDragScale !== null) {
      setWordScale(pendingDragScale);
      pendingDragScale = null;
    }
    if (heroVisible) ink?.frame(dt);
    ghosts?.tick(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// Non-home pages still animate ghosts smoothly if present
if (!document.querySelector(".hero") && ghosts) {
  let lastT = performance.now();
  const loop = (now) => {
    const dt = clamp((now - lastT) / 1000, 0.001, 0.05);
    lastT = now;
    ghosts.tick(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/* --- Work filter (/work) --- */
document.querySelectorAll(".filters button").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filters button").forEach((x) => x.classList.toggle("on", x === btn));
    document.querySelectorAll(".card").forEach((c) => c.classList.toggle("hide", btn.dataset.y !== "all" && c.dataset.y !== btn.dataset.y));
    updateScrollAnimations();
  })
);

/* --- Seamless outro marquee --- */
const outroTrack = document.querySelector(".outro__track");
if (outroTrack && !outroTrack.dataset.cloned) {
  outroTrack.dataset.cloned = "1";
  outroTrack.innerHTML += outroTrack.innerHTML;
}

/* --- Scroll-driven sections (.decide, .team, .ribbon, .process) --- */
const decide = document.querySelector(".decide");
const decideText = document.querySelector(".decide__text");
const decideBoard = document.querySelector(".decide__board");
const decideBoardSize = document.querySelector(".decide__board-size");
const decideFrame = document.querySelector(".decide__frame");
const decideDims = document.querySelector(".decide__dims");
const decideNum = document.querySelector(".decide__num");
const decideLabel = document.querySelector(".decide__label");
const decideFields = [...document.querySelectorAll(".decide__field[data-field]")];
const decideFieldMap = new Map(decideFields.map((el) => [el.dataset.field, el]));
const decideValMap = new Map([...document.querySelectorAll("[data-f]")].map((el) => [el.dataset.f, el]));
const syncDecideBoardSize = () => {
  if (decideBoardSize) {
    decideBoardSize.textContent = innerWidth < 600 ? "iPhone · 390" : innerWidth < 1100 ? "iPad · 834" : "Desktop · 1440";
  }
};
syncDecideBoardSize();
const decideStages = [
  { label: "Size", field: "size", say: "Bigger. Much bigger." },
  { label: "Weight", field: "weight", say: "More weight" },
  { label: "Spacing", field: "spacing", say: "Tighter, it breathes better" },
  { label: "Color", field: "colour", say: "One accent is enough" },
  { label: "Details", field: "detail", say: "Looks good. Ship it ✓" },
];
let lastDecideStage = -1;
let lastDecideP = -1;
let lastDecideDark = null;
let lastTeamP = -1;
let lastProcessP = -1;

const calcMaxDecideFs = () => {
  if (!decideBoard || !decideText) return 60;
  const br = decideBoard.getBoundingClientRect();
  const cs = getComputedStyle(decideBoard);
  const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const availW = Math.max(100, br.width - padX);
  const availH = Math.max(100, br.height - padY - 32);
  const keyText = decideText.querySelector(".decide__key")?.textContent?.trim() || "";
  const rawText = (decideText.textContent ?? "").trim();
  const nbText = keyText ? rawText.replace(keyText, keyText.replace(/\s+/g, "\u00a0")) : rawText;

  const probe = document.createElement("span");
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-family:var(--display);font-size:100px;font-weight:790;font-variation-settings:"opsz" 75;letter-spacing:0';
  decideBoard.append(probe);
  let maxWord = 0;
  for (const w of nbText.split(/\s+/)) {
    probe.textContent = w;
    maxWord = Math.max(maxWord, probe.getBoundingClientRect().width);
  }
  probe.remove();

  const fitW = (availW * 0.96 * 100) / Math.max(1, maxWord);
  const upper = Math.min(availW * (availW < 500 ? 0.135 : 0.1), br.height * 0.15, 132, fitW);
  if (upper <= 16) return 16;

  const boxProbe = document.createElement("div");
  boxProbe.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;width:${availW}px;font-family:var(--display);font-weight:790;font-variation-settings:"opsz" 75;letter-spacing:0;line-height:1.1`;
  boxProbe.textContent = nbText;
  decideBoard.append(boxProbe);
  let lo = 16;
  let hi = upper;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    boxProbe.style.fontSize = `${mid}px`;
    if (boxProbe.getBoundingClientRect().height <= availH) lo = mid;
    else hi = mid;
  }
  boxProbe.remove();
  return lo;
};
let maxDecideFs = calcMaxDecideFs();

const teamStage = document.querySelector(".team__stage");
const teamPin = document.querySelector(".team__pin");
const ribbons = [...document.querySelectorAll(".ribbon")]
  .map((svg) => {
    const el = svg.querySelector("path");
    if (!el) return null;
    const stay = svg.hasAttribute("data-stay");
    const follow = svg.hasAttribute("data-ribbon-follow");
    const join = svg.hasAttribute("data-ribbon-join");
    const owner = svg.closest("[data-ribbon-scope], section, .team__body") || svg;
    const len = el.getTotalLength ? el.getTotalLength() : 1000;
    let samples = null;
    if (follow && el.getPointAtLength) {
      const vbAttr = svg.getAttribute("viewBox")?.trim().split(/[\s,]+/);
      const vbH = svg.viewBox?.baseVal?.height || (vbAttr?.[3] ? parseFloat(vbAttr[3]) : 2700) || 2700;
      samples = [];
      const steps = 160;
      for (let i = 0; i <= steps; i++) {
        const l = (len * i) / steps;
        const pt = el.getPointAtLength(l);
        samples.push({ l, yNorm: clamp(pt.y / vbH, 0, 1) });
      }
    }
    el.style.strokeDasharray = `${len} ${len}`;
    el.style.strokeDashoffset = reducedMotion ? "0" : `${len}`;
    return { svg, el, owner, stay, follow, join, len, samples, curP: null, targetP: 0 };
  })
  .filter(Boolean);

let ribbonRaf = 0;
let ribbonLastTs = 0;
const lenAtYNorm = (rb, yNorm) => {
  const s = rb.samples;
  if (!s || !s.length) return yNorm;
  if (yNorm <= s[0].yNorm) return s[0].l / rb.len;
  for (let i = 1; i < s.length; i++) {
    if (yNorm <= s[i].yNorm) {
      const prev = s[i - 1];
      const cur = s[i];
      const span = Math.max(1e-6, cur.yNorm - prev.yNorm);
      const t = clamp((yNorm - prev.yNorm) / span, 0, 1);
      return lerp(prev.l, cur.l, t) / rb.len;
    }
  }
  return 1;
};
const applyRibbonOffset = (rb) => {
  const offset = rb.stay || rb.follow ? rb.len * (1 - rb.curP) : rb.len * (1 - 2 * rb.curP);
  rb.el.style.strokeDashoffset = offset.toFixed(2);
};
const outroSec = document.getElementById("outro");
const outroBtn = outroSec?.querySelector(".outro__button");
const outroRb = ribbons.find((rb) => rb.owner === outroSec);
const layoutOutroRibbon = () => {
  if (!outroSec || !outroRb) return;
  const w = outroSec.clientWidth || window.innerWidth || 1440;
  const h = outroSec.clientHeight || window.innerHeight || 900;
  const btnR = (outroBtn?.offsetWidth || 180) * 0.5;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const strokeHalf = w < 760 ? 11 : 23;
  const R = Math.min(w * 0.42, h * 0.36, btnR * 1.42 + strokeHalf + Math.max(22, btnR * 0.24));
  const outroSizeEl = outroBtn?.querySelector(".outro__size");
  if (outroSizeEl && outroBtn?.offsetWidth) {
    const px = Math.round(outroBtn.offsetWidth);
    outroSizeEl.textContent = `${px} × ${px}`;
  }
  const k = R * 0.55228475;
  outroRb.svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  outroRb.svg.removeAttribute("preserveAspectRatio");
  const d = [
    `M -80 ${(h * 0.9).toFixed(1)}`,
    `C ${(cx - R - w * 0.16).toFixed(1)} ${(h * 0.96).toFixed(1)} ${(cx - R).toFixed(1)} ${(cy + R * 1.15).toFixed(1)} ${(cx - R).toFixed(1)} ${cy.toFixed(1)}`,
    `C ${(cx - R).toFixed(1)} ${(cy - k).toFixed(1)} ${(cx - k).toFixed(1)} ${(cy - R).toFixed(1)} ${cx.toFixed(1)} ${(cy - R).toFixed(1)}`,
    `C ${(cx + k).toFixed(1)} ${(cy - R).toFixed(1)} ${(cx + R).toFixed(1)} ${(cy - k).toFixed(1)} ${(cx + R).toFixed(1)} ${cy.toFixed(1)}`,
    `C ${(cx + R).toFixed(1)} ${(cy + k).toFixed(1)} ${(cx + k).toFixed(1)} ${(cy + R).toFixed(1)} ${cx.toFixed(1)} ${(cy + R).toFixed(1)}`,
    `C ${(cx - k).toFixed(1)} ${(cy + R).toFixed(1)} ${(cx - R).toFixed(1)} ${(cy + k).toFixed(1)} ${(cx - R).toFixed(1)} ${cy.toFixed(1)}`,
    `C ${(cx - R).toFixed(1)} ${(cy - k).toFixed(1)} ${(cx - k).toFixed(1)} ${(cy - R).toFixed(1)} ${cx.toFixed(1)} ${(cy - R).toFixed(1)}`,
    `C ${(cx + R * 1.45).toFixed(1)} ${(cy - R).toFixed(1)} ${(w * 0.78).toFixed(1)} ${(h * 0.16).toFixed(1)} ${(w + 80).toFixed(1)} ${(h * 0.08).toFixed(1)}`,
  ].join(" ");
  outroRb.el.setAttribute("d", d);
  outroRb.len = outroRb.el.getTotalLength ? outroRb.el.getTotalLength() : outroRb.len;
  outroRb.el.style.strokeDasharray = `${outroRb.len} ${outroRb.len}`;
  if (outroRb.curP === null) {
    outroRb.el.style.strokeDashoffset = reducedMotion ? "0" : `${outroRb.len}`;
  } else {
    applyRibbonOffset(outroRb);
  }
};
if (outroSec && outroRb) {
  layoutOutroRibbon();
  new ResizeObserver(layoutOutroRibbon).observe(outroSec);
}
if (outroSec && outroBtn && !reducedMotion && window.matchMedia("(pointer: fine)").matches) {
  const outroContent = outroBtn.querySelector(".outro__content");
  let tx = 0, ty = 0, cx = 0, cy = 0, magRaf = 0;
  const stepOutroMag = () => {
    cx += (tx - cx) * 0.2;
    cy += (ty - cy) * 0.2;
    outroBtn.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
    if (outroContent) {
      outroContent.style.transform = `translate3d(${(cx * 0.35).toFixed(2)}px, ${(cy * 0.35).toFixed(2)}px, 0)`;
    }
    if (Math.abs(cx - tx) > 0.05 || Math.abs(cy - ty) > 0.05) {
      magRaf = requestAnimationFrame(stepOutroMag);
    } else {
      cx = tx;
      cy = ty;
      outroBtn.style.transform = tx === 0 && ty === 0 ? "" : `translate3d(${tx}px, ${ty}px, 0)`;
      if (outroContent) outroContent.style.transform = tx === 0 && ty === 0 ? "" : `translate3d(${(tx * 0.35).toFixed(2)}px, ${(ty * 0.35).toFixed(2)}px, 0)`;
      magRaf = 0;
    }
  };
  const kickOutroMag = () => {
    if (!magRaf) magRaf = requestAnimationFrame(stepOutroMag);
  };
  outroSec.addEventListener("pointermove", (e) => {
    const sRect = outroSec.getBoundingClientRect();
    const ox = sRect.left + sRect.width * 0.5;
    const oy = sRect.top + sRect.height * 0.5;
    const dx = e.clientX - ox;
    const dy = e.clientY - oy;
    const dist = Math.hypot(dx, dy);
    const btnR = (outroBtn.offsetWidth || 194) * 0.5;
    const range = Math.max(btnR * 1.9, 200);
    if (dist < range) {
      const mag = Math.min(14, dist * 0.2) * Math.sqrt(1 - dist / range);
      const inv = dist > 0.001 ? 1 / dist : 0;
      tx = dx * inv * mag;
      ty = dy * inv * mag;
    } else {
      tx = 0;
      ty = 0;
    }
    kickOutroMag();
  }, { passive: true });
  outroSec.addEventListener("pointerleave", () => {
    tx = 0;
    ty = 0;
    kickOutroMag();
  });
}
const stepRibbons = (now) => {
  const dt = ribbonLastTs ? Math.min((now - ribbonLastTs) / 1000, 0.05) : 1 / 60;
  ribbonLastTs = now;
  const k = 1 - Math.exp(-9 * dt);
  let active = false;
  for (const rb of ribbons) {
    if (Math.abs(rb.curP - rb.targetP) > 0.0005) {
      rb.curP = lerp(rb.curP, rb.targetP, k);
      active = true;
    } else {
      rb.curP = rb.targetP;
    }
    applyRibbonOffset(rb);
  }
  if (active) {
    ribbonRaf = requestAnimationFrame(stepRibbons);
  } else {
    ribbonRaf = 0;
    ribbonLastTs = 0;
  }
};

const processMap = document.querySelector(".process__map");
const processSvg = processMap?.querySelector(".process__line");
const processRoute = processMap?.querySelector(".process__route");
const processTrail = processMap?.querySelector(".process__trail");
const processRider = processMap?.querySelector(".process__rider");
const processSteps = [...document.querySelectorAll(".process .step")];

const PROCESS_WAYPOINTS = [
  [205, 0], [228, 66], [292, 118], [372, 162], [445, 182], [520, 172], [554, 135], [530, 98], [470, 79], [412, 92], [380, 132], [372, 190], [386, 245], [406, 290],
  0, [410, 318], [394, 352], [345, 388], [298, 428], [275, 478], [292, 528], [336, 552], [430, 552], [560, 535], [680, 536], [752, 556], [838, 548], [853, 515], [834, 482], [796, 482], [777, 515], [796, 548], [884, 562], [930, 578], [960, 600],
  1, [963, 640], [952, 684], [902, 722], [800, 755], [690, 776], [590, 798], [512, 816], [462, 846], [430, 886],
  2, [421, 940], [442, 990], [500, 1024], [570, 1032], [642, 1014], [705, 992], [770, 966],
  3, [796, 930], [772, 897], [730, 888], [698, 910], [688, 958], [686, 1012], [683, 1062], [668, 1092], [652, 1118], [650, 1170],
  4, [655, 1235], [660, 1330],
];
const PROCESS_SIDES = ["right", "right", "left", "right", "left"];

const rawProcessPoints = [];
const stationVertexIdx = [];
for (const item of PROCESS_WAYPOINTS) {
  if (typeof item === "number") stationVertexIdx[item] = rawProcessPoints.length;
  else rawProcessPoints.push({ x: item[0], y: item[1] });
}
const maxRawProcessY = Math.max(...rawProcessPoints.map((pt) => pt.y));

let processRouteLen = 0;
let stationLengths = [];

function buildCatmullSegments(pts) {
  const fmt = (pt) => `${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    segs.push(` C ${fmt(c1)} ${fmt(c2)} ${fmt(p2)}`);
  }
  return segs;
}

function layoutProcessMap() {
  if (!processMap || !processSvg || !processRoute || !processTrail) return;
  const desktop = innerWidth >= 900;
  if (!desktop) {
    processMap.classList.remove("is-drawn");
    processMap.classList.toggle("is-riding", !reducedMotion);
    if (processRider) processRider.style.display = reducedMotion ? "none" : "";
    processMap.style.height = "";
    processMap.style.minHeight = "";
    processSteps.forEach((step) => {
      step.style.left = "";
      step.style.top = "";
      step.style.right = "";
      step.style.removeProperty("--shift");
      step.classList.remove("is-reached");
    });

    const mapRect = processMap.getBoundingClientRect();
    const w = Math.round(mapRect.width || innerWidth || 390);
    const h = Math.round(mapRect.height || 600);
    const dotPts = [];
    for (const step of processSteps) {
      const dot = step.querySelector(".step__dot");
      if (!dot) continue;
      const dr = dot.getBoundingClientRect();
      dotPts.push({
        x: dr.left - mapRect.left + dr.width * 0.5,
        y: dr.top - mapRect.top + dr.height * 0.5,
      });
    }
    if (!dotPts.length) return;

    const mobilePts = [];
    const mobileStationIdx = [];
    mobilePts.push({ x: dotPts[0].x + 8, y: 0 });
    for (let i = 0; i < dotPts.length; i++) {
      mobileStationIdx.push(mobilePts.length);
      mobilePts.push(dotPts[i]);
      if (i < dotPts.length - 1) {
        const a = dotPts[i];
        const b = dotPts[i + 1];
        const sway = (i % 2 === 0 ? 1 : -1) * 9;
        mobilePts.push({ x: lerp(a.x, b.x, 0.35) + sway, y: lerp(a.y, b.y, 0.35) });
        mobilePts.push({ x: lerp(a.x, b.x, 0.7) - sway * 0.7, y: lerp(a.y, b.y, 0.7) });
      }
    }
    const lastDot = dotPts[dotPts.length - 1];
    mobilePts.push({ x: lastDot.x - 6, y: Math.max(lastDot.y + 32, h - 8) });

    processSvg.removeAttribute("viewBox");
    processSvg.removeAttribute("preserveAspectRatio");
    processSvg.setAttribute("width", String(w));
    processSvg.setAttribute("height", String(h));

    const segs = buildCatmullSegments(mobilePts);
    let d = `M ${mobilePts[0].x.toFixed(1)} ${mobilePts[0].y.toFixed(1)}`;
    stationLengths = [];
    segs.forEach((seg, idx) => {
      d += seg;
      if (mobileStationIdx.includes(idx + 1)) {
        processTrail.setAttribute("d", d);
        stationLengths.push(processTrail.getTotalLength());
      }
    });
    processRoute.setAttribute("d", d);
    processTrail.setAttribute("d", d);
    processRouteLen = processTrail.getTotalLength();
    processTrail.style.strokeDasharray = `${processRouteLen}`;
    lastProcessP = -1;
    return;
  }

  processMap.classList.add("is-drawn");
  processMap.classList.toggle("is-riding", !reducedMotion);
  if (processRider) processRider.style.display = reducedMotion ? "none" : "";

  const w = processMap.clientWidth || 1440;
  const scale = w / 1400;
  const scaledPts = rawProcessPoints.map((pt) => ({ x: pt.x * scale, y: pt.y * scale }));
  const h = Math.round(maxRawProcessY * scale);

  processMap.style.height = `${h}px`;
  processMap.style.minHeight = "";
  processSvg.removeAttribute("viewBox");
  processSvg.removeAttribute("preserveAspectRatio");
  processSvg.setAttribute("width", String(w));
  processSvg.setAttribute("height", String(h));

  const segs = buildCatmullSegments(scaledPts);
  let d = `M ${scaledPts[0].x} ${scaledPts[0].y}`;
  stationLengths = [];
  segs.forEach((seg, idx) => {
    d += seg;
    if (stationVertexIdx.includes(idx + 1)) {
      processTrail.setAttribute("d", d);
      stationLengths.push(processTrail.getTotalLength());
    }
  });
  processRoute.setAttribute("d", d);
  processTrail.setAttribute("d", d);
  processRouteLen = processTrail.getTotalLength();
  processTrail.style.strokeDasharray = `${processRouteLen}`;

  const curveSamples = [];
  for (let s = 0; s < processRouteLen; s += 5) {
    const pt = processRoute.getPointAtLength(s);
    curveSamples.push({ x: pt.x, y: pt.y });
  }

  const placedBoxes = [];
  const boxesOverlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  processSteps.forEach((step, idx) => {
    const pt = scaledPts[stationVertexIdx[idx]];
    if (!pt) return;

    const placeStep = (side, shift) => {
      step.dataset.side = side;
      step.style.top = `${pt.y + shift}px`;
      step.style.left = side === "right" ? `${pt.x}px` : "";
      step.style.right = side === "left" ? `${w - pt.x}px` : "";
      step.style.setProperty("--shift", `${shift}px`);
    };

    const measureStepLines = (side) => {
      placeStep(side, 0);
      const sr = step.getBoundingClientRect();
      const anchorX = side === "right" ? sr.left : sr.right;
      const lineRects = [];
      for (const child of step.querySelectorAll(":scope > :not(.step__dot)")) {
        const range = document.createRange();
        range.selectNodeContents(child);
        lineRects.push(...range.getClientRects());
      }
      lineRects.sort((a, b) => a.top - b.top);
      return lineRects.map((rect, i) => ({
        left: rect.left - anchorX - 8,
        right: rect.right - anchorX + 8,
        top: (i ? Math.min(rect.top, lineRects[i - 1].bottom) : rect.top) - sr.top - 6,
        bottom: rect.bottom - sr.top + 6,
      }));
    };

    const prefSide = PROCESS_SIDES[idx] || "right";
    const stepH = step.offsetHeight || 160;
    const stepW = step.offsetWidth || 320;
    let best = { side: prefSide, shift: 0, cost: Infinity };

    for (const side of [prefSide, prefSide === "right" ? "left" : "right"]) {
      const relLines = measureStepLines(side);
      const relMinLeft = relLines.length ? Math.min(...relLines.map((b) => b.left)) : side === "right" ? 0 : -stepW;
      const relMaxRight = relLines.length ? Math.max(...relLines.map((b) => b.right)) : side === "right" ? stepW : 0;
      const relMinTop = relLines.length ? Math.min(0, ...relLines.map((b) => b.top)) : 0;
      const relMaxBottom = relLines.length ? Math.max(stepH, ...relLines.map((b) => b.bottom)) : stepH;

      for (let mul = -0.7; mul <= 0.41; mul += 0.05) {
        const shift = Math.round(mul * stepH);
        const topY = pt.y - 10 + shift;
        const absLines = relLines.map((b) => ({
          left: pt.x + b.left,
          right: pt.x + b.right,
          top: topY + b.top,
          bottom: topY + b.bottom,
        }));
        if (absLines.some((b) => b.left < 0 || b.right > w)) continue;

        const candBox = {
          left: pt.x + relMinLeft - 12,
          right: pt.x + relMaxRight + 12,
          top: topY + relMinTop - 16,
          bottom: topY + relMaxBottom + 16,
        };
        const curveHits = curveSamples.filter((sp) => absLines.some((b) => sp.x > b.left && sp.x < b.right && sp.y > b.top && sp.y < b.bottom)).length;
        const siblingHits = placedBoxes.filter((prev) => boxesOverlap(candBox, prev)).length;
        const edgePenalty = topY < 0 || topY + stepH > h + 80 ? 2000 : 0;
        const cost = siblingHits * 50000 + curveHits * 1000 + Math.abs(shift) + (side === prefSide ? 0 : 40) + edgePenalty;
        if (cost < best.cost) {
          best = { side, shift, cost, box: candBox };
        }
      }
    }

    placeStep(best.side, best.shift);
    if (best.box) {
      placedBoxes.push(best.box);
    } else {
      const boxLeft = best.side === "right" ? pt.x : pt.x - stepW;
      placedBoxes.push({ left: boxLeft - 12, right: boxLeft + stepW + 12, top: pt.y - 26 + best.shift, bottom: pt.y + stepH + best.shift + 16 });
    }
  });
}

function updateScrollAnimations() {
  const vh = innerHeight || 900;

  if (decide && decideText) {
    const r = decide.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - vh), 0, 1);
    const dark = isDarkTheme();
    const forceDecide = lastDecideP < 0;

    if (p !== lastDecideP || dark !== lastDecideDark) {
      lastDecideP = p;
      lastDecideDark = dark;

      const s = [0, 1, 2, 3, 4].map((idx) => easePower2InOut(clamp(p * 5 - idx, 0, 1)));
      const fs = lerp(16, maxDecideFs, s[0]);
      const wght = Math.round(lerp(400, 790, s[1]));
      const opsz = Math.round(clamp(fs * 0.75, 12, 96));
      const ls = lerp(0, -0.05, s[2]);
      const lh = lerp(lerp(1.5, 1.1, s[0]), 0.92, s[2]);
      const keyHex = mixHex(dark ? "#faf5ec" : "#1d2b25", dark ? "#34c797" : "#00684a", s[3]);
      const boardHex = mixHex(dark ? "#1d2b25" : "#ffffff", dark ? "#131d19" : "#faf5ec", s[3]);

      decideText.style.setProperty("--fs", fs.toFixed(2));
      decideText.style.setProperty("--wght", String(wght));
      decideText.style.setProperty("--opsz", String(opsz));
      decideText.style.setProperty("--ls", ls.toFixed(4));
      decideText.style.setProperty("--lh", lh.toFixed(3));
      decideText.style.setProperty("--draw", s[4].toFixed(3));
      decide.style.setProperty("--key", keyHex);
      decideBoard?.style.setProperty("--board", boardHex);

      const stageIdx = p < 0.02 ? -1 : Math.min(decideStages.length - 1, Math.floor(p * 5));
      if (stageIdx !== lastDecideStage) {
        lastDecideStage = stageIdx;
        if (decideNum) decideNum.textContent = stageIdx < 0 ? "00" : "0" + (stageIdx + 1);
        if (decideLabel) decideLabel.textContent = stageIdx < 0 ? "Raw draft" : decideStages[stageIdx].label;
        decideFields.forEach((f) => f.classList.toggle("is-active", stageIdx >= 0 && f.dataset.field?.startsWith(decideStages[stageIdx].field)));
        if (stageIdx < 0) {
          ghosts?.idle(1);
          ghosts?.idle(0);
        } else if (r.top <= 0 && r.bottom >= vh * 0.5) {
          const st = decideStages[stageIdx];
          const fieldEl = decideFieldMap.get(st.field);
          if (fieldEl) ghosts?.follow(1, fieldEl);
          ghosts?.say(1, st.say, 2200);
          if (stageIdx === decideStages.length - 1) {
            ghosts?.follow(0, decideText);
            setTimeout(() => ghosts?.say(0, "And I'll build it 👀", 2400), 1200);
          }
        }
      }

      const setF = (k, val) => {
        const el = decideValMap.get(k);
        if (el) el.textContent = val;
      };
      setF("size", String(Math.round(fs)));
      setF("w", String(Math.round(wght / 10) * 10));
      setF("ls", (ls * 100).toFixed(1) + "%");
      setF("lh", Math.round(lh * 100) + "%");
      setF("col", keyHex.toLowerCase());
      setF("det", s[4] > 0.02 ? `${Math.round(s[4] * 100)}%` : "Off");

      if (decideBoard && decideFrame && ((r.bottom > 0 && r.top < vh) || forceDecide)) {
        const br = decideBoard.getBoundingClientRect();
        const tr = decideText.getBoundingClientRect();
        const pad = 6;
        decideFrame.style.width = `${Math.round(tr.width + pad * 2)}px`;
        decideFrame.style.height = `${Math.round(tr.height + pad * 2)}px`;
        decideFrame.style.transform = `translate(${Math.round(tr.left - br.left - pad)}px, ${Math.round(tr.top - br.top - pad)}px)`;
        if (decideDims) decideDims.textContent = `${Math.round(tr.width)} × ${Math.round(tr.height)}`;
      }
    }
  }

  if (teamStage && teamPin) {
    const r = teamStage.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - vh), 0, 1);
    if (p !== lastTeamP) {
      lastTeamP = p;
      const enter = easePower3Out(clamp(p / 0.55, 0, 1));
      const xEnter = easeOutBack(clamp((p - 0.16) / 0.44, 0, 1));
      const exit = clamp((p - 0.85) / 0.15, 0, 1);
      const [wordA, xEl, wordB] = teamPin.children;
      if (wordA) wordA.style.transform = `translateX(${((1 - enter) * -140).toFixed(2)}%) scale(${(1 + exit * 0.06).toFixed(3)})`;
      if (wordB) wordB.style.transform = `translateX(${((1 - enter) * 140).toFixed(2)}%) scale(${(1 + exit * 0.06).toFixed(3)})`;
      if (xEl) xEl.style.transform = `rotate(${((1 - xEnter) * -180).toFixed(1)}deg) scale(${Math.max(0, xEnter).toFixed(3)})`;
      teamPin.style.opacity = String(1 - exit * 0.7);
    }
  }

  if (!reducedMotion && ribbons.length) {
    let needsAnim = false;
    for (const rb of ribbons) {
      const r = rb.owner.getBoundingClientRect();
      if (rb.follow) {
        const yNorm = clamp((vh * 0.56 - r.top) / Math.max(1, r.height - vh * 0.2), 0, 1);
        rb.targetP = lenAtYNorm(rb, yNorm);
      } else if (rb.join) {
        const span = Math.max(1, 0.58 * vh + r.height * 0.45);
        rb.targetP = clamp((1.04 * vh - r.top) / span, 0, 1);
      } else {
        const span = rb.stay ? Math.max(1, 0.35 * vh + r.height * 0.5) : Math.max(1, 0.7 * vh + r.height);
        rb.targetP = clamp((0.85 * vh - r.top) / span, 0, 1);
      }
      if (rb.curP === null) {
        rb.curP = rb.targetP;
        applyRibbonOffset(rb);
      } else if (Math.abs(rb.curP - rb.targetP) > 0.0005) {
        needsAnim = true;
      }
    }
    if (needsAnim && !ribbonRaf) {
      ribbonLastTs = 0;
      ribbonRaf = requestAnimationFrame(stepRibbons);
    }
  }

  if (processMap && processRoute && processTrail && processRouteLen > 0) {
    const r = processMap.getBoundingClientRect();
    const triggerY = innerWidth < 900 ? vh * 0.62 : vh * 0.65;
    const spanOffset = innerWidth < 900 ? vh * 0.12 : vh * 0.05;
    const p = reducedMotion ? 1 : clamp((triggerY - r.top) / Math.max(1, r.height - spanOffset), 0, 1);
    if (p !== lastProcessP) {
      lastProcessP = p;
      const drawnLen = processRouteLen * p;
      processTrail.style.strokeDashoffset = String(processRouteLen - drawnLen);
      if (!reducedMotion && processRider) {
        const pt = processTrail.getPointAtLength(drawnLen);
        processRider.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
      }
      processSteps.forEach((step, idx) => {
        const targetLen = stationLengths[idx] ?? processRouteLen;
        step.classList.toggle("is-reached", reducedMotion || drawnLen >= targetLen - 2);
      });
    }
  }
}

let scrollRaf = 0;
const scheduleTick = () => {
  if (scrollRaf) return;
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = 0;
    updateScrollAnimations();
  });
};
addEventListener("scroll", scheduleTick, { passive: true });
addEventListener("resize", () => {
  maxDecideFs = calcMaxDecideFs();
  syncDecideBoardSize();
  layoutProcessMap();
  lastDecideP = -1;
  lastTeamP = -1;
  lastProcessP = -1;
  scheduleTick();
});
document.fonts?.ready.then(() => {
  maxDecideFs = calcMaxDecideFs();
  syncDecideBoardSize();
  layoutProcessMap();
  lastDecideP = -1;
  lastTeamP = -1;
  lastProcessP = -1;
  scheduleTick();
});

/* --- Footer WebGL visual effects (FooterCodeHands + FooterFluidField + sticky over-scroll) --- */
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

const vAdd = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const vCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vUnit = (a) => {
  const m = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / m, a[1] / m, a[2] / m];
};
const vTurn = (v, axis, ang) => {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const k = vDot(axis, v) * (1 - c);
  const cr = vCross(axis, v);
  return [v[0] * c + cr[0] * s + axis[0] * k, v[1] * c + cr[1] * s + axis[1] * k, v[2] * c + cr[2] * s + axis[2] * k];
};

function buildCodeHand(cfg) {
  const forward = [Math.cos(cfg.drop), Math.sin(cfg.drop), 0];
  const rightRaw = [-forward[1], forward[0], 0];
  const across = vUnit(vAdd([rightRaw[0] * Math.cos(cfg.tilt), rightRaw[1] * Math.cos(cfg.tilt), 0], [0, 0, Math.sin(cfg.tilt)]));
  const up = vCross(forward, across);
  const root = [0, 0, 0];
  const segs = [];

  const backDir = [-Math.cos(cfg.slope), -Math.sin(cfg.slope), 0];
  const forearm = vAdd(root, backDir, 2.1);
  segs.push([root, 0.29, forearm, 0.43], [forearm, 0.43, vAdd(forearm, backDir, 7.0), 0.5]);

  const knuckles = HAND_FINGERS.map((f) => vAdd(vAdd(root, forward, 0.98 - Math.abs(f.across) * 0.25), across, f.across));
  knuckles.forEach((kn, i) => segs.push([vAdd(root, across, HAND_FINGERS[i].across * 0.55), 0.23, kn, 0.15]));

  let indexTip = root;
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
  let thumbDir = vUnit(vAdd(vAdd([forward[0] * 0.9, forward[1] * 0.9, forward[2] * 0.9], across, 0.42), up, -0.3));
  const thumbAxis = vUnit(vCross(across, thumbDir));
  [0.48, 0.36, 0.28].forEach((len, j) => {
    const tip = vAdd(thumbBase, thumbDir, len);
    segs.push([thumbBase, 0.16 - j * 0.02, tip, 0.14 - j * 0.02]);
    thumbBase = tip;
    thumbDir = vTurn(thumbDir, thumbAxis, -0.35);
  });

  const shift = [cfg.tip[0] - indexTip[0], cfg.tip[1] - indexTip[1], -indexTip[2]];
  return segs.map(([a, ra, b, rb]) => [vAdd(a, shift), ra, vAdd(b, shift), rb]);
}

function createGlHelpers(gl) {
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || "shader err");
    return sh;
  };
  const makeProg = (vs, fs) => {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link err");
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const base = info.name.replace(/\[0\]$/, "");
      u[base] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  };
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const runPass = (prog, target, w, h, bindFn) => {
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

class FooterCodeHands {
  constructor(canvas) {
    this.canvas = canvas;
    this.reach = reducedMotion ? 1 : 0;
    this.time = 0;
    this.near = 0;
    this.nearTarget = 0;
    this.ptr = { x: 0, y: 0 };
    this.cell = { x: 0, y: 0 };
    this.grid = { x: 1, y: 1 };
    this.capA = new Float32Array(42 * 4);
    this.capB = new Float32Array(42 * 4);
    this.useGL = this.initGL();
    if (this.useGL) {
      this.resize();
      document.fonts?.ready.then(() => this.drawGlyphs());
    }
  }

  initGL() {
    const gl = this.canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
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

  resize() {
    if (!this.useGL) return;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const mobile = w < 760;
    const cell = { x: Math.max(5, Math.round((mobile ? 5.5 : 7.5) * dpr)), y: Math.max(8, Math.round((mobile ? 9 : 12.5) * dpr)) };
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

  drawGlyphs() {
    if (!this.useGL || !this.cell.x) return;
    const { x: cw, y: ch } = this.cell;
    this.glyphCanvas.width = cw * 16;
    this.glyphCanvas.height = ch * 6;
    const ctx = this.glyphCanvas.getContext("2d");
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

  pointAt(clientX, clientY) {
    if (clientX === null) {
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

  pose() {
    const t = this.time;
    const s = (freq, ph) => Math.sin(t * freq + ph);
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

  frame(dt) {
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

class FooterFluidField {
  constructor(canvas) {
    this.canvas = canvas;
    this.dpr = 1;
    this.w = 1;
    this.h = 1;
    this.pointer = { x: 0.5, y: 0.5 };
    this.smoothPointer = { x: 0.5, y: 0.5 };
    this.lastPointer = { x: 0.5, y: 0.5 };
    this.hasPointer = false;
    this.maskCanvas = document.createElement("canvas");
    this.maskAllocated = { w: 0, h: 0 };
    this.useGL = this.initGL();
  }

  initGL() {
    const gl = this.canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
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

      const makeRT = (filter) => {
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

      this.fboSize = [8, 8];
      this.px = [1 / 8, 1 / 8];
      this.forceScale = [0.06, 0.12];
      this.resize();
      return true;
    } catch {
      return false;
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.round(w * this.dpr));
    this.canvas.height = Math.max(1, Math.round(h * this.dpr));
    this.w = w;
    this.h = h;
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
    this.forceScale = [clamp((radiusPx * 2) / w, 0.04, 0.35), clamp((radiusPx * 2) / h, 0.08, 0.65)];
  }

  maskLetters(spans) {
    if (!this.useGL || !spans.length) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const w = Math.max(1, Math.round(rect.width * this.dpr));
    const h = Math.max(1, Math.round(rect.height * this.dpr));
    if (this.maskCanvas.width !== w) this.maskCanvas.width = w;
    if (this.maskCanvas.height !== h) this.maskCanvas.height = h;
    const ctx = this.maskCanvas.getContext("2d");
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

  pointAt(clientX, clientY) {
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

  frame(dtSec) {
    if (!this.useGL || !this.canvas.width || !this.canvas.height) return;
    const gl = this.gl;
    const [rw, rh] = this.fboSize;
    const stepScale = clamp(dtSec * 60, 0.25, 1.5);
    const simDt = 0.014 * stepScale;
    const dissipation = Math.pow(0.98, stepScale);
    const bindTex = (unit, tex, uni) => {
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

function initFooterEffects() {
  const foot = document.querySelector(".foot");
  const handsCanvas = document.querySelector(".foot__hands");
  const flowCanvas = document.querySelector(".foot__flow");
  const word = document.querySelector(".foot__word");
  const main = document.querySelector("main");
  if (!foot || !word) return;

  const updateFootOver = () => {
    const over = Math.max(0, foot.offsetHeight - innerHeight);
    foot.style.setProperty("--foot-over", `${Math.round(over)}px`);
  };
  updateFootOver();
  new ResizeObserver(updateFootOver).observe(foot);
  addEventListener("resize", updateFootOver);

  // Split wordmark into individual letter spans for edge-to-edge sizing & pixel-exact fluid masking
  const label = word.dataset.text || word.textContent.trim() || "wahid firnas";
  word.dataset.text = label;
  word.textContent = "";
  const letterSpans = [...label].map((ch) => {
    const sp = document.createElement("span");
    sp.textContent = ch === " " ? "\u00a0" : ch;
    sp.setAttribute("aria-hidden", "true");
    word.append(sp);
    return sp;
  });

  let hands = null;
  let fluid = null;

  const fitFootWord = () => {
    word.style.fontSize = "100px";
    const spanW = letterSpans[letterSpans.length - 1].getBoundingClientRect().right - letterSpans[0].getBoundingClientRect().left;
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
      hands.resize();
      if (reducedMotion) hands.frame(0);
    }).observe(handsCanvas);
  }
  if (flowCanvas && !reducedMotion) {
    fluid = new FooterFluidField(flowCanvas);
    new ResizeObserver(() => {
      fluid.resize();
      fluid.maskLetters(letterSpans);
    }).observe(flowCanvas);
  }
  document.fonts?.ready.then(() => {
    hands?.resize();
    if (reducedMotion) hands?.frame(0);
    fluid?.maskLetters(letterSpans);
  });

  let lastPtrTime = -1e9;
  let lastSweepTime = -1e9;
  let sweepActive = null;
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
      fluid.pointAt(wr.left + wr.width * (0.02 + 0.96 * prog), wr.top + wr.height * (0.48 + 0.2 * Math.sin(raw * Math.PI * 3)));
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

  setInterval(() => {
    const now = performance.now();
    if (!sweepActive && isRevealed() && now - lastPtrTime > 6000 && now - lastSweepTime > 6000) {
      runIdleSweep();
    }
  }, 1000);

  let lastTs = performance.now();
  const loop = (now) => {
    const dt = Math.min((now - lastTs) / 1000, 0.05);
    lastTs = now;
    if (isRevealed()) {
      if (!entered && !reducedMotion && (!main || main.getBoundingClientRect().bottom < window.innerHeight * 0.92)) {
        entered = true;
        if (hands) {
          tween(2.2, easePower3Out, (v) => {
            hands.reach = v;
          });
        }
        setTimeout(() => {
          if (performance.now() - lastPtrTime > 1500) runIdleSweep();
        }, 600);
      }
      if (!reducedMotion) {
        hands?.frame(dt);
        fluid?.frame(dt);
      }
    }
    requestAnimationFrame(loop);
  };
  if (reducedMotion) {
    hands?.frame(0);
  } else {
    requestAnimationFrame(loop);
  }
}

/* --- Contact form (/contact) --- */
function initContactForm() {
  const form = document.getElementById("contact-form");
  if (!form) return;
  const statusEl = form.querySelector(".form__status");
  const planParam = new URLSearchParams(location.search).get("plan");
  if (planParam) {
    const target = [...form.querySelectorAll('input[name="type"]')].find((r) => r.value.toLowerCase() === planParam.toLowerCase());
    if (target) target.checked = true;
  }

  const minEm = { "in-name": 6.5, "in-company": 8.2, "in-when": 4.5, "in-email": 9.2 };
  form.querySelectorAll(".sentence input[type=text], .sentence input[type=email]").forEach((inp) => {
    const base = Object.entries(minEm).find(([cls]) => inp.classList.contains(cls))?.[1] || 6.5;
    const resize = () => {
      inp.style.width = Math.max(base, inp.value.length * 0.62 + 1.2) + "em";
    };
    inp.addEventListener("input", () => {
      inp.classList.remove("is-invalid");
      resize();
    });
    resize();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const hp = form.querySelector('input[name="website"]');
    if (hp && hp.value.trim() !== "") return;

    const nameInp = form.querySelector('input[name="name"]');
    const emailInp = form.querySelector('input[name="email"]');
    const nameVal = nameInp?.value.trim() || "";
    const emailVal = emailInp?.value.trim() || "";
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);

    let firstInvalid = null;
    if (!nameVal) {
      nameInp?.classList.add("is-invalid");
      firstInvalid = nameInp;
    }
    if (!emailOk) {
      emailInp?.classList.add("is-invalid");
      if (!firstInvalid) firstInvalid = emailInp;
    }

    if (firstInvalid) {
      if (statusEl) {
        statusEl.className = "form__status mono is-error";
        statusEl.textContent = !nameVal ? "Please enter your name." : "Please enter a valid email address.";
      }
      firstInvalid.focus();
      return;
    }

    const fd = new FormData(form);
    const company = String(fd.get("company") || "–").trim() || "–";
    const type = String(fd.get("type") || "Website").trim();
    const budget = String(fd.get("budget") || "not sure yet").trim();
    const when = String(fd.get("when") || "flexible").trim() || "flexible";
    const msg = String(fd.get("message") || "").trim();

    let sentServer = false;
    const isLocalStatic = location.hostname === "127.0.0.1" || location.hostname === "localhost" || location.protocol === "file:";
    const action = form.getAttribute("action") || "";
    if (!isLocalStatic && action && action !== "#") {
      try {
        const res = await fetch(action, { method: "POST", body: fd });
        sentServer = res.ok;
      } catch {
        sentServer = false;
      }
    }

    const subject = encodeURIComponent(`Project inquiry (${type}) – ${nameVal}`);
    const bodyText = encodeURIComponent(
      `Name: ${nameVal}\nCompany: ${company}\nProject: ${type}\nBudget: ${budget}\nTimeline: ${when}\nEmail: ${emailVal}\n\nMessage:\n${msg || "–"}`
    );
    const mailHref = `mailto:firnaswahid@gmail.com?subject=${subject}&body=${bodyText}`;

    if (statusEl) {
      statusEl.className = "form__status mono is-ok";
      if (sentServer) {
        statusEl.textContent = `Thanks ${nameVal}! Your inquiry has been sent. I'll reply within 24 hours.`;
      } else {
        const link = document.createElement("a");
        link.href = mailHref;
        link.textContent = "Send directly via email →";
        statusEl.replaceChildren(
          document.createTextNode(`Thanks ${nameVal}! Your details are ready (${type}, ${budget}). `),
          link
        );
      }
    }
  });
}

/* --- Home Work section: floating preview & "live!" ink stroke --- */
function initWorkSection() {
  const workEl = document.querySelector(".work");
  if (!workEl) return;

  // Sequential "live!" SVG stroke draw
  const inkPaths = [...workEl.querySelectorAll(".work__ink path")];
  if (inkPaths.length && !reducedMotion) {
    const lengths = inkPaths.map((p) => p.getTotalLength());
    const total = lengths.reduce((sum, l) => sum + l, 0) || 1;
    inkPaths.forEach((p, i) => {
      p.style.strokeDasharray = String(lengths[i]);
    });
    const applyDraw = (progress) => {
      let offsetAcc = 0;
      inkPaths.forEach((p, i) => {
        const len = lengths[i];
        const w = clamp((progress * total - offsetAcc) / Math.max(1, len), 0, 1);
        p.style.setProperty("--draw-offset", String(len * (1 - w)));
        p.style.visibility = w > 0 ? "" : "hidden";
        offsetAcc += len;
      });
    };
    applyDraw(0);
    let drawn = false;
    const startDraw = () => {
      if (drawn) return;
      drawn = true;
      (window.sbFilled || Promise.resolve()).then(() => {
        tween(1.6, easePower1InOut, (v) => applyDraw(v));
      });
    };
    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            obs.disconnect();
            startDraw();
          }
        },
        { rootMargin: "0px 0px -25% 0px" }
      );
      obs.observe(workEl);
    } else {
      startDraw();
    }
  }

  // Floating project preview card
  const rows = [...workEl.querySelectorAll(".work__row")];
  const preview = workEl.querySelector(".work__preview");
  const img = preview?.querySelector("img");
  if (!rows.length || !preview || !img) return;

  const baseRot = -5;
  let mx = -1;
  let my = -1;
  let lastClientX = 0;
  let rotTimer = 0;
  let activeRow = null;
  let shown = false;

  let curX = 0;
  let curY = 0;
  let targetX = 0;
  let targetY = 0;
  let curScale = 0.6;
  let targetScale = 0.6;
  let curAlpha = 0;
  let targetAlpha = 0;
  let curRot = baseRot;
  let targetRot = baseRot;
  let imgScale = 1;

  let rafId = 0;
  let lastTs = 0;

  preview.style.opacity = "0";
  preview.style.visibility = "hidden";
  preview.style.transform = `translate3d(0px, 0px, 0) rotate(${baseRot}deg) scale(0.6)`;

  const startLoop = () => {
    if (rafId) return;
    lastTs = 0;
    rafId = requestAnimationFrame(step);
  };

  const step = (now) => {
    const dt = lastTs ? Math.min((now - lastTs) / 1000, 0.05) : 1 / 60;
    lastTs = now;

    const posK = 1 - Math.exp(-10 * dt);
    const scaleK = 1 - Math.exp((shown ? -14 : -16) * dt);
    const alphaK = 1 - Math.exp((shown ? -15 : -16) * dt);
    const rotK = 1 - Math.exp(-8 * dt);
    const imgK = 1 - Math.exp(-8 * dt);

    curX = lerp(curX, targetX, posK);
    curY = lerp(curY, targetY, posK);
    curScale = lerp(curScale, targetScale, scaleK);
    curAlpha = lerp(curAlpha, targetAlpha, alphaK);
    curRot = lerp(curRot, targetRot, rotK);
    imgScale = lerp(imgScale, 1, imgK);

    preview.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) rotate(${curRot.toFixed(2)}deg) scale(${curScale.toFixed(4)})`;
    preview.style.opacity = curAlpha.toFixed(3);
    preview.style.visibility = curAlpha > 0.01 ? "visible" : "hidden";
    img.style.transform = `scale(${imgScale.toFixed(4)})`;

    const settled =
      Math.abs(curX - targetX) < 0.2 &&
      Math.abs(curY - targetY) < 0.2 &&
      Math.abs(curScale - targetScale) < 0.002 &&
      Math.abs(curAlpha - targetAlpha) < 0.004 &&
      Math.abs(curRot - targetRot) < 0.02 &&
      Math.abs(imgScale - 1) < 0.002;

    if (!shown && curAlpha <= 0.005) {
      curAlpha = 0;
      curScale = 0.6;
      preview.style.opacity = "0";
      preview.style.visibility = "hidden";
      rafId = 0;
      return;
    }
    if (settled && !shown) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(step);
  };

  const setActiveRow = (row) => {
    if (row === activeRow) return;
    activeRow?.classList.remove("is-active");
    activeRow = row;
    if (!row) {
      shown = false;
      targetScale = 0.6;
      targetAlpha = 0;
      startLoop();
      return;
    }
    row.classList.add("is-active");
    const src = row.dataset.image || "";
    if (src && img.getAttribute("src") !== src) img.src = src;
    if (curAlpha < 0.05) {
      curX = targetX;
      curY = targetY;
    }
    imgScale = 1.12;
    shown = true;
    targetScale = 1;
    targetAlpha = 1;
    startLoop();
  };

  const updatePointer = () => {
    if (mx < 0) return;
    const pw = preview.offsetWidth || 420;
    const ph = preview.offsetHeight || 210;
    const pad = 16;
    targetX = mx + 40 + pw <= window.innerWidth - pad ? mx + 40 : Math.max(pad, mx - 40 - pw);
    targetY = clamp(my - ph * 0.55, pad, Math.max(pad, window.innerHeight - ph - pad));
    const hit = document.elementFromPoint(mx, my)?.closest(".work__row") || null;
    setActiveRow(hit);
    if (shown) startLoop();
  };

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    mx = e.clientX;
    my = e.clientY;
    updatePointer();
    targetRot = baseRot + clamp((e.clientX - lastClientX) * 0.4, -10, 10);
    lastClientX = e.clientX;
    window.clearTimeout(rotTimer);
    rotTimer = window.setTimeout(() => {
      targetRot = baseRot;
      if (shown || curAlpha > 0.01) startLoop();
    }, 120);
  });

  window.addEventListener("scroll", updatePointer, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => {
    mx = -1;
    my = -1;
    setActiveRow(null);
  });
}

/* --- Project detail page (/project) --- */
function initProjectDetail() {
  const dataEl = document.getElementById("projects-data");
  const headEl = document.querySelector(".case-head");
  if (!dataEl || !headEl) return;

  let projects = [];
  try {
    projects = JSON.parse(dataEl.textContent || "[]");
  } catch {
    return;
  }
  if (!projects.length) return;

  const esc = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const slug = new URLSearchParams(location.search).get("p") || headEl.dataset.slug || "";
  let idx = projects.findIndex((item) => item.slug === slug);
  if (idx < 0) idx = 0;

  const p = projects[idx];
  const heroSrc = p.hero || p.image;
  const pageTitle = `${p.title} – Wahid Firnas`;
  document.title = pageTitle.length <= 60 ? pageTitle : `${p.title} – Wahid Firnas`;
  const descText = p.intro
    ? String(p.intro).replace(/\s+/g, " ").trim().slice(0, 155)
    : `${p.title} — project case study by Wahid Firnas.`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", descText);

  // 1. Header & metadata
  const indexEl = headEl.querySelector(".case-head__index");
  if (indexEl) indexEl.textContent = `${String(idx + 1).padStart(2, "0")} / ${String(projects.length).padStart(2, "0")}`;

  const titleEl = headEl.querySelector(".case-head__title");
  if (titleEl) {
    titleEl.setAttribute("aria-label", p.title);
    titleEl.innerHTML = p.title
      .split(" ")
      .map(
        (word) =>
          `<span class="case-head__word" aria-hidden="true">${[...word]
            .map((ch) => `<span class="case-head__ch${/[-–]/.test(ch) ? " case-head__ch--dash" : ""}"><span>${esc(ch)}</span></span>`)
            .join("")}</span>`
      )
      .join(" ");
  }

  const metaEl = headEl.querySelector(".case-head__meta");
  if (metaEl) {
    const metaRows = [["Year", String(p.year)]];
    if (p.services?.length) metaRows.push(["Services", p.services.join(", ")]);
    if (p.tools?.length) metaRows.push(["Tools", p.tools.join(", ")]);
    metaEl.innerHTML =
      metaRows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("") +
      (p.url ? `<div><dt>Live</dt><dd><a href="${esc(p.url)}" target="_blank" rel="noopener">Visit website ↗</a></dd></div>` : "");
  }

  if (!reducedMotion && titleEl) {
    const letters = [...titleEl.querySelectorAll(".case-head__ch > span")];
    const metaBlocks = [...headEl.querySelectorAll(".case-head__top, .case-head__meta > div")];
    letters.forEach((el) => {
      el.style.transform = "translateY(140%)";
    });
    metaBlocks.forEach((el) => {
      el.style.opacity = "0";
      el.style.transform = "translateY(24px)";
      el.style.transition = "opacity .8s var(--ease), transform .8s var(--ease)";
    });
    requestAnimationFrame(() => {
      letters.forEach((el, i) => {
        el.style.transitionDelay = `${i * 0.028}s`;
        el.style.transform = "translateY(0)";
      });
      metaBlocks.forEach((el, i) => {
        el.style.transitionDelay = `${0.35 + i * 0.07}s`;
        el.style.opacity = "1";
        el.style.transform = "none";
      });
    });
  }

  // 2. Hero screenshot
  const shotImg = document.querySelector(".shot__img");
  if (shotImg) {
    shotImg.src = heroSrc;
    shotImg.alt = `Screenshot of ${p.title}`;
  }

  // 3. Intro word reveal on scroll
  const introEl = document.querySelector(".case-intro__text");
  let wordSpans = [];
  if (introEl) {
    const introText = p.intro || `${p.title} — designed and built by Wahid Firnas.`;
    introEl.innerHTML = introText
      .split(" ")
      .map((w) => `<span>${esc(w)}</span>`)
      .join(" ");
    wordSpans = [...introEl.querySelectorAll("span")];
    if (!reducedMotion) {
      wordSpans.forEach((s) => {
        s.style.opacity = "0.14";
      });
    }
  }

  // 4. Story steps
  const storySec = document.querySelector(".case-story");
  const storyStepsEl = document.querySelector(".case-story__steps");
  if (storySec && storyStepsEl && p.story?.length) {
    storySec.hidden = false;
    storyStepsEl.innerHTML = p.story
      .map(
        (step, i) =>
          `<li class="case-story__step"><span class="case-story__num mono">${String(i + 1).padStart(2, "0")}</span><h2 class="case-story__title">${esc(step.title)}</h2><p class="case-story__text">${esc(step.text)}</p></li>`
      )
      .join("");
  }

  // 5. Horizontal views gallery
  const viewsSec = document.querySelector(".views");
  const viewsPin = viewsSec?.querySelector(".views__pin");
  const viewsTrack = viewsSec?.querySelector(".views__track");
  const countTotalEl = viewsSec?.querySelector(".views__count span");
  const countCurEl = viewsSec?.querySelector(".views__count b");
  let gallerySlides = [];
  let maxX = 0;

  const updateViewsLayout = () => {
    if (!viewsSec || !viewsPin || !viewsTrack || viewsSec.hidden || reducedMotion) return;
    const padLeft = parseFloat(getComputedStyle(viewsTrack).paddingLeft || "0");
    maxX = Math.max(0, viewsTrack.scrollWidth - window.innerWidth + padLeft);
    viewsSec.style.height = `${Math.round(viewsPin.offsetHeight + maxX)}px`;
  };

  if (viewsSec && viewsPin && viewsTrack && !p.maintained && p.gallery?.length) {
    const slides = p.gallery.filter((src) => src !== heroSrc);
    if (slides.length) {
      viewsSec.hidden = false;
      viewsTrack.innerHTML = slides
        .map((src, i) => `<figure class="view"><img src="${esc(src)}" alt="View ${i + 1} of ${esc(p.title)}" decoding="async"></figure>`)
        .join("");
      gallerySlides = [...viewsTrack.querySelectorAll(".view")];
      if (countTotalEl) countTotalEl.textContent = String(slides.length).padStart(2, "0");

      if (!reducedMotion) {
        updateViewsLayout();
        const imgs = [...viewsTrack.querySelectorAll("img")];
        Promise.all(imgs.map((imgEl) => (imgEl.decode ? imgEl.decode().catch(() => {}) : Promise.resolve()))).then(updateViewsLayout);
        addEventListener("resize", updateViewsLayout);
      } else {
        viewsTrack.style.overflowX = "auto";
        viewsTrack.style.maxWidth = "100%";
      }
    }
  }

  // 6. Visit live link
  const visitSec = document.querySelector(".visit");
  const visitLink = visitSec?.querySelector(".visit__link");
  const visitHost = visitSec?.querySelector(".visit__host");
  if (visitSec && visitLink && p.url) {
    visitSec.hidden = false;
    visitLink.href = p.url;
    if (visitHost) {
      try {
        visitHost.textContent = new URL(p.url).host.replace(/^www\./, "");
      } catch {
        visitHost.textContent = p.url;
      }
    }
  }

  // 7. Next project link
  const nextIdx = (idx + 1) % projects.length;
  const nextP = projects[nextIdx];
  const nextLink = document.querySelector(".next__link");
  if (nextLink && nextP) {
    nextLink.href = `/project/${nextP.slug}`;
    const nextIdxEl = nextLink.querySelector(".next__index");
    const nextNameEl = nextLink.querySelector(".next__name");
    const nextShotImg = nextLink.querySelector(".next__shot img");
    if (nextIdxEl) nextIdxEl.textContent = `${String(nextIdx + 1).padStart(2, "0")} / ${String(projects.length).padStart(2, "0")}`;
    if (nextNameEl) nextNameEl.textContent = nextP.title;
    if (nextShotImg) {
      nextShotImg.src = nextP.image;
      nextShotImg.alt = nextP.title;
    }
  }

  // Scroll update for intro reveal + horizontal gallery
  let scrollScheduled = false;
  const onProjectScroll = () => {
    scrollScheduled = false;
    const vh = window.innerHeight || 900;

    if (introEl && wordSpans.length && !reducedMotion) {
      const r = introEl.getBoundingClientRect();
      const progress = clamp((vh * 0.85 - r.top) / Math.max(1, vh * 0.35 + r.height), 0, 1);
      const n = wordSpans.length;
      for (let i = 0; i < n; i++) {
        const wProg = clamp(progress * n - i * 0.72, 0, 1);
        wordSpans[i].style.opacity = (0.14 + 0.86 * wProg).toFixed(3);
      }
    }

    if (viewsSec && !viewsSec.hidden && viewsTrack && !reducedMotion) {
      if (!maxX) updateViewsLayout();
      const rect = viewsSec.getBoundingClientRect();
      const progress = maxX > 0 ? clamp(-rect.top / maxX, 0, 1) : 0;
      viewsTrack.style.transform = `translate3d(${(-progress * maxX).toFixed(1)}px, 0, 0)`;
      if (countCurEl) {
        countCurEl.textContent = String(Math.min(gallerySlides.length, Math.floor(progress * gallerySlides.length) + 1)).padStart(2, "0");
      }
      const vw = window.innerWidth || 1440;
      for (const slide of gallerySlides) {
        const sr = slide.getBoundingClientRect();
        const centerDist = clamp((sr.left + sr.width * 0.5 - vw * 0.5) / (vw * 0.65), 0, 1);
        slide.style.transform = `rotate(${(centerDist * 3).toFixed(2)}deg) scale(${(1 - centerDist * 0.08).toFixed(4)})`;
      }
    }
  };

  onProjectScroll();
  window.addEventListener(
    "scroll",
    () => {
      if (scrollScheduled) return;
      scrollScheduled = true;
      requestAnimationFrame(onProjectScroll);
    },
    { passive: true }
  );
}

/* --- /about Page Experience (Portrait Cloud, Manifesto, Lift, Story, Values Deck, Desk Prints, Physics Toolbox) --- */
function initAboutPage() {
  const whoSec = document.querySelector(".who");
  if (!whoSec) return;

  // 1. .who__cloud Particle Portrait
  const cloudCanvas = whoSec.querySelector(".who__cloud");
  const overlayItems = [...whoSec.querySelectorAll(".who__overlay > *")];
  let scatter = 0;

  if (cloudCanvas) {
    const cCtx = cloudCanvas.getContext("2d");
    const off = document.createElement("canvas");
    const oCtx = off.getContext("2d", { willReadFrequently: true });
    if (cCtx && oCtx) {
      let particles = [];
      const addAmbientDust = (list) => {
        for (let i = 0; i < 150; i++) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 0.72 + Math.random() * 0.85;
          list.push({
            nx: Math.cos(ang) * rad,
            ny: Math.sin(ang) * rad * 0.9,
            sx: Math.cos(ang) * 2.4,
            sy: Math.sin(ang) * 2.4,
            dx: Math.cos(ang) * 1.5,
            dy: Math.sin(ang) * 1.5,
            cx: 0,
            cy: 0,
            vx: 0,
            vy: 0,
            size: 1 + Math.random() * 1.5,
            alpha: 1,
            floatAmp: 3.0,
            phase: Math.random() * Math.PI * 2,
            color: i % 4 === 0 ? "#ff9ec4" : i % 3 === 0 ? "#34c797" : i % 5 === 0 ? "#8f7a55" : "rgba(250,245,236,0.5)",
          });
        }
      };

      const buildParticlesFromCanvas = (offW, offH, step, isPhoto) => {
        const imgData = oCtx.getImageData(0, 0, offW, offH).data;
        const list = [];
        const fallbackPalette = ["#faf5ec", "#faf5ec", "#56635c", "#00684a", "#ff9ec4"];
        const halfH = offH * 0.5;
        const halfW = offW * 0.5;
        for (let y = 0; y < offH; y += step) {
          for (let x = 0; x < offW; x += step) {
            const idx = (y * offW + x) * 4;
            const a = imgData[idx + 3];
            if (a > 90 && (isPhoto || Math.random() < 0.72)) {
              const nx = (x - halfW) / halfH;
              const ny = (y - halfH) / halfH;
              const ang = Math.atan2(ny, nx) + (Math.random() - 0.5) * 0.9;
              const mag = 0.6 + Math.random() * 1.4;
              const r = imgData[idx];
              const g = imgData[idx + 1];
              const b = imgData[idx + 2];
              let color;
              let size;
              let alpha = 1;
              let floatAmp = 2.5;
              if (isPhoto) {
                const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                const lift = lum < 90 ? (90 - lum) * 0.42 : 0;
                const rr = Math.min(255, Math.round(r + lift * 0.96));
                const gg = Math.min(255, Math.round(g + lift * 0.96));
                const bb = Math.min(255, Math.round(b + lift * 1.12));
                color = `rgb(${rr},${gg},${bb})`;
                size = (step === 2 ? 1.85 : 2.35) + (lum / 255) * 1.45;
                alpha = Math.min(1, a / 255);
                floatAmp = 1.15;
              } else {
                const isBrand = r < 80 && g > 80;
                color = isBrand ? "#34c797" : fallbackPalette[Math.floor(Math.random() * fallbackPalette.length)];
                size = 1.4 + Math.random() * 1.9;
              }
              list.push({
                nx,
                ny,
                sx: (Math.random() - 0.5) * 2.2,
                sy: (Math.random() - 0.5) * 2.2,
                dx: Math.cos(ang) * mag,
                dy: Math.sin(ang) * mag - 0.2,
                cx: 0,
                cy: 0,
                vx: 0,
                vy: 0,
                size,
                alpha,
                floatAmp,
                phase: Math.random() * Math.PI * 2,
                color,
              });
            }
          }
        }
        addAmbientDust(list);
        particles = list;
      };

      const buildFallbackBust = () => {
        off.width = 240;
        off.height = 240;
        oCtx.clearRect(0, 0, 240, 240);
        oCtx.fillStyle = "#ffffff";
        oCtx.beginPath();
        oCtx.arc(120, 84, 34, 0, Math.PI * 2);
        oCtx.fill();
        oCtx.beginPath();
        oCtx.moveTo(46, 224);
        oCtx.bezierCurveTo(48, 150, 82, 130, 120, 130);
        oCtx.bezierCurveTo(158, 130, 192, 150, 194, 224);
        oCtx.closePath();
        oCtx.fill();
        oCtx.strokeStyle = "#00684a";
        oCtx.lineWidth = 5;
        oCtx.beginPath();
        oCtx.roundRect(92, 74, 23, 15, 5);
        oCtx.roundRect(125, 74, 23, 15, 5);
        oCtx.moveTo(115, 81);
        oCtx.lineTo(125, 81);
        oCtx.stroke();
        buildParticlesFromCanvas(240, 240, 3, false);
      };

      const portraitSrc = cloudCanvas.dataset.portrait || "/assets/about-portrait.png";
      const portraitImg = new Image();
      portraitImg.decoding = "async";
      portraitImg.onload = () => {
        const offW = 200;
        const offH = 266;
        const step = window.innerWidth < 768 ? 3 : 2;
        off.width = offW;
        off.height = offH;
        oCtx.clearRect(0, 0, offW, offH);
        oCtx.drawImage(portraitImg, 0, 0, offW, offH);
        buildParticlesFromCanvas(offW, offH, step, true);
      };
      portraitImg.onerror = buildFallbackBust;
      portraitImg.src = portraitSrc;

      let cw = 0;
      let ch = 0;
      let cdpr = 1;
      const resizeCloud = () => {
        const r = cloudCanvas.getBoundingClientRect();
        cdpr = Math.min(window.devicePixelRatio || 1, 2);
        cw = Math.max(1, r.width);
        ch = Math.max(1, r.height);
        cloudCanvas.width = Math.round(cw * cdpr);
        cloudCanvas.height = Math.round(ch * cdpr);
      };
      resizeCloud();
      new ResizeObserver(resizeCloud).observe(cloudCanvas);

      let assemble = reducedMotion ? 1 : 0;
      let cloudPtr = null;
      let pulse = 0;

      cloudCanvas.addEventListener("pointermove", (e) => {
        const r = cloudCanvas.getBoundingClientRect();
        cloudPtr = { x: e.clientX - r.left, y: e.clientY - r.top };
      });
      cloudCanvas.addEventListener("pointerleave", () => {
        cloudPtr = null;
      });
      cloudCanvas.addEventListener("click", () => {
        pulse = 1;
      });

      if (!reducedMotion && overlayItems.length) {
        overlayItems.forEach((el) => {
          el.style.opacity = "0";
          el.style.transform = "translateY(36px)";
        });
      }

      const startOverlay = () => {
        if (reducedMotion) return;
        tween(2.2, easePower3Out, (v) => {
          assemble = v;
        });
        overlayItems.forEach((el, idx) => {
          tween(1.0, easePower3Out, (v) => {
            el.style.opacity = String(v);
            el.style.transform = `translateY(${((1 - v) * 36).toFixed(1)}px)`;
          }, 0.35 + idx * 0.08);
        });
      };
      if (window.sbFilled?.then) window.sbFilled.then(startOverlay);
      else startOverlay();

      let cloudLast = performance.now();
      const renderCloud = (now) => {
        const dt = clamp((now - cloudLast) / 1000, 0.004, 0.05);
        cloudLast = now;
        const wr = whoSec.getBoundingClientRect();
        if (wr.bottom > 0 && wr.top < (window.innerHeight || 900)) {
          pulse = Math.max(0, pulse - dt * 1.8);
          const tSec = now * 0.001;
          const sc = Math.min(cw * 0.46, ch * 0.41);
          const ox = cw * 0.5;
          const oy = ch * 0.53;
          cCtx.setTransform(cdpr, 0, 0, cdpr, 0, 0);
          cCtx.clearRect(0, 0, cw, ch);

          for (const pt of particles) {
            const bx = lerp(pt.sx * sc, pt.nx * sc, assemble) + pt.dx * sc * 1.45 * scatter;
            const by = lerp(pt.sy * sc, pt.ny * sc, assemble) + pt.dy * sc * 1.45 * scatter;
            const amp = pt.floatAmp ?? 2.5;
            const floatX = Math.sin(tSec * 1.1 + pt.phase) * amp;
            const floatY = Math.cos(tSec * 0.9 + pt.phase) * amp;
            const targetX = ox + bx + floatX;
            const targetY = oy + by + floatY;

            if (!pt.cx && !pt.cy) {
              pt.cx = targetX;
              pt.cy = targetY;
            }
            let ax = (targetX - pt.cx) * 0.14;
            let ay = (targetY - pt.cy) * 0.14;

            if (cloudPtr && !reducedMotion) {
              const rx = pt.cx - cloudPtr.x;
              const ry = pt.cy - cloudPtr.y;
              const dist = Math.hypot(rx, ry) || 1;
              if (dist < 130) {
                const f = Math.pow(1 - dist / 130, 2) * (16 + pulse * 18);
                ax += (rx / dist) * f;
                ay += (ry / dist) * f;
              }
            } else if (pulse > 0.01) {
              ax += pt.dx * pulse * 14;
              ay += pt.dy * pulse * 14;
            }

            pt.vx = (pt.vx + ax) * 0.78;
            pt.vy = (pt.vy + ay) * 0.78;
            pt.cx += pt.vx;
            pt.cy += pt.vy;

            cCtx.globalAlpha = Math.max(0.08, (1 - scatter * 0.7) * (pt.alpha ?? 1));
            cCtx.fillStyle = pt.color;
            cCtx.fillRect(pt.cx - pt.size * 0.5, pt.cy - pt.size * 0.5, pt.size, pt.size);
          }
          cCtx.globalAlpha = 1;
        }
        requestAnimationFrame(renderCloud);
      };
      requestAnimationFrame(renderCloud);
    }
  }

  // 2. Scroll-driven Manifesto, Lift, Story, Desk
  const manifestoText = document.querySelector(".manifesto__text");
  const manifestoWords = [...document.querySelectorAll(".manifesto .m-word")];

  const liftSec = document.querySelector(".lift");
  const liftPin = liftSec?.querySelector(".lift__pin");
  const liftCard = liftSec?.querySelector(".lift__card");
  const liftImgDuo = liftSec?.querySelector(".lift__img--duo");
  const liftImgCol = liftSec?.querySelector(".lift__img--colour");
  const liftCopy = liftSec?.querySelector(".lift__copy");
  const liftTitle = liftSec?.querySelector(".lift__title");
  const liftTitleSpans = [...(liftSec?.querySelectorAll(".lift__title > span > span") || [])];
  const liftRibbon = liftSec?.querySelector(".lift__ribbon");
  const liftRibbonPath = liftRibbon?.querySelector("path");
  let liftRibbonLen = 0;
  let liftBase = null;

  const measureLift = () => {
    if (liftRibbonPath) {
      liftRibbonLen = liftRibbonPath.getTotalLength();
      liftRibbonPath.style.strokeDasharray = `${liftRibbonLen} ${liftRibbonLen}`;
    }
    if (!liftPin || !liftCard) return;
    const prev = {
      pos: liftCard.style.position,
      left: liftCard.style.left,
      top: liftCard.style.top,
      w: liftCard.style.width,
      h: liftCard.style.height,
      tr: liftCard.style.transform,
      br: liftCard.style.borderRadius,
    };
    liftCard.style.position = "";
    liftCard.style.left = "";
    liftCard.style.top = "";
    liftCard.style.width = "";
    liftCard.style.height = "";
    liftCard.style.transform = "";
    liftCard.style.borderRadius = "";
    const pr = liftPin.getBoundingClientRect();
    const cr = liftCard.getBoundingClientRect();
    liftBase = {
      left: cr.left - pr.left,
      top: cr.top - pr.top,
      w: cr.width,
      h: cr.height,
      pinW: pr.width,
      pinH: pr.height,
    };
    liftCard.style.position = prev.pos;
    liftCard.style.left = prev.left;
    liftCard.style.top = prev.top;
    liftCard.style.width = prev.w;
    liftCard.style.height = prev.h;
    liftCard.style.transform = prev.tr;
    liftCard.style.borderRadius = prev.br;
  };
  measureLift();
  addEventListener("resize", measureLift);
  document.fonts?.ready.then(measureLift);

  const storyTextEl = document.querySelector(".story__text");
  const storyWords = [...document.querySelectorAll(".story__word")];

  const deskSec = document.querySelector(".desk");
  const deskTable = deskSec?.querySelector(".desk__table");
  const deskPrints = [...(deskSec?.querySelectorAll(".print") || [])];
  const DESK_Q = [
    [0.02, 0.04, -8],
    [0.27, 0.0, 5],
    [0.54, 0.04, -4],
    [0.76, 0.14, 9],
    [0.06, 0.42, 6],
    [0.34, 0.36, -6],
    [0.59, 0.42, 3],
    [0.75, 0.48, -9],
  ];
  const DESK_Z = [
    [0.0, 0.0, -5],
    [0.48, 0.04, 4],
    [0.03, 0.24, 3],
    [0.46, 0.28, -4],
    [0.0, 0.48, -3],
    [0.48, 0.52, 5],
    [0.24, 0.68, -2],
    [0.02, 0.7, 3],
  ];
  deskPrints.forEach((el, s) => {
    el.style.zIndex = String(s + 1);
  });

  // Certificate lightbox modal
  const certModal = document.getElementById("cert-modal");
  const certImg = document.getElementById("cert-modal-img");
  const certMeta = document.getElementById("cert-modal-meta");
  const certTitle = document.getElementById("cert-modal-title");
  const certLink = document.getElementById("cert-modal-link");
  const certCloseBtn = certModal?.querySelector(".cert-modal__close");
  let lastCertTrigger = null;
  const closeCertModal = () => {
    if (!certModal) return;
    certModal.classList.remove("is-open");
    certModal.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("menu-open");
    if (lastCertTrigger && typeof lastCertTrigger.focus === "function") {
      lastCertTrigger.focus({ preventScroll: true });
    }
    lastCertTrigger = null;
  };
  if (certModal) {
    deskPrints.forEach((btn) => {
      if (!btn.classList.contains("print--cert")) return;
      btn.addEventListener("click", () => {
        const title = btn.dataset.certTitle || "";
        const issuer = btn.dataset.certIssuer || "";
        const year = btn.dataset.certYear || "";
        const image = btn.dataset.certImage || "";
        const url = btn.dataset.certUrl || "";
        lastCertTrigger = btn;
        if (certImg) {
          certImg.src = image;
          certImg.alt = `Certificate: ${title}`;
        }
        if (certMeta) certMeta.textContent = [issuer, year].filter(Boolean).join(" · ");
        if (certTitle) certTitle.textContent = title;
        if (certLink) {
          if (url) {
            certLink.href = url;
            certLink.hidden = false;
          } else {
            certLink.hidden = true;
          }
        }
        certModal.classList.add("is-open");
        certModal.setAttribute("aria-hidden", "false");
        document.documentElement.classList.add("menu-open");
        certCloseBtn?.focus({ preventScroll: true });
      });
    });
    certModal.querySelectorAll("[data-cert-close]").forEach((el) => el.addEventListener("click", closeCertModal));
    window.addEventListener("keydown", (e) => {
      if (!certModal.classList.contains("is-open")) return;
      if (e.key === "Escape") {
        closeCertModal();
        return;
      }
      if (e.key === "Tab") {
        const focusables = [...certModal.querySelectorAll('a[href]:not([hidden]), button:not([disabled]):not([hidden])')].filter(
          (el) => el.offsetParent !== null || getComputedStyle(el).position === "fixed"
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || !certModal.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !certModal.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  // 3. Interactive .values Draggable Card Deck
  const valuesSec = document.querySelector(".values");
  const deckEl = valuesSec?.querySelector(".deck");
  const nextBtn = valuesSec?.querySelector(".values__next");
  let deckCards = [...(deckEl?.querySelectorAll(".deck__card") || [])];
  let deckBusy = false;
  let valuesCueDone = false;

  const layoutDeck = (animate = false) => {
    deckCards.forEach((card, i) => {
      const y = i * 14;
      const rot = i === 0 ? 0 : (i % 2 ? 1 : -1) * (2 + i);
      const scale = 1 - i * 0.04;
      card.style.transition = animate
        ? "transform .55s cubic-bezier(.16,1,.3,1), opacity .35s ease"
        : "none";
      card.style.transform = `translate3d(0px, ${y}px, 0px) rotate(${rot}deg) scale(${scale.toFixed(3)})`;
      card.style.zIndex = String(deckCards.length - i);
      card.style.opacity = i < 4 ? "1" : "0";
      card.classList.toggle("is-top", i === 0);
      card.setAttribute("aria-hidden", String(i !== 0));
    });
  };
  if (deckCards.length) {
    layoutDeck(false);
    const tossTopCard = (dir, startDx = 0, startRot = 0) => {
      if (deckBusy || deckCards.length < 2) return;
      deckBusy = true;
      const top = deckCards.shift();
      top.style.transition = "transform .45s cubic-bezier(.55,0,.85,.35), opacity .45s ease";
      const outX = (dir || 1) * (window.innerWidth * 0.85);
      top.style.transform = `translate3d(${Math.round(outX + startDx)}px, -120px, 0) rotate(${Math.round((dir || 1) * 38 + startRot)}deg)`;
      top.style.opacity = "0";
      deckCards.push(top);
      layoutDeck(true);
      // Keep outgoing top visible above during its fling
      top.style.zIndex = String(deckCards.length + 2);
      setTimeout(() => {
        layoutDeck(false);
        deckBusy = false;
      }, 420);
    };
    nextBtn?.addEventListener("click", () => tossTopCard(1));

    let drag = null;
    deckEl?.addEventListener("pointerdown", (e) => {
      const top = deckCards[0];
      if (!top || deckBusy || !(e.target instanceof Node) || !top.contains(e.target)) return;
      deckEl.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, card: top, lastDx: 0 };
      top.style.transition = "none";
      top.classList.add("is-dragging");
    });
    deckEl?.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      drag.lastDx = dx;
      drag.card.style.transform = `translate3d(${dx.toFixed(1)}px, 0px, 0) rotate(${(dx * 0.06).toFixed(2)}deg)`;
    });
    const endDrag = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const card = drag.card;
      card.classList.remove("is-dragging");
      drag = null;
      if (Math.abs(dx) > 110 || (Math.abs(dx) > 28 && Math.abs(e.movementX) > 7)) {
        tossTopCard(Math.sign(dx) || 1, dx, dx * 0.06);
      } else {
        card.style.transition = "transform .6s cubic-bezier(.34,1.56,.64,1)";
        card.style.transform = "translate3d(0px, 0px, 0px) rotate(0deg) scale(1)";
      }
    };
    deckEl?.addEventListener("pointerup", endDrag);
    deckEl?.addEventListener("pointercancel", endDrag);
  }

  // 4. Interactive .tools Physics Pill Field
  const toolsSec = document.querySelector(".tools");
  const toolsField = toolsSec?.querySelector(".tools__field");
  let toolsCueDone = false;
  if (toolsField) {
    const items = [...toolsField.querySelectorAll(".tool")].map((el) => ({
      el,
      homeX: 0,
      homeY: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    }));
    const layoutTools = () => {
      const w = toolsField.clientWidth;
      const h = toolsField.clientHeight;
      const cols = w < 480 ? 2 : w < 700 ? 3 : 5;
      const rows = Math.max(1, Math.ceil(items.length / cols));
      items.forEach((item, r) => {
        const col = r % cols;
        const row = Math.floor(r / cols);
        const jx = Math.sin(r * 12.9898) * 0.28;
        const jy = Math.cos(r * 78.233) * 0.25;
        const rawX = ((col + 0.5 + jx + (row % 2) * 0.35) / (cols + 0.35)) * w - item.el.offsetWidth / 2;
        item.homeX = clamp(rawX, 8, Math.max(8, w - item.el.offsetWidth - 8));
        const rawY = ((row + 0.5 + jy) / rows) * h - item.el.offsetHeight / 2;
        item.homeY = clamp(rawY, 6, Math.max(6, h - item.el.offsetHeight - 6));
      });
    };
    layoutTools();
    items.forEach((it) => {
      it.x = it.homeX;
      it.y = reducedMotion ? it.homeY : -120 - Math.random() * 180;
    });
    new ResizeObserver(layoutTools).observe(toolsField);
    document.fonts?.ready.then(() => {
      layoutTools();
      if (reducedMotion) items.forEach((it) => { it.x = it.homeX; it.y = it.homeY; });
    });

    let ptr = null;
    toolsField.addEventListener("pointermove", (e) => {
      const r = toolsField.getBoundingClientRect();
      ptr = { x: e.clientX - r.left, y: e.clientY - r.top };
    });
    toolsField.addEventListener("pointerleave", () => {
      ptr = null;
    });

    let lastToolsTs = performance.now();
    const tickTools = (now) => {
      const dt = Math.min((now - lastToolsTs) / 1000, 0.033) * 60;
      lastToolsTs = now;
      const fr = toolsField.getBoundingClientRect();
      if (fr.bottom > -120 && fr.top < (window.innerHeight || 900) + 120) {
        for (const it of items) {
          let ax = (it.homeX - it.x) * 0.06;
          let ay = (it.homeY - it.y) * 0.06;
          if (ptr && !reducedMotion) {
            const cx = it.x + it.el.offsetWidth / 2;
            const cy = it.y + it.el.offsetHeight / 2;
            const dx = cx - ptr.x;
            const dy = cy - ptr.y;
            const dist = Math.hypot(dx, dy) || 1;
            const radius = 170;
            if (dist < radius) {
              const force = Math.pow(1 - dist / radius, 2) * 9;
              ax += (dx / dist) * force;
              ay += (dy / dist) * force;
            }
          }
          it.vx = (it.vx + ax * dt) * 0.82;
          it.vy = (it.vy + ay * dt) * 0.82;
          it.x += it.vx * dt;
          it.y += it.vy * dt;
          it.el.style.transform = `translate(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px) rotate(${(it.vx * 0.8).toFixed(1)}deg)`;
        }
      }
      requestAnimationFrame(tickTools);
    };
    requestAnimationFrame(tickTools);
  }

  // Unified About scroll updater
  const updateAboutScroll = () => {
    const vh = window.innerHeight || 900;

    // Who cloud scatter
    const wr = whoSec.getBoundingClientRect();
    scatter = reducedMotion ? 0 : Math.pow(clamp(-wr.top / Math.max(1, wr.height), 0, 1), 2.2);

    // Manifesto reveal
    if (manifestoText && manifestoWords.length) {
      if (reducedMotion) {
        manifestoWords.forEach((w) => (w.style.opacity = "1"));
      } else {
        const mr = manifestoText.getBoundingClientRect();
        const mp = clamp((vh * 0.85 - mr.top) / Math.max(1, vh * 0.4 + mr.height), 0, 1);
        const n = manifestoWords.length;
        for (let i = 0; i < n; i++) {
          const wp = clamp(mp * (n + 2) - i * 0.85, 0, 1);
          manifestoWords[i].style.opacity = (0.12 + 0.88 * wp).toFixed(3);
        }
      }
    }

    // Lift pinned scroll expansion
    if (liftSec && liftPin && liftCard) {
      if (reducedMotion) {
        if (liftImgCol) liftImgCol.style.opacity = "1";
        if (liftRibbonPath) liftRibbonPath.style.strokeDashoffset = "0";
      } else {
        if (!liftBase) measureLift();
        const lr = liftSec.getBoundingClientRect();
        const p = clamp(-lr.top / Math.max(1, lr.height - vh), 0, 1);

        liftTitleSpans.forEach((sp, i) => {
          const tp = easePower3Out(clamp((p - i * 0.05) / 0.22, 0, 1));
          sp.style.transform = `translateY(${((1 - tp) * 110).toFixed(2)}%)`;
        });
        if (liftCopy) {
          const cpIn = easePower3Out(clamp((p - 0.08) / 0.22, 0, 1));
          const cpOut = clamp((p - 0.56) / 0.22, 0, 1);
          liftCopy.style.opacity = String((cpIn * (1 - cpOut)).toFixed(3));
          liftCopy.style.transform = `translateY(${((1 - cpIn) * 40 - cpOut * 60).toFixed(1)}px)`;
        }
        if (liftTitle) {
          const tOut = clamp((p - 0.56) / 0.22, 0, 1);
          liftTitle.style.opacity = String((1 - tOut).toFixed(3));
          liftTitle.style.transform = `translateY(${(-tOut * 60).toFixed(1)}px)`;
        }
        if (liftRibbonPath && liftRibbonLen) {
          const rp = easePower1InOut(clamp(p / 0.55, 0, 1));
          liftRibbonPath.style.strokeDashoffset = (liftRibbonLen * (1 - rp)).toFixed(2);
        }
        if (liftRibbon) {
          const rOut = clamp((p - 0.58) / 0.24, 0, 1);
          liftRibbon.style.opacity = String((1 - rOut).toFixed(3));
          liftRibbon.style.transform = `scale(${(1 + rOut * 0.15).toFixed(3)})`;
        }

        const tExp = easePower2InOut(clamp((p - 0.56) / 0.36, 0, 1));
        if (tExp <= 0.001) {
          liftCard.style.position = "";
          liftCard.style.left = "";
          liftCard.style.top = "";
          liftCard.style.width = "";
          liftCard.style.height = "";
          liftCard.style.transform = "";
          liftCard.style.borderRadius = "";
        } else if (liftBase) {
          liftCard.style.position = "absolute";
          liftCard.style.left = `${liftBase.left.toFixed(1)}px`;
          liftCard.style.top = `${liftBase.top.toFixed(1)}px`;
          liftCard.style.width = `${lerp(liftBase.w, liftBase.pinW, tExp).toFixed(1)}px`;
          liftCard.style.height = `${lerp(liftBase.h, liftBase.pinH, tExp).toFixed(1)}px`;
          liftCard.style.transform = `translate3d(${(-liftBase.left * tExp).toFixed(1)}px, ${(-liftBase.top * tExp).toFixed(1)}px, 0)`;
          liftCard.style.borderRadius = `${lerp(18, 0, tExp).toFixed(1)}px`;
        }

        const imgScale = lerp(1.25, 1, tExp).toFixed(4);
        if (liftImgDuo) liftImgDuo.style.transform = `scale(${imgScale})`;
        if (liftImgCol) {
          liftImgCol.style.transform = `scale(${imgScale})`;
          liftImgCol.style.opacity = smoothstep(0.68, 0.92, p).toFixed(3);
        }
      }
    }

    // Story reveal
    if (storyTextEl && storyWords.length) {
      if (reducedMotion) {
        storyWords.forEach((w) => {
          w.style.opacity = "1";
          w.classList.add("is-read");
        });
      } else {
        const sr = storyTextEl.getBoundingClientRect();
        const sp = clamp((vh * 0.8 - sr.top) / Math.max(1, vh * 0.35 + sr.height), 0, 1);
        const n = storyWords.length;
        for (let i = 0; i < n; i++) {
          const wp = clamp(sp * (n + 3) - i * 0.9, 0, 1);
          const op = 0.14 + 0.86 * wp;
          storyWords[i].style.opacity = op.toFixed(3);
          storyWords[i].classList.toggle("is-read", op > 0.9);
        }
      }
    }

    // Desk Polaroid scatter
    if (deskSec && deskTable && deskPrints.length) {
      const dr = deskSec.getBoundingClientRect();
      const dp = reducedMotion ? 1 : clamp(-dr.top / Math.max(1, dr.height - vh), 0, 1);
      const coords = deskTable.clientWidth < 900 ? DESK_Z : DESK_Q;
      deskPrints.forEach((el, s) => {
        const baseRot = (s % 2 ? 1 : -1) * (2 + s * 1.5);
        const tgt = coords[s % coords.length];
        const t = easePower3Out(clamp((dp - s * 0.055) / 0.56, 0, 1));
        el.style.left = `${lerp(50, tgt[0] * 100, t).toFixed(2)}%`;
        el.style.top = `${lerp(50, tgt[1] * 100, t).toFixed(2)}%`;
        el.style.transform = `translate(${lerp(-50, 0, t).toFixed(2)}%, ${lerp(-50, 0, t).toFixed(2)}%) rotate(${lerp(baseRot, tgt[2], t).toFixed(2)}deg)`;
      });
    }

    // Ghost cursor cues on /about sections
    if (ghosts && valuesSec && deckEl && !valuesCueDone) {
      const vr = valuesSec.getBoundingClientRect();
      if (vr.top < vh * 0.65 && vr.bottom > vh * 0.35) {
        valuesCueDone = true;
        ghosts.follow(0, deckEl);
        ghosts.say(0, "Toss the card →", 2200);
        setTimeout(() => ghosts.idle(0), 2300);
      }
    }
    if (ghosts && toolsSec && toolsField && !toolsCueDone) {
      const tr = toolsSec.getBoundingClientRect();
      if (tr.top < vh * 0.65 && tr.bottom > vh * 0.35) {
        toolsCueDone = true;
        ghosts.follow(1, toolsField);
        ghosts.say(1, "Move your mouse over them", 2200);
        setTimeout(() => ghosts.idle(1), 2300);
      }
    }
  };

  updateAboutScroll();
  let aboutScheduled = false;
  addEventListener(
    "scroll",
    () => {
      if (aboutScheduled) return;
      aboutScheduled = true;
      requestAnimationFrame(() => {
        aboutScheduled = false;
        updateAboutScroll();
      });
    },
    { passive: true }
  );
}

/* --- Interactive Featured Projects Showcase --- */
function initFeaturedShowcase() {
  const row = document.querySelector(".feat-row");
  if (!row) return;
  const items = [...row.querySelectorAll("[data-feat-item]")];
  if (!items.length) return;

  const hint = document.querySelector(".feat-hint");
  const isTouchEnv = matchMedia("(hover: none), (pointer: coarse)");
  const syncHint = () => {
    if (hint) hint.textContent = isTouchEnv.matches ? "tap a card to preview" : "hover over a card to preview";
  };
  syncHint();
  isTouchEnv.addEventListener?.("change", syncHint);

  let active = null;
  const setActive = (next) => {
    if (active === next) return;
    active = next;
    row.classList.toggle("has-active", Boolean(next));
    items.forEach((item) => item.classList.toggle("is-active", item === next));
  };

  items.forEach((item) => {
    item.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch" || isTouchEnv.matches) return;
      setActive(item);
    });
    item.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "touch" || isTouchEnv.matches) return;
      if (active === item) setActive(null);
    });
    item.addEventListener("click", (e) => {
      if (e.target.closest(".feat-item__cta") && item.classList.contains("is-active")) return;
      if (e.target.closest(".feat-item__cta")) e.preventDefault();
      if (isTouchEnv.matches || !matchMedia("(hover: hover)").matches) {
        setActive(active === item ? null : item);
      } else if (active !== item) {
        setActive(item);
      }
    });
    item.addEventListener("focusin", () => setActive(item));
  });

  row.addEventListener("focusout", (e) => {
    if (!e.relatedTarget || !row.contains(e.relatedTarget)) setActive(null);
  });

  document.addEventListener("click", (e) => {
    if (active && !row.contains(e.target)) setActive(null);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && active) setActive(null);
  });
}

/* --- Inertial Smooth Scroll --- */
function initSmoothScroll() {
  const coarseOnly = matchMedia("(pointer: coarse)").matches && !matchMedia("(hover: hover)").matches;
  if (reducedMotion || coarseOnly) return;

  let currentY = scrollY;
  let targetY = scrollY;
  let lastWrittenY = scrollY;
  let rafId = 0;
  let lastTime = 0;
  let anchorAnim = null;

  const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);

  const stopGlide = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const stopAnchor = () => {
    if (anchorAnim) {
      anchorAnim.cancel?.();
      anchorAnim = null;
    }
  };

  const shouldBypassWheel = (target, deltaY) => {
    if (html.classList.contains("menu-open") || html.classList.contains("is-loading") || document.querySelector(".cert-modal.is-open")) {
      return true;
    }
    let el = target instanceof Element ? target : null;
    if (el?.closest("[data-lenis-prevent], textarea, select, [contenteditable]")) return true;
    while (el && el !== document.body && el !== html) {
      const style = getComputedStyle(el);
      const oy = style.overflowY;
      if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) {
        const canDown = deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
        const canUp = deltaY < 0 && el.scrollTop > 1;
        if (canDown || canUp) return true;
      }
      el = el.parentElement;
    }
    return false;
  };

  const syncAnimationsNow = () => {
    if (scrollRaf) {
      cancelAnimationFrame(scrollRaf);
      scrollRaf = 0;
    }
    updateScrollAnimations();
  };

  const step = (now) => {
    const dt = lastTime ? clamp((now - lastTime) / 1000, 0.001, 0.05) : 1 / 60;
    lastTime = now;
    const alpha = 1 - Math.exp(-6.2 * dt);
    currentY += (targetY - currentY) * alpha;
    if (Math.abs(targetY - currentY) < 0.25) {
      currentY = targetY;
      rafId = 0;
    } else {
      rafId = requestAnimationFrame(step);
    }
    lastWrittenY = currentY;
    window.scrollTo({ top: currentY, behavior: "instant" });
    syncAnimationsNow();
  };

  window.__wfScrollTo = (destY) => {
    stopGlide();
    stopAnchor();
    const startY = scrollY;
    const endY = clamp(destY, 0, maxScroll());
    const dist = Math.abs(endY - startY);
    if (dist < 1) {
      currentY = targetY = lastWrittenY = endY;
      window.scrollTo({ top: endY, behavior: "instant" });
      syncAnimationsNow();
      return;
    }
    const dur = clamp(0.45 + dist / 4500, 0.55, 1.15);
    anchorAnim = tween(dur, easePower3Out, (p) => {
      const y = lerp(startY, endY, p);
      currentY = targetY = lastWrittenY = y;
      window.scrollTo({ top: y, behavior: "instant" });
      syncAnimationsNow();
    });
  };

  window.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.deltaY === 0) return;
      if (shouldBypassWheel(e.target, e.deltaY)) return;
      e.preventDefault();
      stopAnchor();
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 22;
      else if (e.deltaMode === 2) delta *= (innerHeight || 900) * 0.65;
      else delta *= 0.72;
      delta = clamp(delta, -240, 240);
      if (!rafId) {
        currentY = scrollY;
        targetY = scrollY;
        lastTime = performance.now();
      }
      targetY = clamp(targetY + delta, 0, maxScroll());
      if (!rafId) rafId = requestAnimationFrame(step);
    },
    { passive: false }
  );

  addEventListener(
    "scroll",
    () => {
      if (Math.abs(scrollY - lastWrittenY) > 12) {
        stopGlide();
        stopAnchor();
        currentY = targetY = lastWrittenY = scrollY;
      }
    },
    { passive: true }
  );

  addEventListener("pointerdown", () => stopAnchor(), { passive: true });
  addEventListener("keydown", () => stopAnchor(), { passive: true });
  addEventListener("resize", () => {
    const maxY = maxScroll();
    targetY = clamp(targetY, 0, maxY);
    currentY = clamp(currentY, 0, maxY);
  });
}

/* --- Boot --- */
initSmoothScroll();
initHero();
initFeaturedShowcase();
initAboutPage();
initWorkSection();
initProjectDetail();
layoutProcessMap();
updateScrollAnimations();
initFooterEffects();
initContactForm();
