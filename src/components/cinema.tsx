import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { observeSection } from "../lib/scroll";
import type { TakeoverState } from "../lib/store";

/* ============================================================
   Shared cinematic takeover primitives.
   A takeover is a tall section whose inner frame is sticky for the
   viewport. Scroll progress through the section (0..1) scrubs
   everything. Native scroll only; no timers; fully reversible.
   ============================================================ */

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const range = (a: number, b: number, x: number) => smooth(clamp01((x - a) / (b - a)));
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/**
 * Runs `fn(progress)` each frame while the section is on screen.
 * `progress` is 0 when the section top reaches the viewport top and 1 when
 * the section bottom reaches the viewport bottom.
 */
export function useScrub(ref: RefObject<HTMLElement | null>, fn: (p: number, dt: number, state: TakeoverState) => void) {
  const callback = useRef(fn);
  callback.current = fn;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return observeSection(el,
      ({ progress, visible }, { dt }, draft) => callback.current(visible ? progress : -1, Math.min(dt, 0.25), draft),
      { takeover: true, continuous: true },
    );
  }, [ref]);
}

/** Set a style only when the value changed, to avoid style thrash. */
export function setStyle(el: HTMLElement | null, prop: string, value: string) {
  if (!el) return;
  if (prop === "textContent") {
    if (el.textContent !== value) el.textContent = value;
    return;
  }
  // Composite the bars instead of changing layout on every scroll frame.
  if (prop === "height" && el.dataset.cinemaBar !== undefined) {
    const fraction = Math.min(1, parseFloat(value) / 76);
    setStyle(el, "transform", `scaleY(${fraction.toFixed(4)})`);
    return;
  }
  if ((el as HTMLElement & { __s?: Record<string, string> }).__s?.[prop] === value) return;
  const store = ((el as HTMLElement & { __s?: Record<string, string> }).__s ??= {});
  store[prop] = value;
  (el.style as unknown as Record<string, string>)[prop] = value;
}

/** Two bars (top+bottom) wrapped in one ref-driven component. */
export function CinemaBars({ topRef, botRef }: { topRef: RefObject<HTMLDivElement | null>; botRef: RefObject<HTMLDivElement | null> }) {
  return (
    <>
      <div ref={topRef} data-cinema-bar aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[76px] origin-top bg-ink" style={{ transform: "scaleY(0)" }} />
      <div ref={botRef} data-cinema-bar aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[76px] origin-bottom bg-ink" style={{ transform: "scaleY(0)" }} />
    </>
  );
}

/** KEEP SCROLLING cue with a falling line of light. Opacity driven by a ref. */
export function KeepScrolling({ cueRef, className = "" }: { cueRef: RefObject<HTMLDivElement | null>; className?: string }) {
  return (
    <div
      ref={cueRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-1.5 ${className}`}
      style={{ opacity: 0 }}
    >
      <span className="mono text-[0.58rem] tracking-[0.38em] text-bone-2">KEEP SCROLLING</span>
      <span className="cue-line" style={{ height: 28 }} />
    </div>
  );
}

/** A block whose opacity/translate are driven from a ref (no React re-render). */
export function Landing({ blockRef, children, className = "" }: { blockRef: RefObject<HTMLDivElement | null>; children: ReactNode; className?: string }) {
  return (
    <div ref={blockRef} className={className} style={{ opacity: 0, transform: "translate3d(0, 24px, 0)" }}>
      {children}
    </div>
  );
}

