export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/** Framerate-independent animation follow. Never changes the browser's scroll position. */
export function followScroll(current: number, target: number, dt: number, height: number, reduced: boolean) {
  if (reduced || !Number.isFinite(current)) return target;
  const alpha = 1 - Math.exp(-Math.max(0, dt) / 0.075);
  const next = current + (target - current) * alpha;
  const lag = Math.min(96, height * 0.12);
  const bounded = Math.max(target - lag, Math.min(target + lag, next));
  return Math.abs(target - bounded) < 0.05 ? target : bounded;
}

export function sectionProgress(y: number, top: number, height: number, frameHeight: number) {
  return clamp01((y - top) / Math.max(1, height - frameHeight));
}

export function overlap(y: number, viewport: number, top: number, height: number) {
  return Math.max(0, Math.min(y + viewport, top + height) - Math.max(y, top));
}