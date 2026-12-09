import { clamp, easePower1InOut, lerp, reducedMotion, tween } from "./utils";

export function initWorkSection(): void {
  const workEl = document.querySelector<HTMLElement>(".work");
  if (!workEl) return;

  const inkPaths = [...workEl.querySelectorAll<SVGPathElement>(".work__ink path")];
  if (inkPaths.length && !reducedMotion) {
    const lengths = inkPaths.map((p) => p.getTotalLength());
    const total = lengths.reduce((sum, l) => sum + l, 0) || 1;
    inkPaths.forEach((p, i) => {
      p.style.strokeDasharray = String(lengths[i]);
    });
    const applyDraw = (progress: number) => {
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

  const rows = [...workEl.querySelectorAll<HTMLElement>(".work__row")];
  const preview = workEl.querySelector<HTMLElement>(".work__preview");
  const img = preview?.querySelector<HTMLImageElement>("img");
  if (!rows.length || !preview || !img) return;

  const baseRot = -5;
  let mx = -1;
  let my = -1;
  let lastClientX = 0;
  let rotTimer = 0;
  let activeRow: HTMLElement | null = null;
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

  const step = (now: number) => {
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

  const setActiveRow = (row: HTMLElement | null) => {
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
    targetX =
      mx + 40 + pw <= window.innerWidth - pad ? mx + 40 : Math.max(pad, mx - 40 - pw);
    targetY = clamp(my - ph * 0.55, pad, Math.max(pad, window.innerHeight - ph - pad));
    const hit =
      (document.elementFromPoint(mx, my)?.closest(".work__row") as HTMLElement | null) || null;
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

export function initFeaturedShowcase(): void {
  const row = document.querySelector<HTMLElement>(".feat-row");
  if (!row) return;
  const items = [...row.querySelectorAll<HTMLElement>("[data-feat-item]")];
  if (!items.length) return;

  const hint = document.querySelector<HTMLElement>(".feat-hint");
  const isTouchEnv = matchMedia("(hover: none), (pointer: coarse)");
  const syncHint = () => {
    if (hint) {
      hint.textContent = isTouchEnv.matches
        ? "tap a card to preview"
        : "hover over a card to preview";
    }
  };
  syncHint();
  isTouchEnv.addEventListener?.("change", syncHint);

  let active: HTMLElement | null = null;
  const setActive = (next: HTMLElement | null) => {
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
      const target = e.target as Element | null;
      if (target?.closest(".feat-item__cta") && item.classList.contains("is-active")) return;
      if (target?.closest(".feat-item__cta")) e.preventDefault();
      if (isTouchEnv.matches || !matchMedia("(hover: hover)").matches) {
        setActive(active === item ? null : item);
      } else if (active !== item) {
        setActive(item);
      }
    });
    item.addEventListener("focusin", () => setActive(item));
  });

  row.addEventListener("focusout", (e) => {
    const related = e.relatedTarget as Node | null;
    if (!related || !row.contains(related)) setActive(null);
  });

  document.addEventListener("click", (e) => {
    const target = e.target as Node | null;
    if (active && target && !row.contains(target)) setActive(null);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && active) setActive(null);
  });
}
