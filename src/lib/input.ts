import { frameLoop, type Frame } from "./frame";
import { clamp01, followScroll } from "./scrollMath";
import { getState, motion } from "./store";

export const TRACK_VH = 900;
export const TRACK_ID = "naust-track";
let stableVH = window.innerHeight;
export const trackPx = () => Math.round((TRACK_VH / 100) * stableVH);
export const trackMax = () => Math.max(1, trackPx() - stableVH);

/** Called by navigation only. Wheel, touch, keyboard and scrollbar remain native. */
export function scrollToPosition(top: number) {
  window.scrollTo({ top: Math.max(0, top), behavior: getState().motionOn ? "smooth" : "auto" });
}

export class NaustInput {
  onFrame?: (dt: number, time: number) => void;
  private unsubscribeInput?: () => void;
  private unsubscribeRender?: () => void;
  private reduced: boolean;
  private probe: HTMLDivElement | null = null;
  private resizeNeeded = true;
  private width = 0;
  private height = 0;
  private lastScroll = -Infinity;
  private targetX = 0;
  private targetY = 0;
  private touch: { id: number; x: number; y: number } | null = null;

  constructor(reduced: boolean) { this.reduced = reduced; }
  setReduced(value: boolean) { this.reduced = value; }
  private resize = () => { this.resizeNeeded = true; };

  private measureViewport() {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const width = document.documentElement.clientWidth;
    const keyboard = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? "");
    // Use visual viewport API for accurate height on mobile with dynamic toolbars/address bars
    const visualViewport = window.visualViewport;
    let height: number;
    if (visualViewport) {
      height = visualViewport.height;
    } else if (coarse && this.width === width && keyboard) {
      height = this.height;
    } else if (coarse) {
      height = this.probe?.offsetHeight || window.innerHeight;
    } else {
      height = window.innerHeight;
    }
    if (this.width === width && this.height === height) return;
    this.width = width;
    this.height = height;
    stableVH = height;
    motion.viewportWidth = width;
    motion.viewportHeight = height;
    document.documentElement.style.setProperty("--scene-vh", `${height / 100}px`);
    const spacer = document.getElementById(TRACK_ID);
    if (spacer) spacer.style.height = `${trackPx()}px`;
    frameLoop.invalidateLayout();
    // No scrollTo here: preserve native anchoring instead of jumping back to the story.
  }

  private input = (frame: Frame) => {
    if (this.resizeNeeded) { this.measureViewport(); this.resizeNeeded = false; }
    const y = Math.max(0, window.scrollY); // Safari elastic overscroll can be negative
    const previous = motion.scrollY;
    if (Math.abs(y - previous) > 0.2) { this.lastScroll = frame.now; motion.idle = 0; }
    motion.scrollY = y;
    motion.smoothY = followScroll(motion.smoothY, y, frame.dt, stableVH, this.reduced);
    motion.progress = clamp01(y / trackMax());
    motion.smooth = clamp01(motion.smoothY / trackMax());
    const speed = frame.dt > 0 ? (y - previous) / (stableVH * frame.dt) : 0;
    const follow = 1 - Math.exp(-Math.min(frame.dt, 1) / 0.08);
    motion.vel += (Math.max(-1, Math.min(1, speed)) - motion.vel) * follow;
    motion.velAbs = Math.abs(motion.vel);
    motion.isScrolling = frame.now - this.lastScroll < 160 || Math.abs(y - motion.smoothY) > 0.5;
    motion.px += (this.targetX - motion.px) * follow;
    motion.py += (this.targetY - motion.py) * follow;
    motion.idle += frame.dt;
    motion.pointerSpeed *= Math.exp(-frame.dt * 9);
    motion.pulse *= Math.exp(-frame.dt * 6);
  };

  private pointerMove = (e: PointerEvent) => {
    // A phone swipe scrolls the page; it must not also swing the camera.
    if (e.pointerType === "touch") {
      if (this.touch && Math.hypot(e.clientX - this.touch.x, e.clientY - this.touch.y) > 8) this.touch = null;
      return;
    }
    if (this.reduced) return;
    const x = (e.clientX / Math.max(1, this.width)) * 2 - 1;
    const y = (e.clientY / Math.max(1, this.height)) * 2 - 1;
    motion.pointerSpeed = Math.min(1, Math.hypot(x - this.targetX, y - this.targetY) * 8);
    this.targetX = x;
    this.targetY = y;
    motion.idle = 0;
  };

  private pointerDown = (e: PointerEvent) => {
    if ((e.target as Element).closest("button, a, input, textarea, select, [role=slider]")) return;
    if (e.pointerType === "touch") this.touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
    else { motion.pulse = 1; motion.idle = 0; }
  };
  private pointerUp = (e: PointerEvent) => {
    if (this.touch?.id === e.pointerId && !motion.isScrolling) motion.pulse = 1;
    this.touch = null;
  };
  private pointerCancel = () => { this.touch = null; };

  scrollToProgress(progress: number) { scrollToPosition(clamp01(progress) * trackMax()); }

  start() {
    if (this.unsubscribeInput) return;
    this.probe = document.createElement("div");
    this.probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
    document.body.append(this.probe);
    this.resizeNeeded = true;
    motion.scrollY = motion.smoothY = Math.max(0, window.scrollY);
    this.unsubscribeInput = frameLoop.subscribe(this.input, 0);
    // Draw only after all section drafts and UI transforms have been updated.
    this.unsubscribeRender = frameLoop.subscribe(({ dt, time }) => this.onFrame?.(dt, time), 100);
    window.addEventListener("resize", this.resize, { passive: true });
    window.addEventListener("pointermove", this.pointerMove, { passive: true });
    window.addEventListener("pointerdown", this.pointerDown, { passive: true });
    window.addEventListener("pointerup", this.pointerUp, { passive: true });
    window.addEventListener("pointercancel", this.pointerCancel, { passive: true });
  }

  stop() {
    this.unsubscribeInput?.(); this.unsubscribeInput = undefined;
    this.unsubscribeRender?.(); this.unsubscribeRender = undefined;
    this.probe?.remove(); this.probe = null;
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("pointermove", this.pointerMove);
    window.removeEventListener("pointerdown", this.pointerDown);
    window.removeEventListener("pointerup", this.pointerUp);
    window.removeEventListener("pointercancel", this.pointerCancel);
  }
}
