import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  SOLID_VERT,
  LIT_FRAG,
  FLOOR_VERT,
  FLOOR_FRAG,
  WATER_FRAG,
  SKY_VERT,
  SKY_FRAG,
  BEAM_VERT,
  BEAM_FRAG,
  DUST_VERT,
  DUST_FRAG,
  BUILD_VERT,
  CROWD_VERT,
  CROWD_FRAG,
} from "./glsl";
import {
  glulamMaps,
  acousticSlatMaps,
  claddingMaps,
  roofMaps,
  concreteMaps,
  deckMaps,
  graniteMaps,
  steelMaps,
  terrainMaps,
  shadowTexture,
} from "./textures";

/* ============================================================
   NAUST — Architectural Hall + Hardangerfjord Landscape.
   16 m clear span (x ±8), 44 m long (z -22..22), eaves 5.4 m,
   apex 12.6 m, open glazed skylight ridge 0.84 m wide.
   Zero overlapping planes, zero poking arches, real shadows,
   panoramic fjord glazing, sculpted 3D fjord terrain & pines.
   ============================================================ */

export interface Shared {
  uTime: THREE.IUniform<number>;
  uSlot: THREE.IUniform<THREE.Vector4>;
  uSlotCol: THREE.IUniform<THREE.Color>;
  uSlotDir: THREE.IUniform<THREE.Vector3>;
  uSunSky: THREE.IUniform<THREE.Vector3>;
  uRigCol: THREE.IUniform<THREE.Color>;
  uRig: THREE.IUniform<number>;
  uLantern: THREE.IUniform<number>;
  uKey: THREE.IUniform<number>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uFogCol: THREE.IUniform<THREE.Color>;
  uFogD: THREE.IUniform<number>;
  uMotes: THREE.IUniform<number>;
  uCam: THREE.IUniform<THREE.Vector3>;
  uReduced: THREE.IUniform<number>;
  uPulse: THREE.IUniform<number>;
  uStructure: THREE.IUniform<number>;
}

export function createShared(): Shared {
  return {
    uTime: { value: 0 },
    uSlot: { value: new THREE.Vector4(0, 1.2, 0.4, 1) },
    uSlotCol: { value: new THREE.Color(1, 0.84, 0.64) },
    uSlotDir: { value: new THREE.Vector3(0.3, 0.8, 0.4) },
    uSunSky: { value: new THREE.Vector3(0.2, 0.5, 0.8) },
    uRigCol: { value: new THREE.Color(0.58, 0.76, 1.0) },
    uRig: { value: 0 },
    uLantern: { value: 0 },
    uKey: { value: 1 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.5) },
    uFogCol: { value: new THREE.Color(0.45, 0.44, 0.44) },
    uFogD: { value: 0.008 },
    uMotes: { value: 1 },
    uCam: { value: new THREE.Vector3() },
    uReduced: { value: 0 },
    uPulse: { value: 0 },
    uStructure: { value: 0 },
  };
}

export function makeLitMaterial(shared: Shared, colA: number, colB: number, instanced = false) {
  return new THREE.ShaderMaterial({
    vertexShader: instanced ? BUILD_VERT : SOLID_VERT,
    fragmentShader: LIT_FRAG,
    uniforms: {
      uTime: shared.uTime,
      uSlot: shared.uSlot,
      uSlotCol: shared.uSlotCol,
      uRigCol: shared.uRigCol,
      uRig: shared.uRig,
      uLantern: shared.uLantern,
      uKey: shared.uKey,
      uSunDir: shared.uSunDir,
      uFogCol: shared.uFogCol,
      uFogD: shared.uFogD,
      uCam: shared.uCam,
      uBuild: { value: 0 },
      uColA: { value: new THREE.Color(colA) },
      uColB: { value: new THREE.Color(colB) },
    },
  });
}

/* ---------- Geometry helpers ---------- */
function box(w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
  m.setPosition(x, y, z);
  g.applyMatrix4(m);
  return g;
}
function cyl(rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
  m.setPosition(x, y, z);
  g.applyMatrix4(m);
  return g;
}
function merge(geos: THREE.BufferGeometry[]) {
  const norm = geos.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    if (!g.getAttribute("uv")) {
      const cnt = g.getAttribute("position").count;
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
    }
    return g;
  });
  return mergeGeometries(norm, false)!;
}

/* Deterministic RNG & smooth 2D fBM for real 3D Hardangerfjord terrain */
function mkRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function hash2(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function noise2(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm2(x: number, y: number, oct = 4) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    v += a * noise2(x * f, y * f);
    f *= 2.04;
    a *= 0.5;
  }
  return v;
}

/* ---------- Exact Architectural Portal Frame (matches pitched roof cleanly) ---------- */
const EAVE_X = 8.0;
const EAVE_Y = 5.4;
const SLIT_HALF = 0.42;
const APEX_Y = 12.6;
const PITCH_RUN = EAVE_X - SLIT_HALF;
const PITCH_RISE = APEX_Y - EAVE_Y;
const PITCH_ANG = Math.atan2(PITCH_RISE, PITCH_RUN);

function portalFrameGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const rafterLen = Math.hypot(PITCH_RUN, PITCH_RISE) - 0.12;
  for (const s of [1, -1]) {
    // Vertical tapered glulam column inside the wall line
    parts.push(box(0.36, EAVE_Y - 0.15, 0.44, s * (EAVE_X - 0.24), (EAVE_Y - 0.15) * 0.5 + 0.08, 0));
    // Pitched glulam rafter strictly tucked below the exterior roof plane
    const midX = s * (SLIT_HALF + PITCH_RUN * 0.5);
    const midY = EAVE_Y + PITCH_RISE * 0.5 - 0.34;
    parts.push(box(rafterLen, 0.48, 0.38, midX, midY, 0, 0, 0, -s * PITCH_ANG));
    // Sculptural knee brace haunch at the eave joint
    parts.push(box(1.5, 0.24, 0.3, s * (EAVE_X - 0.85), EAVE_Y - 0.65, 0, 0, 0, s * 0.68));
  }
  return merge(parts);
}

/** Gable pentagon matching exact roof slope. */
function gableGeometry(openDoor: boolean, upperGlassHole: boolean) {
  const s = new THREE.Shape();
  s.moveTo(-EAVE_X - 0.1, 0);
  s.lineTo(EAVE_X + 0.1, 0);
  s.lineTo(EAVE_X + 0.1, EAVE_Y);
  s.lineTo(SLIT_HALF, APEX_Y - 0.05);
  s.lineTo(-SLIT_HALF, APEX_Y - 0.05);
  s.lineTo(-EAVE_X - 0.1, EAVE_Y);
  s.lineTo(-EAVE_X - 0.1, 0);
  if (openDoor) {
    const h = new THREE.Path();
    h.moveTo(-2.8, 0);
    h.lineTo(2.8, 0);
    h.lineTo(2.8, 5.1);
    h.lineTo(-2.8, 5.1);
    h.lineTo(-2.8, 0);
    s.holes.push(h);
  }
  if (upperGlassHole) {
    const g = new THREE.Path();
    g.moveTo(-6.6, 5.75);
    g.lineTo(6.6, 5.75);
    g.lineTo(0.5, 11.65);
    g.lineTo(-0.5, 11.65);
    g.lineTo(-6.6, 5.75);
    s.holes.push(g);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: false });
}

/** Slipway floor: flat inside hall, sloping gently into the fjord beyond z = 20. */
function slipwayGeometry() {
  const g = new THREE.PlaneGeometry(16.6, 55.0, 2, 48);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, 5.3); // runs z = -22.2 to z = +32.8
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    if (z > 20.5) {
      const drop = (z - 20.5) * 0.072;
      pos.setY(i, -drop);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/** Nordic slatted oak chair. */
function chairGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(box(0.44, 0.045, 0.43, 0, 0.45, 0));
  parts.push(box(0.42, 0.08, 0.04, 0, 0.84, -0.19));
  parts.push(box(0.42, 0.06, 0.035, 0, 0.68, -0.19));
  for (const sx of [-0.19, 0.19]) {
    parts.push(box(0.04, 0.86, 0.04, sx, 0.43, -0.19));
    parts.push(box(0.04, 0.45, 0.04, sx, 0.225, 0.19));
  }
  parts.push(box(0.38, 0.035, 0.035, 0, 0.2, 0.18));
  return merge(parts);
}

/** Sculpted Norwegian double-ended wooden Faering rowboat! */
function faeringBoatGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const N = 12;
  const len = 5.4;
  // Loft curved hull strakes along double-ended profile
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N;
    const z0 = (t0 - 0.5) * len, z1 = (t1 - 0.5) * len;
    const zMid = (z0 + z1) * 0.5;
    const segLen = Math.abs(z1 - z0) + 0.04;
    const u = Math.sin(((t0 + t1) * 0.5) * Math.PI); // 0 at bow/stern, 1 midships
    const halfW = 0.12 + 0.78 * Math.pow(u, 0.72);
    const sheer = 0.22 * Math.pow(1 - u, 2.0); // classic curved Viking/Hardanger sheerline!
    // Hull sides (port & starboard)
    for (const s of [1, -1]) {
      parts.push(box(0.08, 0.48 + sheer * 0.4, segLen, s * halfW, 0.24 + sheer * 0.6, zMid, 0, 0, -s * 0.36));
    }
    // Bottom planking
    parts.push(box(halfW * 1.55, 0.07, segLen, 0, 0.04 + sheer * 0.35, zMid));
  }
  // Keel + high curved stem/stern posts
  parts.push(box(0.09, 0.12, len * 0.92, 0, 0.0, 0));
  for (const s of [1, -1]) {
    parts.push(box(0.09, 0.85, 0.16, 0, 0.48, s * (len * 0.5 - 0.04), s * 0.28, 0, 0));
  }
  // 3 Wooden thwarts (seats) + resting oars
  for (const tz of [-1.2, 0, 1.2]) parts.push(box(1.48 - Math.abs(tz) * 0.22, 0.05, 0.28, 0, 0.36, tz));
  parts.push(cyl(0.025, 0.025, 3.0, 6, 0.28, 0.43, 0.1, Math.PI * 0.5, 0.08, 0));
  parts.push(cyl(0.025, 0.025, 3.0, 6, -0.26, 0.43, -0.1, Math.PI * 0.5, -0.06, 0));
  return merge(parts);
}

/** Organic multi-tiered Nordic Spruce tree geometry (trunk extends -2.8m underground so it never floats on slopes). */
function spruceGeometries() {
  const trunk = cyl(0.08, 0.26, 8.2, 6, 0, 1.3, 0);
  const boughs: THREE.BufferGeometry[] = [];
  const tiers = [
    { y: 1.8, r: 2.25, h: 2.0 },
    { y: 2.9, r: 1.95, h: 1.9 },
    { y: 4.0, r: 1.62, h: 1.8 },
    { y: 5.0, r: 1.28, h: 1.65 },
    { y: 5.95, r: 0.94, h: 1.5 },
    { y: 6.8, r: 0.56, h: 1.35 },
  ];
  tiers.forEach((tier, idx) => {
    const c = new THREE.ConeGeometry(tier.r, tier.h, 9, 2);
    const pos = c.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const lobe = 0.78 + 0.34 * Math.sin(ang * 4 + idx * 1.7) + 0.16 * Math.cos(ang * 7 - idx);
      const droop = vy < 0 ? -0.26 : 0;
      pos.setXYZ(i, vx * lobe, vy + droop, vz * lobe);
    }
    c.rotateY(idx * 0.65);
    c.translate(0, tier.y, 0);
    c.computeVertexNormals();
    boughs.push(c);
  });
  return { trunk, foliage: merge(boughs) };
}

/** Real 3D sculpted Hardangerfjord headland & cove terrain (drops smoothly under water!). */
function buildFjordTerrain(highQuality: boolean): { mesh: THREE.Mesh; heightAt: (x: number, z: number) => number } {
  const seg = highQuality ? 110 : 72;
  const g = new THREE.PlaneGeometry(460, 420, seg, seg);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -55); // spans x: -230..230, z: -265..155

  const heightAt = (x: number, z: number): number => {
    // Keep the immediate architectural hall & granite quay footprint flat
    const inHallZone = Math.abs(x) < 16 && z > -30 && z < 26;
    if (inHallZone) return -1.8;

    // Cove shoreline curve: fjord water fills z > ~16 in the center and wraps east (x > 16)
    // Land peninsula rises on the North (z < -26) and West headland (x < -19)
    const shoreZ = 18 - (x + 12) * 0.42 + Math.sin(x * 0.045) * 14 + Math.cos(x * 0.018) * 18;
    const distInland = shoreZ - z;

    // Opposite fjord headland curving in the far distance across the water (z > 105 or x > 105)
    const farEastPeak = Math.max(0, (x - 95) * 0.55) * (0.6 + 0.7 * fbm2(x * 0.015 + 4, z * 0.015, 4));
    const farWestRidge = Math.max(0, (-x - 85) * 0.45) * (0.5 + 0.8 * fbm2(x * 0.014, z * 0.014 + 2, 4));

    // Carve clear fjord channel south-east of the hall so water & view stay unobstructed
    const channelClear = Math.exp(-Math.pow((x - 14) / 48, 2)) * (z > 10 ? 1 : 0);

    // Gentle scenic Norwegian headland rising to a 16-28m forested ridge behind NAUST,
    // keeping the entire dramatic fjord sky, sunrise clouds & distant peaks wide open!
    let h = -4.2;
    if (distInland > -8) {
      const t = Math.max(0, (distInland + 8) / 155);
      const ridge = fbm2(x * 0.016 + 7.2, z * 0.016 + 3.1, 5);
      const crag = Math.pow(fbm2(x * 0.042, z * 0.042, 3), 1.5);
      // Keep north-east fjord channel lower so sky & fjord horizon breathe behind the hall!
      const eastOpen = 1 - Math.max(0, Math.min(0.85, (x + 6) / 68));
      const rise = Math.pow(t, 1.25) * (20 + ridge * 32) * (0.28 + 0.72 * eastOpen) + crag * t * 6;
      h = -3.2 + rise * Math.min(1, (distInland + 8) / 26);
    }

    h = Math.max(h, -4.0 + farEastPeak * 0.35 + farWestRidge * 0.38);
    // Keep cove in front of water door & east panorama open water!
    if (z > 18 && x > -14 && x < 72 && z < 115) {
      h = Math.min(h, -3.2);
    }
    // Smoothly depress around hall terrace so shoreline wraps the granite quay naturally
    const dxHall = Math.max(0, Math.abs(x + 2) - 18);
    const dzHall = Math.max(0, Math.max(-32 - z, z - 24));
    const distHall = Math.hypot(dxHall, dzHall);
    if (distHall < 16) {
      const blend = distHall / 16;
      const smooth = blend * blend * (3 - 2 * blend);
      const terraceTarget = z > 18 ? -2.2 : -0.35;
      h = terraceTarget + (h - terraceTarget) * smooth;
    }

    h -= channelClear * 14;
    return h;
  };

  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = heightAt(x, z);
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();

  // Natural Nordic biome vertex coloring by altitude + slope normal
  const nrm = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ny = nrm.getY(i);
    const n = fbm2(x * 0.07, z * 0.07, 3);

    if (y < 1.0) {
      // Dark wet shoreline basalt & granite rock
      col.setRGB(0.14 + n * 0.06, 0.16 + n * 0.06, 0.17 + n * 0.06);
    } else if (ny < 0.78) {
      // Steep exposed Hardanger grey-charcoal granite cliff face
      col.setRGB(0.22 + n * 0.09, 0.24 + n * 0.09, 0.26 + n * 0.09);
    } else if (y > 42 + n * 14) {
      // High snow-dusted alpine fjord peaks
      const snow = Math.min(1, (y - (42 + n * 14)) / 20);
      col.setRGB(0.26 + snow * 0.44, 0.28 + snow * 0.44, 0.31 + snow * 0.46);
    } else {
      // Deep moody Norwegian pine-floor moss, heather & dark peat
      col.setRGB(0.14 + n * 0.08, 0.20 + n * 0.08, 0.13 + n * 0.05);
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const tMaps = terrainMaps(22, 22);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: tMaps.map,
    bumpMap: tMaps.bumpMap,
    bumpScale: 0.42,
    roughness: 0.94,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  return { mesh, heightAt };
}

const LANTERN_VERT = /* glsl */ `
attribute vec3 aOffset; attribute float aSeed;
uniform float uTime; uniform float uLantern;
varying float vI; varying float vSeed;
void main(){
  float flick = 0.86 + 0.14 * sin(uTime * 2.6 + aSeed * 25.0);
  vI = uLantern * flick;
  vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(aOffset, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = 115.0 * (0.65 + 0.35 * fract(aSeed * 5.1)) * uLantern / max(-mv.z, 1.0);
}
`;
const LANTERN_FRAG = /* glsl */ `
precision highp float;
varying float vI; varying float vSeed;
void main(){
  float d = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
  vec3 c = mix(vec3(1.0, 0.70, 0.32), vec3(1.0, 0.94, 0.82), pow(d, 1.6));
  gl_FragColor = vec4(c * vI * pow(d, 2.2) * 1.5, pow(d, 2.4) * vI);
}
`;

export interface Hall {
  group: THREE.Group;
  beam: THREE.Group;
  floorMat: THREE.ShaderMaterial;
  waterMat: THREE.ShaderMaterial;
  dust: THREE.Points;
  dustMat: THREE.ShaderMaterial;
  chairs: THREE.Mesh;
  chairMat: THREE.ShaderMaterial;
  tables: THREE.Mesh[];
  tableRunners: THREE.Mesh[];
  lanterns: THREE.Points;
  lanternMat: THREE.ShaderMaterial;
  pendantMat: THREE.MeshStandardMaterial;
  fixtureMat: THREE.MeshStandardMaterial;
  barGlowMat: THREE.MeshStandardMaterial;
  crowd: THREE.Mesh[];
  crowdMats: THREE.ShaderMaterial[];
  archMats: THREE.ShaderMaterial[];
  boat: THREE.Mesh;
  sun: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  lanternLights: THREE.PointLight[];
  sconceLights: THREE.PointLight[];
  stageSpot: THREE.SpotLight;
  nightBeams: THREE.Mesh[];
}

export function buildHall(shared: Shared, quality: "high" | "medium" | "low"): Hall {
  const group = new THREE.Group();
  const archMats: THREE.ShaderMaterial[] = [];

  /* ================= 1. SKY + SLIPWAY FLOOR + FJORD WATER ================= */
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: {
      uTop: { value: new THREE.Color(0.11, 0.21, 0.34) },
      uHorizon: { value: new THREE.Color(0.62, 0.56, 0.50) },
      uSun: { value: new THREE.Color(1.0, 0.82, 0.6) },
      uSunDir: shared.uSunSky,
      uTime: shared.uTime,
      uNight: { value: 0 },
      uSunI: { value: 1 },
    },
    side: THREE.BackSide,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 44, 26), skyMat);
  sky.frustumCulled = false;
  group.add(sky);

  const floorMat = new THREE.ShaderMaterial({
    vertexShader: FLOOR_VERT,
    fragmentShader: FLOOR_FRAG,
    uniforms: {
      uTime: shared.uTime,
      uSlot: shared.uSlot,
      uSlotCol: shared.uSlotCol,
      uSlotDir: shared.uSunSky,
      uRigCol: shared.uRigCol,
      uRig: shared.uRig,
      uKey: shared.uKey,
      uFogCol: shared.uFogCol,
      uFogD: shared.uFogD,
      uCam: shared.uCam,
      uBase: { value: new THREE.Color(0.50, 0.48, 0.44) },
      uSkyTop: { value: new THREE.Color(0.11, 0.21, 0.34) },
      uSkyHor: { value: new THREE.Color(0.62, 0.56, 0.50) },
      uWet: { value: 0.45 },
      uCeremony: { value: 0 },
      uLantern: shared.uLantern,
      uPulse: shared.uPulse,
    },
  });
  const floor = new THREE.Mesh(slipwayGeometry(), floorMat);
  floor.frustumCulled = false;
  group.add(floor);

  const waterMat = new THREE.ShaderMaterial({
    vertexShader: FLOOR_VERT,
    fragmentShader: WATER_FRAG,
    uniforms: {
      uTime: shared.uTime,
      uSkyTop: { value: new THREE.Color(0.11, 0.21, 0.34) },
      uSkyHor: { value: new THREE.Color(0.62, 0.56, 0.50) },
      uSun: shared.uSlotCol,
      uSunDir: shared.uSunSky,
      uFogCol: shared.uFogCol,
      uFogD: shared.uFogD,
      uCam: shared.uCam,
      uAmp: { value: 1 },
      uHallGlow: { value: 0.5 },
      uPulse: shared.uPulse,
    },
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100, 1, 1).rotateX(-Math.PI / 2), waterMat);
  water.position.y = -0.58;
  water.frustumCulled = false;
  group.add(water);

  /* ================= 2. PBR ARCHITECTURAL MATERIALS ================= */
  const gMaps = glulamMaps(1, 2);
  const sMaps = acousticSlatMaps(5, 11);
  const cMaps = claddingMaps(6, 1.4);
  const rMaps = roofMaps(10, 4);
  const coMaps = concreteMaps(3, 3);
  const dMaps = deckMaps(2, 5);
  const grMaps = graniteMaps(4, 2);
  const stMaps = steelMaps();

  const glulam = new THREE.MeshStandardMaterial({
    map: gMaps.map,
    bumpMap: gMaps.bumpMap,
    bumpScale: 0.04,
    roughness: 0.62,
    metalness: 0.02,
  });
  // The frame can carry a pulse of light along the roof (acoustic section).
  // Distance along the hall (z) drives a travelling band of emission.
  const structureU = shared.uStructure;
  glulam.onBeforeCompile = (shader) => {
    shader.uniforms.uStructure = structureU;
    // The frames are an InstancedMesh: world position needs the instance matrix.
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vNaustZ;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         #ifdef USE_INSTANCING
           vNaustZ = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).z;
         #else
           vNaustZ = (modelMatrix * vec4(transformed, 1.0)).z;
         #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vNaustZ;\nuniform float uStructure;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         {
           // a narrow head travelling stage (z=-22) -> water door (z=+22)
           float head = mix(-22.0, 22.0, uStructure);
           float d = abs(vNaustZ - head);
           float on = step(0.0005, uStructure) * (1.0 - step(0.9995, uStructure));
           float wake = smoothstep(9.0, 0.0, d) * on;   // the tail behind the head
           float core = smoothstep(1.6, 0.0, d) * on;   // the head itself
           vec3 pulse = vec3(1.0, 0.70, 0.38) * wake * 0.07 + vec3(1.0, 0.88, 0.66) * core * 0.42;
           totalEmissiveRadiance += pulse;
         }`,
      );
  };
  const acousticSlat = new THREE.MeshStandardMaterial({
    map: sMaps.map,
    bumpMap: sMaps.bumpMap,
    bumpScale: 0.06,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const clad = new THREE.MeshStandardMaterial({
    map: cMaps.map,
    bumpMap: cMaps.bumpMap,
    bumpScale: 0.08,
    roughness: 0.82,
    metalness: 0.03,
  });
  const roof = new THREE.MeshStandardMaterial({
    map: rMaps.map,
    bumpMap: rMaps.bumpMap,
    bumpScale: 0.08,
    roughnessMap: rMaps.roughnessMap,
    roughness: 0.58,
    metalness: 0.42,
  });
  const concrete = new THREE.MeshStandardMaterial({
    map: coMaps.map,
    bumpMap: coMaps.bumpMap,
    bumpScale: 0.05,
    roughness: 0.88,
    metalness: 0.02,
  });
  const deck = new THREE.MeshStandardMaterial({
    map: dMaps.map,
    bumpMap: dMaps.bumpMap,
    bumpScale: 0.05,
    roughness: 0.76,
    metalness: 0.02,
  });
  const granite = new THREE.MeshStandardMaterial({
    map: grMaps.map,
    bumpMap: grMaps.bumpMap,
    bumpScale: 0.09,
    roughness: 0.86,
    metalness: 0.04,
  });
  const steel = new THREE.MeshStandardMaterial({
    map: stMaps.map,
    bumpMap: stMaps.bumpMap,
    bumpScale: 0.03,
    roughness: 0.36,
    metalness: 0.82,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xaec8d4,
    roughness: 0.06,
    metalness: 0.08,
    transmission: 0.0,
    transparent: true,
    opacity: 0.24,
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const darkTimber = new THREE.MeshStandardMaterial({ color: 0x5c4732, roughness: 0.78 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.92, metalness: 0.0 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.55, metalness: 0.3 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc99c58, roughness: 0.32, metalness: 0.85 });
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false });

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    cast = false,
    receive = true,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    group.add(m);
    return m;
  };
  const blob = (w: number, d: number, x: number, z: number, op = 0.7) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), shadowMat.clone());
    (m.material as THREE.MeshBasicMaterial).opacity = op;
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.018, z);
    group.add(m);
  };

  /* ================= 3. NAUST ARCHITECTURE ================= */
  // 9 Tapered Glulam Portal Frames (strictly inside roof plane!)
  const archGeo = portalFrameGeometry();
  const bays = 9;
  const arches = new THREE.InstancedMesh(archGeo, glulam, bays);
  arches.castShadow = true;
  arches.receiveShadow = true;
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < bays; i++) {
    arches.setMatrixAt(i, m4.makeTranslation(0, 0, -22 + (44 / (bays - 1)) * i));
  }
  arches.instanceMatrix.needsUpdate = true;
  group.add(arches);

  // Structural steel base shoes & slender tension tie-rods at each portal frame
  const rodGeo = new THREE.CylinderGeometry(0.025, 0.025, 15.2, 6);
  rodGeo.rotateZ(Math.PI / 2);
  const rods = new THREE.InstancedMesh(rodGeo, steel, bays - 2);
  for (let i = 1; i < bays - 1; i++) {
    rods.setMatrixAt(i - 1, m4.makeTranslation(0, EAVE_Y + 0.12, -22 + (44 / (bays - 1)) * i));
  }
  rods.instanceMatrix.needsUpdate = true;
  group.add(rods);

  // Longitudinal glulam purlins tucked neatly under the acoustic ceiling
  const purlinGeo = new THREE.BoxGeometry(0.18, 0.22, 44.2);
  const purlins = new THREE.InstancedMesh(purlinGeo, glulam, 10);
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const t = 0.16 + Math.floor(i / 2) * 0.18;
    const x = side * (SLIT_HALF + t * PITCH_RUN);
    const y = APEX_Y - t * PITCH_RISE - 0.18;
    purlins.setMatrixAt(i, m4.makeTranslation(x, y, 0));
  }
  purlins.instanceMatrix.needsUpdate = true;
  group.add(purlins);

  // Roof Slabs: Exterior Standing-Seam Zinc + Interior Acoustic Birch Ceiling Lining
  const eaveOver = 0.85;
  const extRun = PITCH_RUN + eaveOver;
  const extRise = extRun * Math.tan(PITCH_ANG);
  const extLen = Math.hypot(extRun, extRise);
  const intLen = Math.hypot(PITCH_RUN, PITCH_RISE);

  for (const s of [1, -1]) {
    // Exterior standing-seam zinc roof deck
    const rx = s * (SLIT_HALF + extRun * 0.5);
    const ry = APEX_Y - extRise * 0.5 + 0.08;
    const slab = add(new THREE.BoxGeometry(extLen, 0.18, 45.6), roof, rx, ry, 0, true, true);
    slab.rotation.z = -s * PITCH_ANG;

    // Warm acoustic birch-slat inner ceiling soffit — exact parallel match tucked cleanly inside the zinc roof!
    const ix = s * (SLIT_HALF + PITCH_RUN * 0.5);
    const iy = APEX_Y - PITCH_RISE * 0.5 - 0.08;
    const ceiling = add(new THREE.BoxGeometry(intLen - 0.14, 0.07, 44.0), acousticSlat, ix, iy, 0, false, true);
    ceiling.rotation.z = -s * PITCH_ANG;

    // Zinc eave fascia, rainwater gutter & corner downspouts
    const eaveOuterX = s * (EAVE_X + eaveOver);
    const eaveOuterY = APEX_Y - extRise + 0.04;
    add(new THREE.BoxGeometry(0.16, 0.34, 45.6), steel, eaveOuterX, eaveOuterY, 0, true, true);
    const gut = add(new THREE.CylinderGeometry(0.1, 0.1, 45.6, 8), steel, eaveOuterX + s * 0.14, eaveOuterY - 0.12, 0);
    gut.rotation.x = Math.PI / 2;
    for (const dz of [-21.6, 21.6]) {
      add(new THREE.CylinderGeometry(0.055, 0.055, EAVE_Y - 0.4, 8), steel, s * (EAVE_X + 0.18), (EAVE_Y - 0.4) * 0.5, dz);
    }
  }

  // Open 40m Skylight Ridge Curb & Structural Mullions
  for (const s of [1, -1]) {
    add(new THREE.BoxGeometry(0.18, 0.34, 45.4), steel, s * (SLIT_HALF + 0.05), APEX_Y + 0.14, 0, true, true);
  }
  const skMulGeo = new THREE.BoxGeometry(SLIT_HALF * 2 + 0.1, 0.1, 0.08);
  const skMuls = new THREE.InstancedMesh(skMulGeo, steel, 17);
  for (let i = 0; i < 17; i++) {
    skMuls.setMatrixAt(i, m4.makeTranslation(0, APEX_Y + 0.24, -22 + i * 2.75));
  }
  skMuls.instanceMatrix.needsUpdate = true;
  group.add(skMuls);

  // ---- WALLS: Panoramic Fjord Glass on East, Tarred Pine + Clerestory on West ----
  // Concrete architectural stem walls / plinths
  add(new THREE.BoxGeometry(0.42, 0.85, 44.4), concrete, EAVE_X + 0.04, 0.425, 0, true, true);
  add(new THREE.BoxGeometry(0.42, 0.85, 44.4), concrete, -(EAVE_X + 0.04), 0.425, 0, true, true);

  // EAST FJORD WALL (x = +8.0): Solid corner piers + 35m floor-to-ceiling PANORAMIC GLASS!
  add(new THREE.BoxGeometry(0.32, EAVE_Y - 0.85, 4.5), clad, EAVE_X + 0.02, 0.85 + (EAVE_Y - 0.85) * 0.5, -19.8, true, true);
  add(new THREE.BoxGeometry(0.32, EAVE_Y - 0.85, 4.5), clad, EAVE_X + 0.02, 0.85 + (EAVE_Y - 0.85) * 0.5, 19.8, true, true);
  add(new THREE.PlaneGeometry(35.2, EAVE_Y - 0.9), glass, EAVE_X + 0.02, 0.85 + (EAVE_Y - 0.9) * 0.5, 0, false, false).rotation.y = Math.PI / 2;
  // Glulam vertical curtain-wall mullions + steel horizontal transom bar
  for (let i = 0; i <= 12; i++) {
    const mz = -17.5 + (35.0 / 12) * i;
    add(new THREE.BoxGeometry(0.18, EAVE_Y - 0.85, 0.14), darkTimber, EAVE_X + 0.02, 0.85 + (EAVE_Y - 0.85) * 0.5, mz, true, true);
  }
  add(new THREE.BoxGeometry(0.16, 0.12, 35.4), steel, EAVE_X + 0.02, 3.65, 0);
  add(new THREE.BoxGeometry(0.24, 0.22, 44.4), darkTimber, EAVE_X + 0.02, EAVE_Y - 0.05, 0);

  // WEST HILLSIDE WALL (x = -8.0): Tarred Nordic board-and-batten + high clerestory ribbon window
  add(new THREE.BoxGeometry(0.32, 3.1, 44.4), clad, -(EAVE_X + 0.02), 0.85 + 1.55, 0, true, true);
  add(new THREE.PlaneGeometry(36.0, 1.35), glass, -(EAVE_X + 0.02), 4.65, 0, false, false).rotation.y = Math.PI / 2;
  add(new THREE.BoxGeometry(0.22, 0.16, 44.4), darkTimber, -(EAVE_X + 0.02), 3.98, 0);
  add(new THREE.BoxGeometry(0.24, 0.22, 44.4), darkTimber, -(EAVE_X + 0.02), EAVE_Y - 0.05, 0);
  for (let i = 0; i <= 12; i++) {
    add(new THREE.BoxGeometry(0.16, 1.4, 0.12), darkTimber, -(EAVE_X + 0.02), 4.65, -18 + i * 3);
  }

  // NORTH STAGE GABLE (solid) & SOUTH FJORD GABLE (open water doors + glazed upper cathedral triangle!)
  add(gableGeometry(false, false), clad, 0, 0, -22.28, true, true);
  add(gableGeometry(true, true), clad, 0, 0, 22.0, true, true);
  // Glazed south gable triangle + architectural steel mullions
  const triShape = new THREE.Shape();
  triShape.moveTo(-6.6, 5.75);
  triShape.lineTo(6.6, 5.75);
  triShape.lineTo(0.5, 11.65);
  triShape.lineTo(-0.5, 11.65);
  triShape.lineTo(-6.6, 5.75);
  add(new THREE.ShapeGeometry(triShape), glass, 0, 0, 22.14, false, false);
  for (const mx of [-4.2, -2.1, 0, 2.1, 4.2]) {
    const hMax = APEX_Y - 0.5 - Math.abs(mx) * Math.tan(PITCH_ANG);
    const len = Math.max(0.4, hMax - 5.7);
    add(new THREE.BoxGeometry(0.1, len, 0.14), steel, mx, 5.75 + len * 0.5, 22.14);
  }
  add(new THREE.BoxGeometry(11.4, 0.12, 0.16), steel, 0, 7.6, 22.14);
  // Structural door header beam
  add(new THREE.BoxGeometry(6.2, 0.32, 0.44), steel, 0, 5.22, 22.14, true, true);

  // Grand 5.6m Open Timber Pivot Water Doors (swung wide OUTWARD onto the slipway)
  for (const s of [1, -1]) {
    const doorGroup = new THREE.Group();
    doorGroup.position.set(s * 2.82, 0, 22.18);
    doorGroup.rotation.y = s * 1.24; // right-hand rule: +s swings BOTH leaves wide outward toward +Z!
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.72, 5.02, 0.16), darkTimber);
    leaf.position.set(-s * 1.36, 2.51, 0);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8), brass);
    handle.position.set(-s * 2.42, 1.35, 0.14);
    doorGroup.add(leaf, handle);
    group.add(doorGroup);
  }

  /* ================= 4. INTERIOR ARCHITECTURE & FURNISHINGS ================= */
  // Raised Larch Performance Stage + Acoustic Diffuser Backdrop Wall
  add(new THREE.BoxGeometry(11.4, 1.05, 6.6), darkTimber, 0, 0.525, -18.4, true, true);
  add(new THREE.BoxGeometry(11.7, 0.1, 6.9), deck, 0, 1.08, -18.4, false, true);
  for (let i = 0; i < 3; i++) {
    add(new THREE.BoxGeometry(3.2, 0.34, 0.45), deck, 0, 0.17 + i * 0.34, -14.75 + (2 - i) * 0.45, false, true);
  }
  // Acoustic birch diffuser slats behind the stage — exact interior pentagon matching the gable!
  const backShape = new THREE.Shape();
  backShape.moveTo(-7.75, 0.05);
  backShape.lineTo(7.75, 0.05);
  backShape.lineTo(7.75, 5.25);
  backShape.lineTo(0.45, 12.1);
  backShape.lineTo(-0.45, 12.1);
  backShape.lineTo(-7.75, 5.25);
  backShape.lineTo(-7.75, 0.05);
  add(new THREE.ShapeGeometry(backShape), acousticSlat, 0, 0, -21.88, false, true);
  blob(12.2, 7.6, 0, -18.4, 0.65);

  // Structural Aluminum Concert Lighting Truss + 8 Theatrical Moving Heads + Line Arrays
  const trussParts: THREE.BufferGeometry[] = [];
  for (const sx of [-4.2, 4.2]) for (const sy of [8.2, 8.7]) trussParts.push(box(0.1, 0.1, 3.2, sx, sy, -17.5));
  for (const sz of [-19.1, -15.9]) for (const sy of [8.2, 8.7]) trussParts.push(box(8.6, 0.1, 0.1, 0, sy, sz));
  for (let i = 0; i < 6; i++) trussParts.push(box(0.07, 0.5, 0.07, -4.2 + i * 1.68, 8.45, -15.9));
  // Suspension chains up to roof rafters
  for (const sx of [-4.0, 4.0]) trussParts.push(cyl(0.02, 0.02, 3.6, 5, sx, 10.2, -17.5));
  add(merge(trussParts), steel);

  const fixtureMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c22,
    roughness: 0.35,
    metalness: 0.7,
    emissive: new THREE.Color(0x9ec0ff),
    emissiveIntensity: 0,
  });
  const nightBeams: THREE.Mesh[] = [];
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0x9ec4ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 6; i++) {
    const fx = -3.75 + i * 1.5;
    const f = add(new THREE.CylinderGeometry(0.15, 0.22, 0.48, 10), fixtureMat, fx, 7.92, -15.9);
    f.rotation.x = 0.42;
    if (i === 1 || i === 3 || i === 4) {
      const coneGeo = new THREE.ConeGeometry(2.5, 14.0, 18, 1, true);
      // Translate geometry so the apex originates cleanly right out of the glowing moving-head fixture lens!
      coneGeo.translate(0, -7.0, 0);
      const cone = new THREE.Mesh(coneGeo, coneMat.clone());
      cone.position.set(fx, 7.82, -15.9);
      cone.rotation.x = 0.56;
      cone.visible = false;
      group.add(cone);
      nightBeams.push(cone);
    }
  }
  // L-Acoustics Hanging Line-Array Speaker Stacks
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      const sp = add(new THREE.BoxGeometry(1.05, 0.42, 0.72), black, s * 6.2, 5.4 - i * 0.46, -15.2);
      sp.rotation.y = s * -0.22;
      sp.rotation.x = 0.08 * i;
    }
    // Floor subwoofers
    add(new THREE.BoxGeometry(1.25, 0.95, 1.05), black, s * 6.2, 0.475, -14.8, true, true);
  }

  // ---- 40m Banquet Tables (Larch Tops + Crisp White Linen Runners) ----
  const tables: THREE.Mesh[] = [];
  const tableRunners: THREE.Mesh[] = [];
  const tableX = [-4.6, 0, 4.6];
  for (const tx of tableX) {
    for (const half of [-1, 1]) {
      const zOff = half * 7.8 + 2.0; // z = -12.8..+16.8 (leaves stage front clear!)
      const top = add(new THREE.BoxGeometry(1.45, 0.075, 14.2), deck, tx, 0.78, zOff, true, true);
      top.scale.x = 0.001;
      tables.push(top);

      const runner = add(new THREE.BoxGeometry(0.54, 0.015, 14.0), linenMat, tx, 0.825, zOff, false, true);
      runner.scale.x = 0.001;
      tableRunners.push(runner);

      const leg = add(new THREE.BoxGeometry(0.88, 0.74, 13.4), darkTimber, tx, 0.37, zOff, false, true);
      leg.scale.x = 0.001;
      tables.push(leg);
    }
  }

  // ---- 264 Slatted Oak Chairs (Instanced Spring Fly-In) ----
  const chairMat = makeLitMaterial(shared, 0x9b7a52, 0x7e603e, true);
  archMats.push(chairMat);
  const baseChair = chairGeometry();
  const chairGeo = new THREE.InstancedBufferGeometry();
  chairGeo.index = baseChair.index;
  chairGeo.setAttribute("position", baseChair.getAttribute("position"));
  chairGeo.setAttribute("normal", baseChair.getAttribute("normal"));
  chairGeo.setAttribute("uv", baseChair.getAttribute("uv"));
  const seats = 44;
  const chairPos: number[] = [];
  for (const tx of tableX) {
    for (let i = 0; i < seats; i++) {
      const z = -12.2 + (28.4 / (seats - 1)) * i;
      chairPos.push(tx - 0.88, 0, z, tx + 0.88, 0, z);
    }
  }
  const nChairs = chairPos.length / 3;
  const cSeed = new Float32Array(nChairs);
  for (let i = 0; i < nChairs; i++) cSeed[i] = Math.random();
  chairGeo.setAttribute("aTarget", new THREE.InstancedBufferAttribute(new Float32Array(chairPos), 3));
  chairGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(cSeed, 1));
  chairGeo.instanceCount = nChairs;
  const chairsMesh = new THREE.Mesh(chairGeo, chairMat);
  chairsMesh.frustumCulled = false;
  group.add(chairsMesh);

  // ---- 24 Sculptural Spun-Brass Architectural Pendant Lamps ----
  const pendParts: THREE.BufferGeometry[] = [];
  pendParts.push(cyl(0.015, 0.015, 4.4, 5, 0, 2.2, 0));
  pendParts.push(cyl(0.14, 0.28, 0.26, 12, 0, 0, 0));
  const pendGeo = merge(pendParts);
  const pendantMat = new THREE.MeshStandardMaterial({
    color: 0x3b3124,
    roughness: 0.38,
    metalness: 0.75,
    emissive: new THREE.Color(0xffc77a),
    emissiveIntensity: 0.35,
  });
  const pendants = new THREE.InstancedMesh(pendGeo, pendantMat, 24);
  let pi = 0;
  for (const tx of tableX) {
    for (let i = 0; i < 8; i++) {
      const z = -11.5 + i * 3.8;
      m4.makeTranslation(tx, 3.85, z);
      pendants.setMatrixAt(pi++, m4);
    }
  }
  pendants.instanceMatrix.needsUpdate = true;
  group.add(pendants);

  // ---- West Wall Craft Bar + Subtle Architectural Backlit Shelving + North Chef's Pass ----
  add(new THREE.BoxGeometry(1.1, 1.08, 9.6), darkTimber, -6.7, 0.54, 4.5, true, true);
  add(new THREE.BoxGeometry(1.34, 0.08, 9.8), granite, -6.7, 1.12, 4.5, false, true);
  add(new THREE.BoxGeometry(0.26, 2.5, 8.2), black, -7.76, 1.95, 4.5);
  const barGlowMat = new THREE.MeshStandardMaterial({
    color: 0x3b2d1d,
    emissive: new THREE.Color(0xffb057),
    emissiveIntensity: 0.35,
    roughness: 0.5,
  });
  for (const sy of [1.65, 2.25, 2.85]) {
    add(new THREE.BoxGeometry(0.32, 0.045, 7.8), darkTimber, -7.66, sy, 4.5);
    add(new THREE.BoxGeometry(0.05, 0.035, 7.6), barGlowMat, -7.62, sy - 0.04, 4.5);
  }
  add(new THREE.BoxGeometry(6.8, 1.0, 1.05), steel, -3.4, 0.5, -21.25);

  // Architectural Wall Sconces grazing the West Glulam Columns
  for (let i = 1; i < bays - 1; i++) {
    const sz = -22 + (44 / (bays - 1)) * i;
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 8), brass, -7.62, 2.6, sz);
  }

  /* ================= 5. GRANITE QUAY, PIER, FAERING BOAT, TERRAIN & PINES ================= */
  // Cut-granite seawall quay cleanly FLANKING the hall (zero overlap with concrete slipway!)
  // West arrival quay terrace (x: -21..-8.3, z: -26..+24)
  add(new THREE.BoxGeometry(12.8, 2.2, 50.0), granite, -14.7, -1.12, -1.0, false, true);
  // Narrow East waterside boardwalk promenade (x: +8.3..+12.4, z: -24..+24)
  add(new THREE.BoxGeometry(4.2, 2.2, 48.0), granite, 10.4, -1.12, 0.0, false, true);
  add(new THREE.BoxGeometry(3.8, 0.14, 46.5), deck, 10.3, 0.04, 0.0, false, true);
  // North arrival gravel court behind the hall
  add(new THREE.BoxGeometry(34.0, 2.2, 10.0), granite, -2.0, -1.12, -27.2, false, true);

  // Low warm architectural pathway bollard lights along the quay & east promenade
  const bollardGlow = new THREE.MeshBasicMaterial({ color: 0xffd596 });
  for (const [bx, bz] of [
    [-9.5, 22.8], [-12.5, 22.8], [-15.5, 22.8],
    [9.4, 22.5], [11.6, 14.0], [11.6, 4.0], [11.6, -6.0], [11.6, -16.0],
  ]) {
    add(new THREE.CylinderGeometry(0.08, 0.09, 0.82, 8), steel, bx, 0.41, bz);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 8), bollardGlow, bx, 0.72, bz);
  }

  // Timber Pier on pilings + Mooring Bollards + Warm Pier Lanterns
  const pierGroup = new THREE.Group();
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 16.0), deck);
  pierDeck.position.set(-14.2, 0.02, 31.2);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  pierGroup.add(pierDeck);
  for (let i = 0; i < 6; i++) {
    for (const px of [-15.2, -13.2]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.2, 8), darkTimber);
      pile.position.set(px, -1.75, 24.4 + i * 2.8);
      pierGroup.add(pile);
    }
  }
  // Pier mooring bollards + warm brass lantern posts
  for (const lz of [25.5, 32.0, 38.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 8), darkTimber);
    post.position.set(-13.05, 0.68, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), bollardGlow);
    bulb.position.set(-13.05, 1.42, lz);
    pierGroup.add(post, bulb);
  }
  group.add(pierGroup);

  // Sculpted Curved-Hull Wooden Faering Rowboat bobbing alongside the pier!
  const boat = new THREE.Mesh(faeringBoatGeometry(), glulam);
  boat.position.set(-16.9, -0.52, 33.8);
  boat.rotation.y = 0.24;
  boat.castShadow = true;
  boat.receiveShadow = true;
  group.add(boat);

  // Sculpted 3D Hardangerfjord Landscape (headland, granite cliffs, distant mountains)
  const terrain = buildFjordTerrain(quality !== "low");
  group.add(terrain.mesh);

  // Shoreline Granite Boulders firmly embedded along the cove's rocky tide line
  const R = mkRng(2026);
  const boulderGeos: THREE.BufferGeometry[] = [];
  for (let tries = 0; tries < 240 && boulderGeos.length < 34; tries++) {
    const bx = -58 + R() * 105;
    const bz = -36 + R() * 72;
    if (Math.abs(bx + 2) < 22 && bz > -30 && bz < 30) continue;
    const th = terrain.heightAt(bx, bz);
    if (th < -0.5 || th > 2.8) continue; // ONLY sit firmly at the shoreline edge!
    const g = new THREE.DodecahedronGeometry(0.75 + R() * 1.4, 1);
    const posAttr = g.getAttribute("position") as THREE.BufferAttribute;
    for (let k = 0; k < posAttr.count; k++) {
      posAttr.setXYZ(
        k,
        posAttr.getX(k) * (0.9 + R() * 0.3),
        posAttr.getY(k) * (0.52 + R() * 0.28),
        posAttr.getZ(k) * (0.9 + R() * 0.3),
      );
    }
    g.computeVertexNormals();
    const mat4 = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(R() * 1.2, R() * 6, R() * 1.2));
    mat4.setPosition(bx, th - 0.35, bz);
    g.applyMatrix4(mat4);
    boulderGeos.push(g);
  }
  if (boulderGeos.length > 0) add(merge(boulderGeos), granite, 0, 0, 0, true, true);

  // Realistic Boreal Spruce Forest deeply rooted into the headland slopes behind NAUST
  const spruce = spruceGeometries();
  const treeCount = quality === "high" ? 210 : quality === "medium" ? 145 : 95;
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x35281e, roughness: 0.96 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.0 });
  const trunks = new THREE.InstancedMesh(spruce.trunk, trunkMat, treeCount);
  const foliages = new THREE.InstancedMesh(spruce.foliage, foliageMat, treeCount);
  foliages.castShadow = false;
  foliages.receiveShadow = true;

  let ti = 0;
  const dummy = new THREE.Object3D();
  const treeCol = new THREE.Color();
  for (let tries = 0; tries < treeCount * 16 && ti < treeCount; tries++) {
    const tx = -120 + R() * 210;
    const tz = -145 + R() * 160;
    // Keep building footprint, quay, pier & open east fjord clear
    if (Math.abs(tx + 2) < 25 && tz > -36 && tz < 38) continue;
    if (tx > 14 && tz > -16) continue;
    const ty = terrain.heightAt(tx, tz);
    if (ty < 1.8 || ty > 28) continue;
    // Check slope steepness so trees never perch on sheer cliff faces
    const slope = Math.hypot(terrain.heightAt(tx + 2, tz) - ty, terrain.heightAt(tx, tz + 2) - ty);
    if (slope > 1.7) continue;
    const sc = 0.78 + R() * 0.92;
    dummy.position.set(tx, ty - 0.5, tz);
    dummy.rotation.set((R() - 0.5) * 0.04, R() * Math.PI * 2, (R() - 0.5) * 0.04);
    dummy.scale.set(sc * (0.9 + R() * 0.22), sc * (0.92 + R() * 0.34), sc * (0.9 + R() * 0.22));
    dummy.updateMatrix();
    trunks.setMatrixAt(ti, dummy.matrix);
    foliages.setMatrixAt(ti, dummy.matrix);
    // Deep, moody Nordic spruce/pine greens (no pastel cartoon cones!)
    treeCol.setRGB(0.065 + R() * 0.045, 0.135 + R() * 0.06, 0.085 + R() * 0.04);
    foliages.setColorAt(ti, treeCol);
    ti++;
  }
  trunks.count = ti;
  foliages.count = ti;
  trunks.instanceMatrix.needsUpdate = true;
  foliages.instanceMatrix.needsUpdate = true;
  if (foliages.instanceColor) foliages.instanceColor.needsUpdate = true;
  group.add(trunks, foliages);

  /* ================= 6. VOLUMETRIC DAYLIGHT BEAM & DUST MOTES ================= */
  const beam = new THREE.Group();
  const beamMat = (i: number) =>
    new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      uniforms: {
        uTime: shared.uTime,
        uCam: shared.uCam,
        uCol: { value: new THREE.Color(1, 0.88, 0.7) },
        uI: { value: i },
        uMotes: shared.uMotes,
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  // Pivot from the open ridge skylight (y = 12.6) downward so it tilts accurately with the sun!
  beam.position.set(0, APEX_Y, 0);
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.86, 15.2, 42.6), beamMat(0.95));
  const halo = new THREE.Mesh(new THREE.BoxGeometry(2.5, 15.2, 42.6), beamMat(0.24));
  core.position.y = -7.6;
  halo.position.y = -7.6;
  beam.add(core, halo);
  group.add(beam);

  const moteCount = quality === "high" ? 2400 : quality === "medium" ? 1300 : 550;
  const dustGeo = new THREE.BufferGeometry();
  const dpos = new Float32Array(moteCount * 3);
  const dseed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    dpos[i * 3] = (Math.random() - 0.5) * 14.5;
    dpos[i * 3 + 1] = Math.random() * 11.4 + 0.3;
    dpos[i * 3 + 2] = (Math.random() - 0.5) * 40;
    dseed[i] = Math.random();
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dseed, 1));
  const dustMat = new THREE.ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    uniforms: {
      uTime: shared.uTime,
      uSlot: shared.uSlot,
      uMotes: shared.uMotes,
      uPx: { value: 1 },
      uCol: { value: new THREE.Color(1, 0.94, 0.82) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  group.add(dust);

  /* ================= 7. TABLE CANDLES / LANTERNS + NIGHT CROWD ================= */
  // Table candle glow points + pendant bulb blooms
  const lanPts: number[] = [];
  const lanSeeds: number[] = [];
  for (const tx of tableX) {
    for (let i = 0; i < 10; i++) {
      const z = -11.5 + i * 2.95;
      lanPts.push(tx + (Math.random() - 0.5) * 0.14, 0.96, z);
      lanSeeds.push(Math.random());
    }
    for (let i = 0; i < 8; i++) {
      const z = -11.5 + i * 3.8;
      lanPts.push(tx, 3.68, z);
      lanSeeds.push(Math.random());
    }
  }
  const lanCount = lanSeeds.length;
  const lanGeo = new THREE.BufferGeometry();
  lanGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(lanCount * 3), 3));
  lanGeo.setAttribute("aOffset", new THREE.BufferAttribute(new Float32Array(lanPts), 3));
  lanGeo.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(lanSeeds), 1));
  const lanternMat = new THREE.ShaderMaterial({
    vertexShader: LANTERN_VERT,
    fragmentShader: LANTERN_FRAG,
    uniforms: { uTime: shared.uTime, uLantern: shared.uLantern },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lanterns = new THREE.Points(lanGeo, lanternMat);
  lanterns.frustumCulled = false;
  group.add(lanterns);

  // Night Concert Crowd (560 silhouetted guests swaying in front of stage)
  const crowdMats: THREE.ShaderMaterial[] = [];
  const crowd: THREE.Mesh[] = [];
  const crowdCount = quality === "low" ? 280 : 560;
  const bodyGeo = new THREE.CylinderGeometry(0.14, 0.21, 1.32, 6, 1);
  bodyGeo.translate(0, 0.66, 0);
  const headGeo = new THREE.IcosahedronGeometry(0.13, 0);
  headGeo.translate(0, 1.46, 0);
  const personGeo = merge([bodyGeo, headGeo]);
  const offsets: number[] = [];
  for (let i = 0; i < crowdCount; i++) {
    const zz = -13.5 + Math.pow(Math.random(), 0.78) * 31.0;
    const spread = 6.2 * Math.sqrt(Math.max(0.18, (zz + 14) / 34));
    offsets.push((Math.random() - 0.5) * 2 * spread, 0, zz);
  }
  const cg = new THREE.InstancedBufferGeometry();
  cg.index = personGeo.index;
  cg.setAttribute("position", personGeo.getAttribute("position"));
  cg.setAttribute("normal", personGeo.getAttribute("normal"));
  const n = offsets.length / 3;
  const sd = new Float32Array(n);
  for (let i = 0; i < n; i++) sd[i] = Math.random();
  cg.setAttribute("aOffset", new THREE.InstancedBufferAttribute(new Float32Array(offsets), 3));
  cg.setAttribute("aSeed", new THREE.InstancedBufferAttribute(sd, 1));
  cg.instanceCount = n;
  const cm = new THREE.ShaderMaterial({
    vertexShader: CROWD_VERT,
    fragmentShader: CROWD_FRAG,
    uniforms: {
      uTime: shared.uTime,
      uOn: { value: 0 },
      uBeat: { value: 0 },
      uCol: { value: new THREE.Color(0.055, 0.062, 0.075) },
      uSlot: shared.uSlot,
      uSlotCol: shared.uSlotCol,
      uRigCol: shared.uRigCol,
      uRig: shared.uRig,
    },
  });
  const crowdMesh = new THREE.Mesh(cg, cm);
  crowdMesh.frustumCulled = false;
  crowdMesh.visible = false;
  group.add(crowdMesh);
  crowd.push(crowdMesh);
  crowdMats.push(cm);

  /* ================= 8. ARCHITECTURAL LIGHTING RIG WITH REAL SHADOWS ================= */
  const sun = new THREE.DirectionalLight(0xffe0b2, 2.8);
  sun.position.set(28, 34, 24);
  sun.castShadow = true;
  const mapSz = quality === "low" ? 1024 : 2048;
  sun.shadow.mapSize.set(mapSz, mapSz);
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 160;
  sun.shadow.camera.left = -42;
  sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 42;
  sun.shadow.camera.bottom = -42;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  group.add(sun);
  group.add(sun.target);
  sun.target.position.set(0, 0, 0);

  // Soft cool fjord bounce fill from the water side so exterior cladding & zinc roof ALWAYS read crisply!
  const fillLight = new THREE.DirectionalLight(0x9bb8cc, 1.05);
  fillLight.position.set(-34, 18, 42);
  group.add(fillLight);

  const hemi = new THREE.HemisphereLight(0xc2d5e3, 0x454038, 1.0);
  group.add(hemi);

  // Warm interior architectural lighting (pendants + glulam uplights)
  const lanternLights: THREE.PointLight[] = [];
  for (const lz of [-10, 2, 14]) {
    const pl = new THREE.PointLight(0xffbe74, 0, 28, 1.6);
    pl.position.set(0, 3.6, lz);
    group.add(pl);
    lanternLights.push(pl);
  }

  // Subtle warm interior architectural glow visible through the panoramic fjord glass even at dawn/night!
  const sconceLights: THREE.PointLight[] = [];
  for (const sz of [-12, 0, 12]) {
    const sl = new THREE.PointLight(0xffc988, 6.5, 22, 1.7);
    sl.position.set(-4.5, 3.4, sz);
    group.add(sl);
    sconceLights.push(sl);
  }

  const stageSpot = new THREE.SpotLight(0x8cb8ff, 0, 62, 0.72, 0.55, 1.2);
  stageSpot.position.set(0, 8.2, -16.2);
  stageSpot.target.position.set(0, 1, -8);
  group.add(stageSpot);
  group.add(stageSpot.target);

  return {
    group,
    beam,
    floorMat,
    waterMat,
    dust,
    dustMat,
    chairs: chairsMesh,
    chairMat,
    tables,
    tableRunners,
    lanterns,
    lanternMat,
    pendantMat,
    fixtureMat,
    barGlowMat,
    crowd,
    crowdMats,
    archMats,
    boat,
    sun,
    fillLight,
    hemi,
    lanternLights,
    sconceLights,
    stageSpot,
    nightBeams,
  };
}
