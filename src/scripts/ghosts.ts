import { clamp, reducedMotion } from "./utils";

const GHOST_SVG =
  '<svg viewBox="0 0 22 22"><path d="M3 2l15 8.2-6.6 1.6L8 18.4z" fill="currentColor" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';

function darkenForContrast(hex: string): string {
  let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lum = (v: number) => {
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

interface GhostCursor {
  el: HTMLDivElement;
  name: string;
  color: string;
  sayEl: HTMLSpanElement;
  x: number;
  y: number;
  px: number;
  py: number;
  mode: "idle" | "placed" | "follow";
  target: Element | null;
  home: [number, number];
  sayTimer: number;
  reach: number;
}

export class Ghosts {
  private phone: MediaQueryList;
  private noteTimer = 0;
  private time = 0;
  public present = false;
  private cursors: GhostCursor[];
  private note: HTMLParagraphElement;

  constructor(container: Element) {
    this.phone = matchMedia("(max-width: 760px)");
    const homes: [number, number][] = [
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
        sayEl: el.querySelector<HTMLSpanElement>(".ghost__say")!,
        x: startX,
        y: startY,
        px: startX,
        py: startY,
        mode: "idle" as const,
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
        c.reach = 18 + (c.el.querySelector<HTMLElement>(".ghost__tag")?.offsetWidth || 48) + 12;
      }
    };
    measureReach();
    document.fonts?.ready.then(measureReach);
  }

  place(idx: number, x: number, y: number, snap = false): void {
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

  follow(idx: number, el: Element): void {
    const c = this.cursors[idx];
    if (!c || !el) return;
    c.mode = "follow";
    c.target = el;
  }

  idle(idx: number): void {
    const c = this.cursors[idx];
    if (!c) return;
    c.mode = "idle";
    c.target = null;
  }

  say(idx: number, text: string, duration = 2800): void {
    const c = this.cursors[idx];
    if (!c) return;
    if (this.phone.matches) {
      this.note.innerHTML = "<b></b> <span></span>";
      const bEl = this.note.querySelector("b");
      const sEl = this.note.querySelector("span");
      if (bEl) {
        bEl.textContent = c.name;
        bEl.style.color = darkenForContrast(c.color);
      }
      if (sEl) sEl.textContent = text;
      this.note.classList.add("is-on");
      clearTimeout(this.noteTimer);
      this.noteTimer = window.setTimeout(() => this.note.classList.remove("is-on"), duration);
      return;
    }
    c.sayEl.textContent = text;
    c.el.classList.add("is-saying");
    clearTimeout(c.sayTimer);
    c.sayTimer = window.setTimeout(() => c.el.classList.remove("is-saying"), duration);
  }

  tick(dt: number): void {
    this.time += dt;
    const vw = innerWidth;
    const vh = innerHeight;
    this.cursors.forEach((c, idx) => {
      let tx = c.px;
      let ty = c.py;
      let speed = 0.35;
      const targetRect =
        c.mode === "follow" && c.target ? c.target.getBoundingClientRect() : null;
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

let ghostInstance: Ghosts | null = null;

export function getGhosts(): Ghosts | null {
  return ghostInstance;
}

export function initGhosts(): Ghosts | null {
  const ghostsContainer = document.querySelector(".ghosts");
  if (!ghostsContainer || reducedMotion) return null;

  const ghosts = new Ghosts(ghostsContainer);
  ghostInstance = ghosts;

  const stayEls = [...document.querySelectorAll("[data-ghosts-stay]")];
  const visibleSet = new Set<Element>();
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

  // Non-home pages still animate ghosts smoothly when present or moving
  if (!document.querySelector(".hero")) {
    let lastT = performance.now();
    const loop = (now: number) => {
      if (!document.hidden) {
        const dt = clamp((now - lastT) / 1000, 0.001, 0.05);
        lastT = now;
        ghosts.tick(dt);
      } else {
        lastT = now;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  return ghosts;
}
