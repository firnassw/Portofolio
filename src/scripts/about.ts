import { getGhosts } from "./ghosts";
import { clamp, easePower1InOut, easePower2InOut, easePower3Out, lerp, reducedMotion, smoothstep, tween } from "./utils";

interface CloudParticle {
  nx: number;
  ny: number;
  sx: number;
  sy: number;
  dx: number;
  dy: number;
  cx: number;
  cy: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  floatAmp: number;
  phase: number;
  color: string;
}

const DESK_Q: [number, number, number][] = [
  [0.02, 0.04, -8],
  [0.27, 0.0, 5],
  [0.54, 0.04, -4],
  [0.76, 0.14, 9],
  [0.06, 0.42, 6],
  [0.34, 0.36, -6],
  [0.59, 0.42, 3],
  [0.75, 0.48, -9],
];
const DESK_Z: [number, number, number][] = [
  [0.0, 0.0, -5],
  [0.48, 0.04, 4],
  [0.03, 0.24, 3],
  [0.46, 0.28, -4],
  [0.0, 0.48, -3],
  [0.48, 0.52, 5],
  [0.24, 0.68, -2],
  [0.02, 0.7, 3],
];

export function initAboutPage(): void {
  const whoSec = document.querySelector<HTMLElement>(".who");
  if (!whoSec) return;

  const ghosts = getGhosts();

  // 1. .who__cloud Particle Portrait
  const cloudCanvas = whoSec.querySelector<HTMLCanvasElement>(".who__cloud");
  const overlayItems = [...whoSec.querySelectorAll<HTMLElement>(".who__overlay > *")];
  let scatter = 0;

  if (cloudCanvas) {
    const cCtx = cloudCanvas.getContext("2d");
    const off = document.createElement("canvas");
    const oCtx = off.getContext("2d", { willReadFrequently: true });
    if (cCtx && oCtx) {
      let particles: CloudParticle[] = [];
      const addAmbientDust = (list: CloudParticle[]) => {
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
            color:
              i % 4 === 0
                ? "#ff9ec4"
                : i % 3 === 0
                  ? "#34c797"
                  : i % 5 === 0
                    ? "#8f7a55"
                    : "rgba(250,245,236,0.5)",
          });
        }
      };

      const buildParticlesFromCanvas = (
        offW: number,
        offH: number,
        step: number,
        isPhoto: boolean
      ) => {
        const imgData = oCtx.getImageData(0, 0, offW, offH).data;
        const list: CloudParticle[] = [];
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
              let color: string;
              let size: number;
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
                color = isBrand
                  ? "#34c797"
                  : fallbackPalette[Math.floor(Math.random() * fallbackPalette.length)];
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
      let cloudPtr: { x: number; y: number } | null = null;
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
          tween(
            1.0,
            easePower3Out,
            (v) => {
              el.style.opacity = String(v);
              el.style.transform = `translateY(${((1 - v) * 36).toFixed(1)}px)`;
            },
            0.35 + idx * 0.08
          );
        });
      };
      if (window.sbFilled?.then) window.sbFilled.then(startOverlay);
      else startOverlay();

      let cloudLast = performance.now();
      const renderCloud = (now: number) => {
        const dt = clamp((now - cloudLast) / 1000, 0.004, 0.05);
        cloudLast = now;
        const wr = whoSec.getBoundingClientRect();
        if (!document.hidden && wr.bottom > 0 && wr.top < (window.innerHeight || 900)) {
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
  const manifestoText = document.querySelector<HTMLElement>(".manifesto__text");
  const manifestoWords = [...document.querySelectorAll<HTMLElement>(".manifesto .m-word")];

  const liftSec = document.querySelector<HTMLElement>(".lift");
  const liftPin = liftSec?.querySelector<HTMLElement>(".lift__pin");
  const liftCard = liftSec?.querySelector<HTMLElement>(".lift__card");
  const liftImgDuo = liftSec?.querySelector<HTMLElement>(".lift__img--duo");
  const liftImgCol = liftSec?.querySelector<HTMLElement>(".lift__img--colour");
  const liftCopy = liftSec?.querySelector<HTMLElement>(".lift__copy");
  const liftTitle = liftSec?.querySelector<HTMLElement>(".lift__title");
  const liftTitleSpans = [
    ...(liftSec?.querySelectorAll<HTMLElement>(".lift__title > span > span") || []),
  ];
  const liftRibbon = liftSec?.querySelector<SVGSVGElement>(".lift__ribbon");
  const liftRibbonPath = liftRibbon?.querySelector<SVGPathElement>("path");
  let liftRibbonLen = 0;
  let liftBase: {
    left: number;
    top: number;
    w: number;
    h: number;
    pinW: number;
    pinH: number;
  } | null = null;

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

  const storyTextEl = document.querySelector<HTMLElement>(".story__text");
  const storyWords = [...document.querySelectorAll<HTMLElement>(".story__word")];

  const deskSec = document.querySelector<HTMLElement>(".desk");
  const deskTable = deskSec?.querySelector<HTMLElement>(".desk__table");
  const deskPrints = [...(deskSec?.querySelectorAll<HTMLElement>(".print") || [])];
  deskPrints.forEach((el, s) => {
    el.style.zIndex = String(s + 1);
  });

  // Certificate lightbox modal
  const certModal = document.getElementById("cert-modal");
  const certImg = document.getElementById("cert-modal-img") as HTMLImageElement | null;
  const certMeta = document.getElementById("cert-modal-meta");
  const certTitle = document.getElementById("cert-modal-title");
  const certLink = document.getElementById("cert-modal-link") as HTMLAnchorElement | null;
  const certCloseBtn = certModal?.querySelector<HTMLElement>(".cert-modal__close");
  let lastCertTrigger: HTMLElement | null = null;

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
    certModal
      .querySelectorAll("[data-cert-close]")
      .forEach((el) => el.addEventListener("click", closeCertModal));
    window.addEventListener("keydown", (e) => {
      if (!certModal.classList.contains("is-open")) return;
      if (e.key === "Escape") {
        closeCertModal();
        return;
      }
      if (e.key === "Tab") {
        const focusables = [
          ...certModal.querySelectorAll<HTMLElement>(
            "a[href]:not([hidden]), button:not([disabled]):not([hidden])"
          ),
        ].filter((el) => el.offsetParent !== null || getComputedStyle(el).position === "fixed");
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first || !certModal.contains(document.activeElement))
        ) {
          e.preventDefault();
          last.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last || !certModal.contains(document.activeElement))
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  // 3. Interactive .values Draggable Card Deck
  const valuesSec = document.querySelector<HTMLElement>(".values");
  const deckEl = valuesSec?.querySelector<HTMLElement>(".deck");
  const nextBtn = valuesSec?.querySelector<HTMLButtonElement>(".values__next");
  const deckCards = [...(deckEl?.querySelectorAll<HTMLElement>(".deck__card") || [])];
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
    const tossTopCard = (dir: number, startDx = 0, startRot = 0) => {
      if (deckBusy || deckCards.length < 2) return;
      deckBusy = true;
      const top = deckCards.shift()!;
      top.style.transition = "transform .45s cubic-bezier(.55,0,.85,.35), opacity .45s ease";
      const outX = (dir || 1) * (window.innerWidth * 0.85);
      top.style.transform = `translate3d(${Math.round(outX + startDx)}px, -120px, 0) rotate(${Math.round((dir || 1) * 38 + startRot)}deg)`;
      top.style.opacity = "0";
      deckCards.push(top);
      layoutDeck(true);
      top.style.zIndex = String(deckCards.length + 2);
      setTimeout(() => {
        layoutDeck(false);
        deckBusy = false;
      }, 420);
    };
    nextBtn?.addEventListener("click", () => tossTopCard(1));

    let drag: { x: number; card: HTMLElement; lastDx: number } | null = null;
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
    const endDrag = (e: PointerEvent) => {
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
  const toolsSec = document.querySelector<HTMLElement>(".tools");
  const toolsField = toolsSec?.querySelector<HTMLElement>(".tools__field");
  let toolsCueDone = false;
  if (toolsField) {
    const items = [...toolsField.querySelectorAll<HTMLElement>(".tool")].map((el) => ({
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
        const rawX =
          ((col + 0.5 + jx + (row % 2) * 0.35) / (cols + 0.35)) * w -
          item.el.offsetWidth / 2;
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
      if (reducedMotion) {
        items.forEach((it) => {
          it.x = it.homeX;
          it.y = it.homeY;
        });
      }
    });

    let ptr: { x: number; y: number } | null = null;
    toolsField.addEventListener("pointermove", (e) => {
      const r = toolsField.getBoundingClientRect();
      ptr = { x: e.clientX - r.left, y: e.clientY - r.top };
    });
    toolsField.addEventListener("pointerleave", () => {
      ptr = null;
    });

    let lastToolsTs = performance.now();
    const tickTools = (now: number) => {
      const dt = Math.min((now - lastToolsTs) / 1000, 0.033) * 60;
      lastToolsTs = now;
      const fr = toolsField.getBoundingClientRect();
      if (!document.hidden && fr.bottom > -120 && fr.top < (window.innerHeight || 900) + 120) {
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

  const updateAboutScroll = () => {
    const vh = window.innerHeight || 900;

    const wr = whoSec.getBoundingClientRect();
    scatter = reducedMotion ? 0 : Math.pow(clamp(-wr.top / Math.max(1, wr.height), 0, 1), 2.2);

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
