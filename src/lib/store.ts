/**
 * Two-layer state:
 *  - `motion`  : mutable, read/written every frame. NEVER triggers React.
 *  - `state`   : discrete UI state, React-visible via useSyncExternalStore.
 *  - `track()` : analytics. Scene reaches, signature moment, CTA, form.
 */

export interface MotionState {
  scrollY: number;
  smoothY: number;
  viewportWidth: number;
  viewportHeight: number;
  isScrolling: boolean;
  takeoverId: string | null;
  /** raw scroll progress 0..1 (the day) */
  progress: number;
  /** damped scroll progress */
  smooth: number;
  /** damped scroll velocity, roughly -1..1 */
  vel: number;
  velAbs: number;
  /** pointer, -1..1 in each axis, damped */
  px: number;
  py: number;
  pointerSpeed: number;
  /** seconds since last input */
  idle: number;
  /** screen-space position of the light band, 0..1, plus its width */
  lit: number;
  litW: number;
  litAlpha: number;
  /** scene index + local progress */
  scene: number;
  sceneLocal: number;
  /** pointer pulse from a click/tap on the hall */
  pulse: number;
  /** device tilt, rad */
  tilt: number;
  fps: number;
  /** "Compose your hour" takeover: 0 = story camera, 1 = composer camera */
  composer: TakeoverState;
}

export interface TakeoverState {
  /** 0 = story camera, 1 = takeover camera */
  active: number;
  /** floor position of the ridge light, metres from centre (−7.4..7.4) */
  slotX: number;
  /** half-width of the band, metres */
  slotW: number;
  /** key light strength 0..1.6 */
  key: number;
  temp: [number, number, number];
  /** 0 = day, 1 = night */
  night: number;
  lantern: number;
  layout: "ceremony" | "banquet" | "concert" | "empty";
  /** optional camera override (world space). Blended with `active`. */
  cam: { p: [number, number, number]; t: [number, number, number]; fov: number } | null;
  /** 0..1 how strongly the camera override pulls (0 = keep composer pose) */
  camWeight: number;
  /** light travelling along the roof structure (acoustic section) */
  structure: number;
  /** concert rig strength override, −1 = use story */
  rig: number;
  /** how far furniture is dressed 0..1, −1 = use story */
  furnish: number;
  crowd: number;
}

/** boot progress, read imperatively by the preloader */
export const boot = { p: 0, done: false, webgl: false };

export const motion: MotionState = {
  scrollY: 0,
  smoothY: 0,
  viewportWidth: window.innerWidth,
  viewportHeight: window.innerHeight,
  isScrolling: false,
  takeoverId: null,
  progress: 0,
  smooth: 0,
  vel: 0,
  velAbs: 0,
  px: 0,
  py: 0,
  pointerSpeed: 0,
  idle: 0,
  lit: 0.5,
  litW: 0.14,
  litAlpha: 0,
  scene: 0,
  sceneLocal: 0,
  pulse: 0,
  tilt: 0,
  fps: 60,
  composer: {
    active: 0,
    slotX: -2.4,
    slotW: 1.2,
    key: 1.2,
    temp: [1, 0.78, 0.52],
    night: 0,
    lantern: 0.45,
    layout: "banquet",
    cam: null,
    camWeight: 0,
    structure: 0,
    rig: -1,
    furnish: -1,
    crowd: -1,
  },
};

export function createTakeoverState(): TakeoverState {
  return {
    active: 0, slotX: -2.4, slotW: 1.2, key: 1.2,
    temp: [1, 0.78, 0.52], night: 0, lantern: 0.45, layout: "banquet",
    cam: null, camWeight: 0, structure: 0, rig: -1, furnish: -1, crowd: -1,
  };
}

/** Read-only inspection hook for QA tooling (same pattern as __naustEvents). */
declare global {
  interface Window {
    __naustMotion?: MotionState;
  }
}
if (typeof window !== "undefined") window.__naustMotion = motion;

export type Quality = "high" | "medium" | "low";

export interface AppState {
  booting: boolean;
  /** 0..1 preloader */
  load: number;
  ready: boolean;
  skipped: boolean;
  soundOn: boolean;
  soundCaption: string;
  motionOn: boolean;
  quality: Quality;
  autoQuality: boolean;
  scene: number;
  menuOpen: boolean;
  guiOpen: boolean;
  webgl: boolean;
  /** shown after the finale form submits */
  confirmation: string | null;
}

let state: AppState = {
  booting: true,
  load: 0,
  ready: false,
  skipped: false,
  soundOn: false,
  soundCaption: "Silent",
  motionOn: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  quality: "high",
  autoQuality: true,
  scene: 0,
  menuOpen: false,
  guiOpen: false,
  webgl: true,
  confirmation: null,
};

const listeners = new Set<() => void>();
const snapshotListeners = new Set<() => void>();

export const getState = () => state;

export function setState(patch: Partial<AppState>) {
  let changed = false;
  for (const k of Object.keys(patch) as (keyof AppState)[]) {
    if (state[k] !== patch[k]) {
      changed = true;
      break;
    }
  }
  if (!changed) return;
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function subscribeSnapshot(l: () => void) {
  snapshotListeners.add(l);
  return () => snapshotListeners.delete(l);
}

import { useSyncExternalStore } from "react";

export function useStore(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}

/** Called by the world ~10x/sec so React only re-renders on scene change. */
export function publishScene(i: number) {
  if (state.scene !== i) {
    state = { ...state, scene: i };
    listeners.forEach((l) => l());
    snapshotListeners.forEach((l) => l());
  }
}

/* ---------------- analytics ---------------- */

const seen = new Set<string>();
type DataLayer = unknown[];
declare global {
  interface Window {
    dataLayer?: DataLayer;
    __naustEvents?: { event: string; data?: Record<string, unknown>; t: number }[];
  }
}

export function track(event: string, data?: Record<string, unknown>) {
  const rec = { event, data, t: Math.round(performance.now()) };
  window.__naustEvents = window.__naustEvents || [];
  window.__naustEvents.push(rec);
  if (!window.dataLayer) window.dataLayer = [];
  window.dataLayer.push({ event: `naust_${event}`, ...data });
  if (location.hostname === "localhost" || location.hostname === "127.0.0.1")
    console.debug("[naust]", event, data ?? "");
}

/** fires once per unique key — used for scene_view / signature moment */
export function trackOnce(key: string, event: string, data?: Record<string, unknown>) {
  if (seen.has(key)) return;
  seen.add(key);
  track(event, data);
}
