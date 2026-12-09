export const html = document.documentElement;
export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const easePower2InOut = (t: number): number =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

export const easePower2Out = (t: number): number => 1 - (1 - t) * (1 - t);

export const easePower3Out = (t: number): number => 1 - Math.pow(1 - t, 3);

export const easePower1InOut = (t: number): number => -(Math.cos(Math.PI * t) - 1) / 2;

export const easeElasticOut = (t: number): number => {
  if (t === 0 || t === 1) return t;
  const p = 0.45;
  return Math.pow(2, -10 * t) * Math.sin(((t - p / 4) * (2 * Math.PI)) / p) + 1;
};

export const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export const mixHex = (a: string, b: string, t: number): string => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return (
    "#" +
    pa.map((v, i) => Math.round(lerp(v, pb[i], t)).toString(16).padStart(2, "0")).join("")
  );
};

export type CancellablePromise = Promise<void> & { cancel: () => void };

export function tween(
  durationSec: number,
  easeFn: (t: number) => number,
  onUpdate: (eased: number, raw: number) => void,
  delaySec = 0
): CancellablePromise {
  let cancelled = false;
  const promise = new Promise<void>((resolve) => {
    const startAt = performance.now() + delaySec * 1000;
    const durMs = Math.max(1, durationSec * 1000);
    const step = (now: number) => {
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
  }) as CancellablePromise;
  promise.cancel = () => {
    cancelled = true;
  };
  return promise;
}

declare global {
  interface Window {
    sbFilled?: Promise<void>;
    __wfScrollTo?: (destY: number) => void;
  }
}
