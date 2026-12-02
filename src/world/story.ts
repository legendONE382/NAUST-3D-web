/**
 * NAUST — Master Timeline & Choreographed Camera Spline.
 *
 * One persistent canvas, eight narrative beats from 05:12 dawn to 03:12 next
 * morning. Camera moves along a doorway-safe Catmull-Rom spline so it glides
 * cleanly from the fjord cove through the open 5.6 m timber water doors, down
 * the glulam cathedral nave, and back out onto the moonlit water without ever
 * clipping a wall or roof.
 */

export type BeatId =
  | "arrival"
  | "slot"
  | "loadin"
  | "ceremony"
  | "table"
  | "night"
  | "after"
  | "finale";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Beat {
  id: BeatId;
  label: string;
  clock: string;
  start: number;
  end: number;

  cam: { p: Vec3; t: Vec3; fov: number };
  light: {
    slotX: number;
    slotW: number;
    key: number;
    temp: [number, number, number];
    sunEl: number;
    rig: number;
    lantern: number;
  };
  grade: {
    exposure: number;
    shadow: [number, number, number];
    highlight: [number, number, number];
    sat: number;
    contrast: number;
    fog: number;
    fogColor: [number, number, number];
  };
  audio: { root: number; chord: number[]; cutoff: number; wet: number; caption: string };
  build: number;
  crowd: number;
  motes: number;
  water: number;
}

export const BEATS: Beat[] = [
  {
    id: "arrival",
    label: "Arrival — 05:12",
    clock: "05:12",
    start: 0,
    end: 0.13,
    cam: { p: { x: 21.5, y: 4.8, z: 44.0 }, t: { x: -2.0, y: 4.8, z: 3.0 }, fov: 38 },
    light: {
      slotX: 6.2,
      slotW: 3.4,
      key: 0.95,
      temp: [1.0, 0.72, 0.48],
      sunEl: 8,
      rig: 0,
      lantern: 0.35,
    },
    grade: {
      exposure: 1.04,
      shadow: [0.09, 0.12, 0.15],
      highlight: [1.0, 0.80, 0.60],
      sat: 0.92,
      contrast: 1.05,
      fog: 0.0065,
      fogColor: [0.56, 0.50, 0.46],
    },
    audio: { root: 55, chord: [0, 7, 14], cutoff: 440, wet: 0.62, caption: "Low drone, water, first birds" },
    build: 0,
    crowd: 0,
    motes: 0.25,
    water: 1,
  },
  {
    id: "slot",
    label: "The line crosses",
    clock: "07:40",
    start: 0.13,
    end: 0.29,
    cam: { p: { x: -1.4, y: 2.3, z: 17.5 }, t: { x: 1.5, y: 3.8, z: -14.0 }, fov: 43 },
    light: {
      slotX: 2.8,
      slotW: 2.1,
      key: 1.45,
      temp: [1.0, 0.86, 0.66],
      sunEl: 26,
      rig: 0,
      lantern: 0.12,
    },
    grade: {
      exposure: 1.06,
      shadow: [0.09, 0.11, 0.13],
      highlight: [1.0, 0.91, 0.76],
      sat: 0.96,
      contrast: 1.08,
      fog: 0.006,
      fogColor: [0.56, 0.53, 0.50],
    },
    audio: { root: 62, chord: [0, 7, 16, 23], cutoff: 900, wet: 0.55, caption: "Drone opens a fourth — dust in the beam" },
    build: 0,
    crowd: 0,
    motes: 1.0,
    water: 0.55,
  },
  {
    id: "loadin",
    label: "Load-in",
    clock: "11:26",
    start: 0.29,
    end: 0.43,
    cam: { p: { x: 4.5, y: 5.1, z: 10.8 }, t: { x: -1.5, y: 1.5, z: -9.5 }, fov: 46 },
    light: {
      slotX: 0.4,
      slotW: 1.25,
      key: 1.62,
      temp: [1.0, 0.96, 0.89],
      sunEl: 52,
      rig: 0,
      lantern: 0.08,
    },
    grade: {
      exposure: 1.08,
      shadow: [0.10, 0.11, 0.13],
      highlight: [1.0, 0.97, 0.92],
      sat: 0.90,
      contrast: 1.04,
      fog: 0.005,
      fogColor: [0.58, 0.58, 0.58],
    },
    audio: { root: 62, chord: [0, 5, 12], cutoff: 1500, wet: 0.4, caption: "Workshop pulse, crates, radio" },
    build: 1,
    crowd: 0,
    motes: 0.75,
    water: 0.4,
  },
  {
    id: "ceremony",
    label: "The quiet part",
    clock: "17:44",
    start: 0.43,
    end: 0.55,
    cam: { p: { x: -0.5, y: 1.9, z: 13.5 }, t: { x: 0.0, y: 2.9, z: -18.0 }, fov: 40 },
    light: {
      slotX: -2.4,
      slotW: 2.5,
      key: 1.32,
      temp: [1.0, 0.76, 0.50],
      sunEl: 19,
      rig: 0,
      lantern: 0.42,
    },
    grade: {
      exposure: 1.04,
      shadow: [0.10, 0.09, 0.09],
      highlight: [1.0, 0.82, 0.58],
      sat: 1.02,
      contrast: 1.09,
      fog: 0.0065,
      fogColor: [0.56, 0.44, 0.37],
    },
    audio: { root: 58, chord: [0, 4, 11, 16], cutoff: 700, wet: 0.72, caption: "Strings, breath, one held note" },
    build: 1,
    crowd: 0,
    motes: 1.2,
    water: 0.5,
  },
  {
    id: "table",
    label: "Forty metres of table",
    clock: "19:08",
    start: 0.55,
    end: 0.67,
    cam: { p: { x: 0.0, y: 3.15, z: 15.0 }, t: { x: 0.0, y: 1.35, z: -12.0 }, fov: 44 },
    light: {
      slotX: -4.8,
      slotW: 3.0,
      key: 0.72,
      temp: [1.0, 0.64, 0.36],
      sunEl: 7,
      rig: 0,
      lantern: 1.0,
    },
    grade: {
      exposure: 1.05,
      shadow: [0.10, 0.08, 0.08],
      highlight: [1.0, 0.76, 0.48],
      sat: 1.04,
      contrast: 1.08,
      fog: 0.0075,
      fogColor: [0.40, 0.31, 0.28],
    },
    audio: { root: 65, chord: [0, 3, 10, 15], cutoff: 620, wet: 0.6, caption: "Low keys, glass, forty voices" },
    build: 1,
    crowd: 0,
    motes: 1.05,
    water: 0.45,
  },
  {
    id: "night",
    label: "800 standing",
    clock: "22:15",
    start: 0.67,
    end: 0.81,
    cam: { p: { x: -4.6, y: 3.0, z: 14.0 }, t: { x: 0.6, y: 3.8, z: -16.5 }, fov: 50 },
    light: {
      slotX: -6.5,
      slotW: 2.2,
      key: 0.16,
      temp: [0.64, 0.80, 1.0],
      sunEl: -6,
      rig: 1,
      lantern: 0.35,
    },
    grade: {
      exposure: 0.96,
      shadow: [0.06, 0.08, 0.12],
      highlight: [0.70, 0.82, 1.0],
      sat: 0.98,
      contrast: 1.15,
      fog: 0.009,
      fogColor: [0.12, 0.16, 0.24],
    },
    audio: { root: 49, chord: [0, 7, 12, 19], cutoff: 260, wet: 0.5, caption: "Sub bass, one kick, the roof breathing" },
    build: 0,
    crowd: 1,
    motes: 0.65,
    water: 0.3,
  },
  {
    id: "after",
    label: "Back to the fjord",
    clock: "02:36",
    start: 0.81,
    end: 0.89,
    cam: { p: { x: -6.8, y: 2.5, z: 38.5 }, t: { x: 0.0, y: 4.8, z: 8.0 }, fov: 42 },
    light: {
      slotX: -5.8,
      slotW: 2.8,
      key: 0.14,
      temp: [0.62, 0.76, 1.0],
      sunEl: -14,
      rig: 0,
      lantern: 0.45,
    },
    grade: {
      exposure: 0.94,
      shadow: [0.05, 0.08, 0.12],
      highlight: [0.64, 0.74, 0.92],
      sat: 0.78,
      contrast: 1.05,
      fog: 0.0085,
      fogColor: [0.11, 0.15, 0.21],
    },
    audio: { root: 55, chord: [0, 7, 14], cutoff: 340, wet: 0.8, caption: "Water only. A chair being put away." },
    build: 0,
    crowd: 0,
    motes: 0.25,
    water: 1,
  },
  {
    id: "finale",
    label: "Your day",
    clock: "03:12",
    start: 0.89,
    end: 1.001,
    cam: { p: { x: 27.5, y: 12.5, z: 47.0 }, t: { x: -1.5, y: 4.2, z: 0.0 }, fov: 40 },
    light: {
      slotX: 4.2,
      slotW: 2.6,
      key: 0.62,
      temp: [1.0, 0.74, 0.48],
      sunEl: 6,
      rig: 0,
      lantern: 0.75,
    },
    grade: {
      exposure: 1.02,
      shadow: [0.08, 0.10, 0.13],
      highlight: [1.0, 0.78, 0.54],
      sat: 0.94,
      contrast: 1.06,
      fog: 0.0068,
      fogColor: [0.34, 0.32, 0.36],
    },
    audio: { root: 62, chord: [0, 4, 7, 14], cutoff: 1100, wet: 0.66, caption: "Full chord. The offer." },
    build: 0,
    crowd: 0,
    motes: 0.55,
    water: 0.85,
  },
];

/** Named camera stops for interactive room inspection from the Spaces Studio */
export type RoomPresetId = "hall" | "slipway" | "quay" | "kitchen";
export const ROOM_PRESETS: Record<RoomPresetId, { progress: number; label: string }> = {
  hall: { progress: 0.19, label: "The Main Hall — 07:40" },
  slipway: { progress: 0.48, label: "The Concrete Slipway — 17:44" },
  quay: { progress: 0.04, label: "The Fjord Quay & Pier — 05:12" },
  kitchen: { progress: 0.59, label: "The Banquet & North Kitchen — 19:08" },
};

/* Doorway-safe camera path control nodes (progress -> exact position, target, fov)
   Explicit doorway transits at p=0.115 and p=0.818 guarantee the camera ALWAYS
   glides right through the open 5.6m south water doors! */
interface CamNode {
  u: number;
  p: Vec3;
  t: Vec3;
  fov: number;
}

const CAM_NODES: CamNode[] = [
  { u: 0.00, p: { x: 21.5, y: 4.8, z: 44.0 }, t: { x: -2.0, y: 4.8, z: 3.0 }, fov: 38 },
  { u: 0.07, p: { x: 15.0, y: 3.9, z: 38.0 }, t: { x: -0.8, y: 4.5, z: 4.0 }, fov: 39 },
  // Doorway transit IN — glides directly through open 5.6 m south pivot doors
  { u: 0.125, p: { x: 0.6, y: 2.75, z: 25.0 }, t: { x: 0.4, y: 3.8, z: -8.0 }, fov: 41 },
  { u: 0.18, p: { x: -1.4, y: 2.3, z: 17.5 }, t: { x: 1.5, y: 3.8, z: -14.0 }, fov: 43 },
  { u: 0.27, p: { x: -0.6, y: 2.6, z: 15.0 }, t: { x: 0.6, y: 3.4, z: -14.0 }, fov: 43 },
  { u: 0.34, p: { x: 4.4, y: 5.1, z: 10.8 }, t: { x: -1.5, y: 1.5, z: -9.5 }, fov: 46 },
  { u: 0.41, p: { x: 3.2, y: 4.3, z: 11.8 }, t: { x: -0.8, y: 2.0, z: -12.0 }, fov: 44 },
  { u: 0.48, p: { x: -0.5, y: 1.9, z: 13.5 }, t: { x: 0.0, y: 2.9, z: -18.0 }, fov: 40 },
  { u: 0.54, p: { x: -0.2, y: 2.3, z: 14.5 }, t: { x: 0.0, y: 2.1, z: -15.0 }, fov: 42 },
  { u: 0.60, p: { x: 0.0, y: 3.15, z: 15.0 }, t: { x: 0.0, y: 1.35, z: -12.0 }, fov: 44 },
  { u: 0.66, p: { x: -2.0, y: 3.1, z: 14.6 }, t: { x: 0.2, y: 2.4, z: -14.0 }, fov: 47 },
  { u: 0.73, p: { x: -4.6, y: 3.0, z: 14.0 }, t: { x: 0.6, y: 3.8, z: -16.5 }, fov: 50 },
  { u: 0.79, p: { x: -2.2, y: 2.8, z: 17.5 }, t: { x: 0.2, y: 4.0, z: -10.0 }, fov: 46 },
  // Doorway transit OUT — glides straight back out over the slipway into the fjord
  { u: 0.825, p: { x: -0.4, y: 2.6, z: 24.5 }, t: { x: 0.0, y: 4.5, z: 0.0 }, fov: 43 },
  { u: 0.865, p: { x: -6.8, y: 2.5, z: 38.5 }, t: { x: 0.0, y: 4.8, z: 8.0 }, fov: 42 },
  { u: 0.93, p: { x: 12.0, y: 7.5, z: 45.0 }, t: { x: -0.8, y: 4.5, z: 4.0 }, fov: 41 },
  { u: 1.00, p: { x: 27.5, y: 12.5, z: 47.0 }, t: { x: -1.5, y: 4.2, z: 0.0 }, fov: 40 },
];

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/** Sample smooth Catmull-Rom doorway-safe camera pose at progress u in [0, 1]. */
export function sampleCamera(u: number): { p: Vec3; t: Vec3; fov: number } {
  const g = clamp01(u);
  let i = 0;
  for (let k = 0; k < CAM_NODES.length - 1; k++) {
    if (g >= CAM_NODES[k].u && g <= CAM_NODES[k + 1].u) {
      i = k;
      break;
    }
  }
  const n0 = CAM_NODES[Math.max(0, i - 1)];
  const n1 = CAM_NODES[i];
  const n2 = CAM_NODES[Math.min(CAM_NODES.length - 1, i + 1)];
  const n3 = CAM_NODES[Math.min(CAM_NODES.length - 1, i + 2)];
  const span = Math.max(0.0001, n2.u - n1.u);
  const f = clamp01((g - n1.u) / span);

  return {
    p: {
      x: catmull(n0.p.x, n1.p.x, n2.p.x, n3.p.x, f),
      y: catmull(n0.p.y, n1.p.y, n2.p.y, n3.p.y, f),
      z: catmull(n0.p.z, n1.p.z, n2.p.z, n3.p.z, f),
    },
    t: {
      x: catmull(n0.t.x, n1.t.x, n2.t.x, n3.t.x, f),
      y: catmull(n0.t.y, n1.t.y, n2.t.y, n3.t.y, f),
      z: catmull(n0.t.z, n1.t.z, n2.t.z, n3.t.z, f),
    },
    fov: catmull(n0.fov, n1.fov, n2.fov, n3.fov, f),
  };
}

export interface StorySample {
  beat: Beat;
  next: Beat;
  local: number;
  mix: number;
  global: number;
}

export function sampleStory(p: number): StorySample {
  const g = clamp01(p);
  let i = 0;
  for (let k = 0; k < BEATS.length; k++) {
    if (g >= BEATS[k].start && g < BEATS[k].end) {
      i = k;
      break;
    }
    if (k === BEATS.length - 1) i = k;
  }
  const beat = BEATS[i];
  const next = BEATS[Math.min(i + 1, BEATS.length - 1)];
  const raw = clamp01((g - beat.start) / (beat.end - beat.start));
  const local = smooth(clamp01((raw - 0.16) / 0.70));
  return { beat, next, local, mix: i === BEATS.length - 1 ? 0 : local, global: g };
}

export const mixNum = lerp;
export const mixVec = (a: [number, number, number], b: [number, number, number], t: number) =>
  [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)] as [number, number, number];

export const SCENE_COUNT = BEATS.length;
