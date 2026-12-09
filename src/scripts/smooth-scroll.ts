import { type CancellablePromise, clamp, easePower3Out, html, lerp, reducedMotion, tween } from "./utils";

export function initSmoothScroll(syncAnimationsNow: () => void): void {
  const coarseOnly =
    matchMedia("(pointer: coarse)").matches && !matchMedia("(hover: hover)").matches;
  if (reducedMotion || coarseOnly) return;

  let currentY = scrollY;
  let targetY = scrollY;
  let lastWrittenY = scrollY;
  let rafId = 0;
  let lastTime = 0;
  let anchorAnim: CancellablePromise | null = null;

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

  const shouldBypassWheel = (target: EventTarget | null, deltaY: number): boolean => {
    if (
      html.classList.contains("menu-open") ||
      html.classList.contains("is-loading") ||
      document.querySelector(".cert-modal.is-open")
    ) {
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

  const step = (now: number) => {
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

  window.__wfScrollTo = (destY: number) => {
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
