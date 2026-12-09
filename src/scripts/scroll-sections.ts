import { getGhosts } from "./ghosts";
import { isDarkTheme } from "./nav";
import {
  clamp,
  easeOutBack,
  easePower2InOut,
  easePower3Out,
  lerp,
  mixHex,
  reducedMotion,
} from "./utils";

interface RibbonEntry {
  svg: SVGSVGElement;
  el: SVGPathElement;
  owner: Element;
  stay: boolean;
  follow: boolean;
  join: boolean;
  len: number;
  samples: { l: number; yNorm: number }[] | null;
  curP: number | null;
  targetP: number;
}

const PROCESS_WAYPOINTS: (number | [number, number])[] = [
  [205, 0], [228, 66], [292, 118], [372, 162], [445, 182], [520, 172], [554, 135], [530, 98], [470, 79], [412, 92], [380, 132], [372, 190], [386, 245], [406, 290],
  0, [410, 318], [394, 352], [345, 388], [298, 428], [275, 478], [292, 528], [336, 552], [430, 552], [560, 535], [680, 536], [752, 556], [838, 548], [853, 515], [834, 482], [796, 482], [777, 515], [796, 548], [884, 562], [930, 578], [960, 600],
  1, [963, 640], [952, 684], [902, 722], [800, 755], [690, 776], [590, 798], [512, 816], [462, 846], [430, 886],
  2, [421, 940], [442, 990], [500, 1024], [570, 1032], [642, 1014], [705, 992], [770, 966],
  3, [796, 930], [772, 897], [730, 888], [698, 910], [688, 958], [686, 1012], [683, 1062], [668, 1092], [652, 1118], [650, 1170],
  4, [655, 1235], [660, 1330],
];
const PROCESS_SIDES = ["right", "right", "left", "right", "left"];

const decideStages = [
  { label: "Size", field: "size", say: "Bigger. Much bigger." },
  { label: "Weight", field: "weight", say: "More weight" },
  { label: "Spacing", field: "spacing", say: "Tighter, it breathes better" },
  { label: "Color", field: "colour", say: "One accent is enough" },
  { label: "Details", field: "detail", say: "Looks good. Ship it ✓" },
];

export interface ScrollController {
  layoutProcessMap: () => void;
  updateScrollAnimations: () => void;
  syncAnimationsNow: () => void;
}

function buildCatmullSegments(pts: { x: number; y: number }[]): string[] {
  const fmt = (pt: { x: number; y: number }) => `${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
  const segs: string[] = [];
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

export function initOutroMarquee(): void {
  const outroTrack = document.querySelector<HTMLElement>(".outro__track");
  if (outroTrack && !outroTrack.dataset.cloned) {
    outroTrack.dataset.cloned = "1";
    outroTrack.innerHTML += outroTrack.innerHTML;
  }
}

export function initWorkFilter(onFilter?: () => void): void {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>(".filters button")];
  const cards = [...document.querySelectorAll<HTMLElement>(".card")];
  buttons.forEach((btn) =>
    btn.addEventListener("click", () => {
      buttons.forEach((x) => x.classList.toggle("on", x === btn));
      cards.forEach((c) =>
        c.classList.toggle("hide", btn.dataset.y !== "all" && c.dataset.y !== btn.dataset.y)
      );
      onFilter?.();
    })
  );
}

export function initScrollSections(): ScrollController {
  const decide = document.querySelector<HTMLElement>(".decide");
  const decideText = document.querySelector<HTMLElement>(".decide__text");
  const decideBoard = document.querySelector<HTMLElement>(".decide__board");
  const decideBoardSize = document.querySelector<HTMLElement>(".decide__board-size");
  const decideFrame = document.querySelector<HTMLElement>(".decide__frame");
  const decideDims = document.querySelector<HTMLElement>(".decide__dims");
  const decideNum = document.querySelector<HTMLElement>(".decide__num");
  const decideLabel = document.querySelector<HTMLElement>(".decide__label");
  const decideFields = [...document.querySelectorAll<HTMLElement>(".decide__field[data-field]")];
  const decideFieldMap = new Map(decideFields.map((el) => [el.dataset.field, el]));
  const decideValMap = new Map(
    [...document.querySelectorAll<HTMLElement>("[data-f]")].map((el) => [el.dataset.f, el])
  );

  const syncDecideBoardSize = () => {
    if (decideBoardSize) {
      decideBoardSize.textContent =
        innerWidth < 600 ? "iPhone · 390" : innerWidth < 1100 ? "iPad · 834" : "Desktop · 1440";
    }
  };
  syncDecideBoardSize();

  let lastDecideStage = -1;
  let lastDecideP = -1;
  let lastDecideDark: boolean | null = null;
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
    const nbText = keyText
      ? rawText.replace(keyText, keyText.replace(/\s+/g, "\u00a0"))
      : rawText;

    const probe = document.createElement("span");
    probe.style.cssText =
      'position:absolute;visibility:hidden;white-space:nowrap;font-family:var(--display);font-size:100px;font-weight:790;font-variation-settings:"opsz" 75;letter-spacing:0';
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

  const teamStage = document.querySelector<HTMLElement>(".team__stage");
  const teamPin = document.querySelector<HTMLElement>(".team__pin");

  const ribbons: RibbonEntry[] = [...document.querySelectorAll<SVGSVGElement>(".ribbon")]
    .map((svg): RibbonEntry | null => {
      const el = svg.querySelector<SVGPathElement>("path");
      if (!el) return null;
      const stay = svg.hasAttribute("data-stay");
      const follow = svg.hasAttribute("data-ribbon-follow");
      const join = svg.hasAttribute("data-ribbon-join");
      const owner = svg.closest("[data-ribbon-scope], section, .team__body") || svg;
      const len = el.getTotalLength ? el.getTotalLength() : 1000;
      let samples: { l: number; yNorm: number }[] | null = null;
      if (follow && el.getPointAtLength) {
        const vbAttr = svg.getAttribute("viewBox")?.trim().split(/[\s,]+/);
        const vbH =
          svg.viewBox?.baseVal?.height || (vbAttr?.[3] ? parseFloat(vbAttr[3]) : 2700) || 2700;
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
    .filter((x): x is RibbonEntry => Boolean(x));

  let ribbonRaf = 0;
  let ribbonLastTs = 0;

  const lenAtYNorm = (rb: RibbonEntry, yNorm: number): number => {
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

  const applyRibbonOffset = (rb: RibbonEntry) => {
    const cur = rb.curP ?? 0;
    const offset =
      rb.stay || rb.follow ? rb.len * (1 - cur) : rb.len * (1 - 2 * cur);
    rb.el.style.strokeDashoffset = offset.toFixed(2);
  };

  const outroSec = document.getElementById("outro");
  const outroBtn = outroSec?.querySelector<HTMLElement>(".outro__button");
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
    const outroSizeEl = outroBtn?.querySelector<HTMLElement>(".outro__size");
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
    const outroContent = outroBtn.querySelector<HTMLElement>(".outro__content");
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let magRaf = 0;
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
        outroBtn.style.transform =
          tx === 0 && ty === 0 ? "" : `translate3d(${tx}px, ${ty}px, 0)`;
        if (outroContent) {
          outroContent.style.transform =
            tx === 0 && ty === 0
              ? ""
              : `translate3d(${(tx * 0.35).toFixed(2)}px, ${(ty * 0.35).toFixed(2)}px, 0)`;
        }
        magRaf = 0;
      }
    };
    const kickOutroMag = () => {
      if (!magRaf) magRaf = requestAnimationFrame(stepOutroMag);
    };
    outroSec.addEventListener(
      "pointermove",
      (e) => {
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
      },
      { passive: true }
    );
    outroSec.addEventListener("pointerleave", () => {
      tx = 0;
      ty = 0;
      kickOutroMag();
    });
  }

  const stepRibbons = (now: number) => {
    const dt = ribbonLastTs ? Math.min((now - ribbonLastTs) / 1000, 0.05) : 1 / 60;
    ribbonLastTs = now;
    const k = 1 - Math.exp(-9 * dt);
    let active = false;
    for (const rb of ribbons) {
      const cur = rb.curP ?? 0;
      if (Math.abs(cur - rb.targetP) > 0.0005) {
        rb.curP = lerp(cur, rb.targetP, k);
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

  const processMap = document.querySelector<HTMLElement>(".process__map");
  const processSvg = processMap?.querySelector<SVGSVGElement>(".process__line");
  const processRoute = processMap?.querySelector<SVGPathElement>(".process__route");
  const processTrail = processMap?.querySelector<SVGPathElement>(".process__trail");
  const processRider = processMap?.querySelector<SVGGElement>(".process__rider");
  const processSteps = [...document.querySelectorAll<HTMLElement>(".process .step")];

  const rawProcessPoints: { x: number; y: number }[] = [];
  const stationVertexIdx: number[] = [];
  for (const item of PROCESS_WAYPOINTS) {
    if (typeof item === "number") stationVertexIdx[item] = rawProcessPoints.length;
    else rawProcessPoints.push({ x: item[0], y: item[1] });
  }
  const maxRawProcessY = Math.max(...rawProcessPoints.map((pt) => pt.y));

  let processRouteLen = 0;
  let stationLengths: number[] = [];

  const layoutProcessMap = () => {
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
      const dotPts: { x: number; y: number }[] = [];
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

      const mobilePts: { x: number; y: number }[] = [];
      const mobileStationIdx: number[] = [];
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

    const curveSamples: { x: number; y: number }[] = [];
    for (let s = 0; s < processRouteLen; s += 5) {
      const pt = processRoute.getPointAtLength(s);
      curveSamples.push({ x: pt.x, y: pt.y });
    }

    interface Box {
      left: number;
      right: number;
      top: number;
      bottom: number;
    }
    const placedBoxes: Box[] = [];
    const boxesOverlap = (a: Box, b: Box) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

    processSteps.forEach((step, idx) => {
      const pt = scaledPts[stationVertexIdx[idx]];
      if (!pt) return;

      const placeStep = (side: string, shift: number) => {
        step.dataset.side = side;
        step.style.top = `${pt.y + shift}px`;
        step.style.left = side === "right" ? `${pt.x}px` : "";
        step.style.right = side === "left" ? `${w - pt.x}px` : "";
        step.style.setProperty("--shift", `${shift}px`);
      };

      const measureStepLines = (side: string) => {
        placeStep(side, 0);
        const sr = step.getBoundingClientRect();
        const anchorX = side === "right" ? sr.left : sr.right;
        const lineRects: DOMRect[] = [];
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
      let best: { side: string; shift: number; cost: number; box?: Box } = {
        side: prefSide,
        shift: 0,
        cost: Infinity,
      };

      for (const side of [prefSide, prefSide === "right" ? "left" : "right"]) {
        const relLines = measureStepLines(side);
        const relMinLeft = relLines.length
          ? Math.min(...relLines.map((b) => b.left))
          : side === "right"
            ? 0
            : -stepW;
        const relMaxRight = relLines.length
          ? Math.max(...relLines.map((b) => b.right))
          : side === "right"
            ? stepW
            : 0;
        const relMinTop = relLines.length ? Math.min(0, ...relLines.map((b) => b.top)) : 0;
        const relMaxBottom = relLines.length
          ? Math.max(stepH, ...relLines.map((b) => b.bottom))
          : stepH;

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
          const curveHits = curveSamples.filter((sp) =>
            absLines.some(
              (b) => sp.x > b.left && sp.x < b.right && sp.y > b.top && sp.y < b.bottom
            )
          ).length;
          const siblingHits = placedBoxes.filter((prev) => boxesOverlap(candBox, prev)).length;
          const edgePenalty = topY < 0 || topY + stepH > h + 80 ? 2000 : 0;
          const cost =
            siblingHits * 50000 +
            curveHits * 1000 +
            Math.abs(shift) +
            (side === prefSide ? 0 : 40) +
            edgePenalty;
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
        placedBoxes.push({
          left: boxLeft - 12,
          right: boxLeft + stepW + 12,
          top: pt.y - 26 + best.shift,
          bottom: pt.y + stepH + best.shift + 16,
        });
      }
    });
  };

  const ghosts = getGhosts();

  const updateScrollAnimations = () => {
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
          if (decideLabel) {
            decideLabel.textContent = stageIdx < 0 ? "Raw draft" : decideStages[stageIdx].label;
          }
          decideFields.forEach((f) =>
            f.classList.toggle(
              "is-active",
              stageIdx >= 0 && Boolean(f.dataset.field?.startsWith(decideStages[stageIdx].field))
            )
          );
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

        const setF = (k: string, val: string) => {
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
        const [wordA, xEl, wordB] = [...teamPin.children] as (HTMLElement | undefined)[];
        if (wordA) {
          wordA.style.transform = `translateX(${((1 - enter) * -140).toFixed(2)}%) scale(${(1 + exit * 0.06).toFixed(3)})`;
        }
        if (wordB) {
          wordB.style.transform = `translateX(${((1 - enter) * 140).toFixed(2)}%) scale(${(1 + exit * 0.06).toFixed(3)})`;
        }
        if (xEl) {
          xEl.style.transform = `rotate(${((1 - xEnter) * -180).toFixed(1)}deg) scale(${Math.max(0, xEnter).toFixed(3)})`;
        }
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
          const span = rb.stay
            ? Math.max(1, 0.35 * vh + r.height * 0.5)
            : Math.max(1, 0.7 * vh + r.height);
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
      const p = reducedMotion
        ? 1
        : clamp((triggerY - r.top) / Math.max(1, r.height - spanOffset), 0, 1);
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
  };

  let scrollRaf = 0;
  const scheduleTick = () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      updateScrollAnimations();
    });
  };
  const syncAnimationsNow = () => {
    if (scrollRaf) {
      cancelAnimationFrame(scrollRaf);
      scrollRaf = 0;
    }
    updateScrollAnimations();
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

  return { layoutProcessMap, updateScrollAnimations, syncAnimationsNow };
}
