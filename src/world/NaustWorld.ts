import * as THREE from "three";
import { BEATS, sampleStory, sampleCamera, mixNum, mixVec, type Beat } from "./story";
import { buildHall, createShared, type Hall, type Shared } from "./hall";
import { createFjordEnv } from "./textures";
import { POST_VERT, POST_FRAG, BLUR_FRAG } from "./glsl";
import { motion, setState, getState, track, trackOnce, type Quality } from "../lib/store";
import type { NaustAudio } from "../lib/audio";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const backOut = (t: number) => {
  const s = 1.70158 * 1.1;
  const u = t - 1;
  return 1 + u * u * ((s + 1) * u + s);
};

const QUALITY_PRESET: Record<Quality, { dpr: number; pixels: number; samples: number; halation: number }> = {
  high: { dpr: 1.5, pixels: 1_800_000, samples: 2, halation: 0.52 },
  medium: { dpr: 1.25, pixels: 1_050_000, samples: 0, halation: 0.42 },
  low: { dpr: 1, pixels: 560_000, samples: 0, halation: 0 },
};

export class NaustWorld {
  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.15, 1200);
  private shared: Shared = createShared();
  private hall!: Hall;
  private envTex: THREE.Texture | null = null;
  private sceneRT!: THREE.WebGLRenderTarget;
  private bloomA!: THREE.WebGLRenderTarget;
  private bloomB!: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private postMat!: THREE.ShaderMaterial;
  private blurMat!: THREE.ShaderMaterial;
  private camP = new THREE.Vector3();
  private camT = new THREE.Vector3();
  private skyRef!: THREE.Mesh;
  private quality: Quality = "high";
  private gui: { destroy: () => void; close: () => void } | null = null;
  private params = {
    exposure: 1.04,
    grain: 0.018,
    halation: 0.55,
    vignette: 0.34,
    contrast: 1.06,
    sat: 0.96,
    motes: 1,
    fog: 1,
    slotX: 0,
    slotW: 1,
    key: 1,
    quality: "high" as Quality,
  };
  private frames = 0;
  private acc = 0;
  private lastBeat: Beat | null = null;
  private lastPulse = 0;
  private flare = 0;
  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();
  private tmpC = new THREE.Vector3();
  private ceremonyLevel = 0;
  private overrideFov = 0;
  private cinema = 0;
  private proj = new THREE.Vector3();
  private reduced = false;
  private motionOn = true;
  private disposed = false;
  private resizePending = false;
  private resizeAt = 0;
  private dimensions = { w: 0, h: 0, dpr: 0 };
  private resolutionScale = 1;
  private lastRender = -Infinity;
  private resetSampling = true;
  private lastShadow = -Infinity;
  private shadowSlot = Infinity;
  private shadowFurniture = Infinity;
  private drawTime = 0;
  private signature = "";
  private renderCount = 0;
  private blackBloom = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  get isReduced() {
    return this.reduced;
  }

  constructor(
    private canvas: HTMLCanvasElement,
    private audio: NaustAudio,
  ) {}

  init(reducedMotion: boolean): boolean {
    this.reduced = reducedMotion;
    this.shared.uReduced.value = reducedMotion ? 1 : 0;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      return false;
    }
    const gl = this.renderer.getContext();
    if (!gl) return false;

    this.quality = detectQuality();
    this.motionOn = !reducedMotion;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setClearColor(0x0a0c0b, 1);

    // Unified atmospheric fjord mist for all PBR terrain, forest & building meshes
    this.scene.fog = new THREE.FogExp2(0x7a746e, 0.0055);

    // Real procedural Nordic fjord sky environment map so zinc, glass, steel & wood reflect real sky light!
    this.envTex = createFjordEnv(this.renderer);
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.85;

    this.hall = buildHall(this.shared, this.quality);
    this.scene.add(this.hall.group);
    this.skyRef = this.hall.group.children[0] as THREE.Mesh;

    this.camera.fov = 38;
    this.camera.position.set(21.5, 4.8, 44.0);

    // ---- post chain ----
    this.postMat = new THREE.ShaderMaterial({
      vertexShader: POST_VERT,
      fragmentShader: POST_FRAG,
      uniforms: {
        uScene: { value: null },
        uBloom: { value: null },
        uExposure: { value: 1.04 },
        uShadow: { value: new THREE.Vector3(0.09, 0.12, 0.15) },
        uHighlight: { value: new THREE.Vector3(1, 0.9, 0.8) },
        uSat: { value: 0.96 },
        uContrast: { value: 1.06 },
        uVig: { value: 0.34 },
        uGrain: { value: 0.018 },
        uTime: { value: 0 },
        uVel: { value: 0 },
        uHalation: { value: 0.52 },
        uReduced: this.shared.uReduced,
        uCinema: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: POST_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: {
        uTex: { value: null },
        uDir: { value: new THREE.Vector2() },
        uThresh: { value: new THREE.Vector3(0.82, 0.78, 0.74) },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.quad.frustumCulled = false;
    this.quad.visible = false;
    this.scene.add(this.quad);

    this.blackBloom.needsUpdate = true;
    this.resize();
    window.addEventListener("resize", this.requestResize, { passive: true });
    setState({ quality: this.quality });
    return true;
  }

  private allocTargets() {
    const preset = QUALITY_PRESET[this.quality];
    const { w: cssW, h: cssH, dpr } = this.dimensions;
    const w = Math.max(2, Math.floor(cssW * dpr));
    const h = Math.max(2, Math.floor(cssH * dpr));
    this.sceneRT?.dispose();
    this.bloomA?.dispose();
    this.bloomB?.dispose();
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, {
      type: this.quality === "low" ? THREE.UnsignedByteType : THREE.HalfFloatType,
      samples: preset.samples,
      depthBuffer: true,
    });
    const bw = Math.max(2, Math.floor(w / 4));
    const bh = Math.max(2, Math.floor(h / 4));
    this.bloomA = new THREE.WebGLRenderTarget(bw, bh, { type: THREE.HalfFloatType, depthBuffer: false });
    this.bloomB = new THREE.WebGLRenderTarget(bw, bh, { type: THREE.HalfFloatType, depthBuffer: false });
    this.hall.dustMat.uniforms.uPx.value = dpr;
  }

  resize() {
    if (!this.renderer || this.disposed) return;
    const w = document.documentElement.clientWidth;
    const h = window.innerHeight;
    const preset = QUALITY_PRESET[this.quality];
    const dpr = Math.min(window.devicePixelRatio || 1, preset.dpr, Math.sqrt(preset.pixels / (w * h))) * this.resolutionScale;
    if (this.dimensions.w === w && this.dimensions.h === h && Math.abs(this.dimensions.dpr - dpr) < 0.001) return;
    this.dimensions = { w, h, dpr };
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setDrawingBufferSize(w, h, dpr);
    this.allocTargets();
    this.lastShadow = -Infinity;
    this.signature = "";
  }

  private requestResize = () => {
    // Coalesce the many resize events generated by a mobile address bar.
    this.resizeAt = performance.now() + 180;
    this.resizePending = true;
  };

  setReducedMotion(on: boolean) {
    this.reduced = on;
    this.motionOn = !on;
    this.shared.uReduced.value = on ? 1 : 0;
    this.signature = "";
    if (on) {
      // When reduced motion is explicitly requested, drop to low quality for comfort
      this.setQuality("low", true);
      this.pause();
    }
  }

  setQuality(q: Quality, automatic = false) {
    this.quality = q;
    this.dimensions.dpr = 0;
    this.resize();
    this.params.quality = q;
    // Automatic downgrades must not switch off the adaptive controller.
    setState({ quality: q, autoQuality: automatic });
    track("quality_changed", { quality: q });
  }

  pause() { this.resetSampling = true; }

  private monitor(dt: number) {
    if (this.resetSampling) {
      this.frames = 0; this.acc = 0; dt = 1 / 60;
      this.resetSampling = false;
    }
    this.acc += dt;
    this.frames++;
    if (this.acc < 1.5) return;
    const fps = this.frames / this.acc;
    motion.fps = Math.round(fps);
    if (getState().autoQuality && fps < 42) {
      if (this.quality === "high") this.setQuality("medium", true);
      else if (this.quality === "medium") this.setQuality("low", true);
      else if (fps < 26 && this.resolutionScale > 0.55) {
        this.resolutionScale = Math.max(0.55, this.resolutionScale * 0.8);
        this.resize();
      }
    }
    this.frames = 0;
    this.acc = 0;
  }

  /** ---------- the frame ---------- */
  update(dt: number, wallTime: number) {
    if (document.hidden || this.disposed || this.renderer.getContext().isContextLost()) return;
    this.monitor(dt);
    if (this.resizePending && performance.now() >= this.resizeAt) {
      this.resizePending = false;
      this.resize();
    }
    const c = motion.composer;
    const signature = [motion.smooth.toFixed(6), motion.takeoverId, c.active.toFixed(4), c.slotX.toFixed(3), c.key.toFixed(3), c.night.toFixed(3), c.lantern.toFixed(3), c.layout, c.structure.toFixed(3), c.cam?.p.join(","), c.cam?.t.join(","), c.cam?.fov].join("|");
    const changed = signature !== this.signature;
    if (this.reduced && !changed && this.signature && !this.resizePending) return;
    const moving = motion.isScrolling || motion.pointerSpeed > 0.005 || changed;
    // Input/UI stay on the display clock; idle 3D does not consume a full refresh.
    const interval = 1 / (moving ? 60 : 24);
    if (wallTime - this.lastRender < interval - 0.001) return;
    dt = Number.isFinite(this.lastRender) ? Math.min(0.25, Math.max(0, wallTime - this.lastRender)) : 1 / 60;
    this.lastRender = wallTime;
    this.signature = signature;
    if (!this.reduced) this.drawTime += dt;
    const time = this.drawTime;
    this.renderCount++;
    this.canvas.dataset.renderCount = String(this.renderCount);
    const p = motion.smooth;
    const s = sampleStory(p);
    const { beat, next, mix } = s;
    const L = beat.light;
    const LN = next.light;

    // --- Solar physics through the 40m open ridge ---
    // The composer takeover blends its own hour over the story's hour.
    const C = motion.composer;
    const ca = C.active;
    const slotStory = mixNum(L.slotX, LN.slotX, mix);
    const slotX = mixNum(slotStory, C.slotX, ca) + this.params.slotX + (this.motionOn ? motion.px * 0.45 * (1 - ca) : 0);
    const slotW = mixNum(mixNum(L.slotW, LN.slotW, mix) * 0.5, C.slotW, ca) * this.params.slotW;
    const key = mixNum(mixNum(L.key, LN.key, mix), C.key, ca) * this.params.key;
    const tempStory = mixVec(L.temp, LN.temp, mix);
    const temp = mixVec(tempStory, C.temp, ca);
    const sunEl = mixNum(L.sunEl, LN.sunEl, mix);
    const nightStory = clamp01((-sunEl + 4) / 18);
    const night = mixNum(nightStory, C.night, ca);

    // Ray travelling from ridge (0, 12.6) down to floor (slotX, 0)
    const travel = this.tmpA.set(slotX, -12.6, 0.35).normalize();
    this.shared.uSunDir.value.copy(travel);

    // Real astronomical sky sun vector matching the beat's hour
    const elRad = (Math.max(-16, sunEl) * Math.PI) / 180;
    const az = -0.85 + p * 2.1;
    this.shared.uSunSky.value
      .set(Math.sin(az) * Math.cos(elRad), Math.sin(elRad), Math.cos(az) * Math.cos(elRad))
      .normalize();

    // Interactive click answers with a luminous ripple down the ridge & across the fjord cove
    if (motion.pulse > 0.85 && this.lastPulse <= 0.85) {
      this.flare = 1;
      this.audio.pluck(0.85, beat.audio.chord);
    }
    this.lastPulse = motion.pulse;
    this.flare *= Math.pow(0.94, dt * 60);
    this.shared.uPulse.value = this.flare;

    const rigStory = mixNum(L.rig, LN.rig, mix);
    const rigTarget = C.rig >= 0 ? C.rig : C.layout === "concert" ? 1 : 0;
    const rig = mixNum(rigStory, rigTarget, ca);
    const lan = mixNum(mixNum(L.lantern, LN.lantern, mix), C.lantern, ca);
    this.shared.uSlot.value.set(slotX, Math.max(0.24, slotW), 0.4, key + this.flare * 0.85);
    this.shared.uSlotCol.value.setRGB(temp[0], temp[1], temp[2]);
    this.shared.uKey.value = key;
    this.shared.uRig.value = rig;
    this.shared.uLantern.value = lan;
    this.shared.uTime.value = time;
    this.shared.uMotes.value = mixNum(beat.motes, next.motes, mix) * this.params.motes;
    this.shared.uStructure.value = C.structure;

    // --- Architectural PBR Lighting Rig (synced to the same sun + IBL) ---
    const H = this.hall;
    H.sun.intensity = mixNum(0.35, 0.04, night) + key * 2.4;
    H.sun.color.setRGB(temp[0], temp[1], temp[2]);
    // Keep directional sun above horizon enough to cast architectural skylight shadows through the ridge!
    const castY = Math.max(12, Math.sin(Math.max(0.18, elRad)) * 54);
    H.sun.position.set(-slotX * 3.8, castY, 16);
    H.sun.target.position.set(0, 0, 0);

    H.fillLight.intensity = mixNum(1.1, 0.1, night);
    H.fillLight.color.setRGB(mixNum(0.66, 0.32, night), mixNum(0.76, 0.44, night), mixNum(0.86, 0.68, night));

    H.hemi.intensity = mixNum(0.95, 0.1, night) + key * 0.38;
    H.hemi.color.setRGB(
      mixNum(0.56 + temp[0] * 0.32, 0.18, night),
      mixNum(0.62 + temp[1] * 0.25, 0.24, night),
      mixNum(0.72 + temp[2] * 0.18, 0.38, night),
    );
    H.hemi.groundColor.setRGB(mixNum(0.26, 0.08, night), mixNum(0.24, 0.09, night), mixNum(0.20, 0.11, night));
    this.scene.environmentIntensity = mixNum(0.92, 0.1, night);

    // Dim warm dinner pendants during the 22:15 concert so the cold moving rig dominates!
    const concertDim = 1 - rig * 0.82;
    for (const pl of H.lanternLights) pl.intensity = lan * 24 * concertDim;
    for (const sl of H.sconceLights) sl.intensity = (4.2 + lan * 10 + night * 5) * (1 - rig * 0.65);
    H.pendantMat.emissiveIntensity = (0.22 + lan * 1.35) * concertDim;
    H.barGlowMat.emissiveIntensity = 0.22 + lan * 0.75 + rig * 0.45;
    H.fixtureMat.emissiveIntensity = rig * 3.2;

    H.stageSpot.intensity = rig * 520;
    H.stageSpot.target.position.set(Math.sin(time * 0.55) * 4.5, 1.0, -7.5 + Math.cos(time * 0.35) * 3.0);

    // Night moving volumetric concert cones pivoting cleanly from truss fixture lenses
    H.nightBeams.forEach((cone, idx) => {
      cone.visible = rig > 0.06;
      if (cone.visible) {
        const sw = Math.sin(time * (0.42 + idx * 0.13) + idx * 2.1);
        cone.rotation.z = sw * 0.26;
        cone.rotation.x = 0.54 + Math.cos(time * 0.3 + idx) * 0.11;
        (cone.material as THREE.MeshBasicMaterial).opacity = rig * (0.11 + 0.04 * Math.sin(time * 1.9 + idx));
      }
    });

    // --- Atmosphere, Sky & Water Reflections ---
    const fogRaw = mixVec(beat.grade.fogColor, next.grade.fogColor, mix);
    const horDay: [number, number, number] = [0.64, 0.58, 0.54];
    const horNight: [number, number, number] = [0.05, 0.08, 0.13];
    const hor = mixVec(horDay, horNight, night);
    const top = mixVec([0.10, 0.21, 0.36], [0.01, 0.02, 0.05], night);
    const fogC: [number, number, number] = [
      fogRaw[0] * 0.45 + hor[0] * 0.55,
      fogRaw[1] * 0.45 + hor[1] * 0.55,
      fogRaw[2] * 0.45 + hor[2] * 0.55,
    ];
    const fogDens = mixNum(beat.grade.fog, next.grade.fog, mix) * this.params.fog;
    this.shared.uFogCol.value.setRGB(fogC[0], fogC[1], fogC[2]);
    this.shared.uFogD.value = fogDens;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setRGB(fogC[0], fogC[1], fogC[2]);
      this.scene.fog.density = fogDens * 0.72;
    }

    const sky = this.skyRef.material as THREE.ShaderMaterial;
    sky.uniforms.uHorizon.value.setRGB(hor[0], hor[1], hor[2]);
    sky.uniforms.uTop.value.setRGB(top[0], top[1], top[2]);
    sky.uniforms.uSun.value.setRGB(temp[0], temp[1], temp[2]);
    sky.uniforms.uNight.value = night;
    sky.uniforms.uSunI.value = clamp01(0.32 + key * 0.72) * (1 - night * 0.85);

    const fMat = H.floorMat.uniforms;
    fMat.uSkyTop.value.setRGB(top[0], top[1], top[2]);
    fMat.uSkyHor.value.setRGB(hor[0], hor[1], hor[2]);
    (fMat.uWet as THREE.IUniform<number>).value = mixNum(beat.water, next.water, mix);
    (fMat.uSlotDir as THREE.IUniform<THREE.Vector3>).value = this.shared.uSunSky.value;
    (fMat.uCeremony as THREE.IUniform<number>).value = this.ceremonyLevel;

    H.waterMat.uniforms.uSkyTop.value.setRGB(top[0], top[1], top[2]);
    H.waterMat.uniforms.uSkyHor.value.setRGB(hor[0], hor[1], hor[2]);
    H.waterMat.uniforms.uSunDir.value = this.shared.uSunSky.value;
    H.waterMat.uniforms.uHallGlow.value = clamp01(0.28 + lan * 0.95 + night * 0.45);

    // Gentle bobbing of the wooden Norwegian Faering rowboat on the fjord swell
    if (this.motionOn) {
      H.boat.position.y = -0.52 + Math.sin(time * 0.95) * 0.065;
      H.boat.rotation.z = Math.sin(time * 0.72 + 1.1) * 0.045;
      H.boat.rotation.x = Math.cos(time * 0.62) * 0.025;
    }

    // --- Event Assembly Lifecycle: Load-in (0.29..0.41) -> Cleared cleanly before Concert (0.65..0.69) ---
    const buildIn = sstep(0.285, 0.405, p);
    const foldOut = 1 - sstep(0.648, 0.688, p);
    const furnishStory = buildIn * foldOut;
    // Composer: tables for banquet, aisle chairs only for ceremony, nothing for concert/empty.
    const composerFurnish =
      C.furnish >= 0 ? C.furnish : C.layout === "banquet" ? 1 : C.layout === "ceremony" ? 0.55 : 0;
    const furnish = mixNum(furnishStory, composerFurnish, ca);
    this.ceremonyLevel = mixNum(1 - Math.min(1, Math.abs(p - 0.48) / 0.06), C.layout === "ceremony" ? 1 : 0, ca);

    H.chairMat.uniforms.uBuild.value = furnish;
    H.chairs.visible = furnish > 0.01;
    H.tables.forEach((t, i) => {
      const stagger = clamp01((furnish * 1.25 - i * 0.03) / 0.78);
      const sc = this.motionOn ? backOut(stagger) : stagger;
      t.visible = stagger > 0.01;
      t.scale.x = Math.max(0.001, sc);
    });
    H.tableRunners.forEach((r, i) => {
      const stagger = clamp01((furnish * 1.25 - i * 0.04) / 0.78);
      r.visible = stagger > 0.04;
      r.scale.x = Math.max(0.001, stagger);
    });

    const crowdStory = sstep(0.668, 0.715, p) * (1 - sstep(0.79, 0.83, p));
    const crowdOn = mixNum(crowdStory, C.crowd >= 0 ? C.crowd : C.layout === "concert" ? 1 : 0, ca);
    for (let i = 0; i < H.crowdMats.length; i++) {
      const cm = H.crowdMats[i].uniforms;
      (cm.uOn as THREE.IUniform<number>).value = crowdOn;
      (cm.uBeat as THREE.IUniform<number>).value = rig;
      H.crowd[i].visible = crowdOn > 0.01;
    }
    H.lanterns.visible = lan > 0.04 && furnish > 0.1;

    // --- Volumetric Daylight Shaft: physically pivots from ridge skylight (0, 12.6) to (slotX, 0) ---
    const beamAng = Math.atan2(slotX, 12.6);
    H.beam.position.set(0, 12.6, 0);
    H.beam.rotation.z = rig > 0.5 ? Math.sin(time * 0.35) * 0.18 : beamAng;
    H.beam.visible = key > 0.06 || rig > 0.45;
    H.dust.visible = this.shared.uMotes.value > 0.04;

    // --- Smooth Doorway-Safe Catmull-Rom Camera Rig ---
    const camPose = sampleCamera(p);
    this.camP.set(camPose.p.x, camPose.p.y, camPose.p.z);
    this.camT.set(camPose.t.x, camPose.t.y, camPose.t.z);
    // Composer takeover: ease to a low interior pose that frames the floor band.
    if (ca > 0.001) {
      const e = ca * ca * (3 - 2 * ca);
      const aspect = this.camera.aspect;
      const back = aspect < 0.8 ? 19.5 : 15.5;
      // default composer pose
      this.camP.lerp(this.tmpA.set(-0.8, 2.25, back), e);
      this.camT.lerp(this.tmpB.set(0.4, 3.1, -16), e);
      // optional camera override from a takeover section (already includes its own activity)
      if (C.cam && C.camWeight > 0.001) {
        const w = C.camWeight;
        this.camP.lerp(this.tmpA.set(C.cam.p[0], C.cam.p[1], C.cam.p[2]), w);
        this.camT.lerp(this.tmpB.set(C.cam.t[0], C.cam.t[1], C.cam.t[2]), w);
        this.overrideFov = C.cam.fov;
      } else {
        this.overrideFov = 0;
      }
    } else {
      this.overrideFov = 0;
    }

    // Dampen pointer lateral parallax right at the south water door transits so we never graze a doorpost!
    const nearDoor =
      Math.exp(-Math.pow((p - 0.125) / 0.032, 2)) + Math.exp(-Math.pow((p - 0.825) / 0.032, 2));
    const doorSafe = clamp01(1 - nearDoor * 0.88);

    const amp = this.motionOn ? 1 : 0;
    const idleLife = Math.min(1, motion.idle / 3);
    const par = amp * doorSafe * (1 - idleLife * 0.4);
    const breathe = amp * (0.3 + 0.7 * idleLife);
    const vel = this.motionOn ? motion.vel : 0;

    this.camera.position.set(
      this.camP.x + motion.px * 0.95 * par + Math.sin(time * 0.22) * 0.16 * breathe,
      this.camP.y - motion.py * 0.52 * par + Math.cos(time * 0.18) * 0.10 * breathe - motion.tilt * 0.35 * amp,
      this.camP.z,
    );
    const look = this.tmpC.copy(this.camT);
    look.x += motion.px * 2.1 * par + Math.sin(time * 0.16) * 0.22 * breathe;
    look.y += -motion.py * 1.2 * par - motion.tilt * 0.9 * amp;
    this.camera.lookAt(look);
    this.camera.rotation.z += vel * 0.015 * amp + Math.sin(time * 0.13) * 0.003 * breathe;
    const composerFov = this.overrideFov || (this.camera.aspect < 0.8 ? 58 : 44);
    this.camera.fov = mixNum(camPose.fov, composerFov, Math.max(ca, C.camWeight)) + vel * 1.8 * amp * (1 - ca);
    this.camera.updateProjectionMatrix();
    this.shared.uCam.value.copy(this.camera.position);
    this.skyRef.position.copy(this.camera.position);

    // --- Filmic Post Grade ---
    const G = this.params;
    const pu = this.postMat.uniforms;
    pu.uScene.value = this.sceneRT.texture;
    pu.uBloom.value = this.quality === "low" ? this.blackBloom : this.bloomB.texture;
    pu.uExposure.value = mixNum(beat.grade.exposure, next.grade.exposure, mix) * G.exposure;
    let sh = mixVec(beat.grade.shadow, next.grade.shadow, mix);
    let hi = mixVec(beat.grade.highlight, next.grade.highlight, mix);
    let sat = mixNum(beat.grade.sat, next.grade.sat, mix);
    if (ca > 0.001) {
      // a takeover sets its own grade: cool, neutral shadows, no inherited colour cast
      const k = ca * C.night;
      sh = mixVec(sh, [0.07, 0.09, 0.13], k);
      hi = mixVec(hi, [0.86, 0.92, 1.0], k);
      sat = mixNum(sat, 0.8, k);
    }
    (pu.uShadow.value as THREE.Vector3).set(sh[0], sh[1], sh[2]);
    (pu.uHighlight.value as THREE.Vector3).set(hi[0], hi[1], hi[2]);
    pu.uSat.value = sat * G.sat;
    pu.uContrast.value = mixNum(beat.grade.contrast, next.grade.contrast, mix) * G.contrast;
    pu.uVig.value = G.vignette;
    pu.uGrain.value = G.grain;
    pu.uHalation.value = QUALITY_PRESET[this.quality].halation * G.halation;
    pu.uTime.value = time;
    pu.uVel.value = clamp01(vel * 0.85);
    this.cinema += (clamp01(C.active) - this.cinema) * (1 - Math.pow(0.02, dt));
    pu.uCinema.value = this.cinema;

    this.emit(beat, slotX);

    // --- Render ---
    const shadowsChanged = Math.abs(slotX - this.shadowSlot) > 0.12 || Math.abs(furnish - this.shadowFurniture) > 0.025;
    if (!Number.isFinite(this.lastShadow) || (shadowsChanged && wallTime - this.lastShadow > (this.quality === "low" ? 0.2 : 0.08))) {
      this.renderer.shadowMap.needsUpdate = true;
      this.lastShadow = wallTime;
      this.shadowSlot = slotX;
      this.shadowFurniture = furnish;
    }
    this.quad.visible = false;
    this.renderer.setRenderTarget(this.sceneRT);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    this.quad.visible = true;
    if (this.quality !== "low") {
      this.quad.material = this.blurMat;
      this.blurMat.uniforms.uTex.value = this.sceneRT.texture;
      (this.blurMat.uniforms.uDir.value as THREE.Vector2).set(1.5 / this.bloomA.width, 0);
      this.renderer.setRenderTarget(this.bloomA);
      this.renderer.render(this.quad, this.camera);
      this.blurMat.uniforms.uTex.value = this.bloomA.texture;
      (this.blurMat.uniforms.uDir.value as THREE.Vector2).set(0, 1.5 / this.bloomA.height);
      this.renderer.setRenderTarget(this.bloomB);
      this.renderer.render(this.quad, this.camera);
    }

    this.quad.material = this.postMat;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quad, this.camera);

    // --- Audio follows the frame ---
    this.audio.update();
    this.audio.velocity(vel);
    if (this.lastBeat !== beat) {
      this.lastBeat = beat;
      this.audio.setBeat(beat);
      this.audio.pluck(0.7, beat.audio.chord);
    }

  }

  private emitted = new Set<string>();
  private emit(beat: Beat, slotX: number) {
    const ahead = this.camera.position.z - 7.5 * (this.camera.position.z > this.camT.z ? 1 : -1);
    const v = this.proj.set(slotX, 0.02, THREE.MathUtils.clamp(ahead, -24, 24)).project(this.camera);
    motion.lit = clamp01(v.x * 0.5 + 0.5);
    motion.litW = clamp01(0.05 + this.shared.uSlot.value.y * 0.055);
    motion.litAlpha = clamp01(this.shared.uKey.value * 0.9 + this.shared.uRig.value);

    const idx = BEATS.indexOf(beat);
    if (getState().scene !== idx) {
      setState({ scene: idx });
      track("scene_view", { scene: beat.id, label: beat.label, clock: beat.clock });
      if (beat.id === "slot") trackOnce("signature", "signature_moment", { scene: "slot" });
    }
    if (!this.emitted.has(beat.id)) {
      this.emitted.add(beat.id);
      if (beat.id === "slot") this.audio.pluck(1, [0, 7, 14, 19, 26]);
    }
    motion.scene = idx;
  }

  private async buildGui() {
    try {
      const mod = await import("three/examples/jsm/libs/lil-gui.module.min.js");
      if (this.disposed) return;
      const GUI = (mod as unknown as { default: new (o: { title: string }) => never }).default;
      const gui = new GUI({ title: "NAUST · rig" }) as unknown as {
        add: (o: object, k: string, ...r: unknown[]) => { onChange: (f: () => void) => unknown; name: (s: string) => unknown };
        close: () => void;
        destroy: () => void;
        domElement: HTMLElement;
      };
      gui.domElement.style.position = "fixed";
      gui.domElement.style.right = "14px";
      gui.domElement.style.bottom = "78px";
      gui.domElement.style.zIndex = "60";
      gui.add(this.params, "exposure", 0.5, 2.0, 0.01).name("exposure");
      gui.add(this.params, "contrast", 0.8, 1.4, 0.01).name("contrast");
      gui.add(this.params, "sat", 0.4, 1.5, 0.01).name("saturation");
      gui.add(this.params, "halation", 0, 1.5, 0.01).name("halation");
      gui.add(this.params, "grain", 0, 0.08, 0.002).name("film grain");
      gui.add(this.params, "vignette", 0, 0.8, 0.01).name("vignette");
      gui.add(this.params, "slotX", -7.5, 7.5, 0.01).name("slot · x");
      gui.add(this.params, "slotW", 0.4, 2.5, 0.01).name("slot · width");
      gui.add(this.params, "key", 0, 2.2, 0.01).name("key light");
      gui.add(this.params, "motes", 0, 2.5, 0.01).name("dust");
      gui.add(this.params, "fog", 0, 2.5, 0.01).name("atmosphere");
      gui.add(this.params, "quality", ["high", "medium", "low"]).onChange((...a: unknown[]) =>
        this.setQuality(a[0] as Quality),
      );
      gui.close();
      const root = document.querySelector(".lil-gui") as HTMLElement | null;
      if (root) root.style.display = "none";
      this.gui = gui as unknown as { destroy: () => void; close: () => void };
    } catch {
      /* panel optional */
    }
  }

  toggleGui() {
    if (!this.gui) {
      void this.buildGui().then(() => { if (!this.disposed && this.gui) this.toggleGui(); });
      return;
    }
    const el = document.querySelector(".lil-gui") as HTMLElement | null;
    if (!el) return;
    const hidden = el.style.display === "none";
    el.style.display = hidden ? "block" : "none";
    setState({ guiOpen: hidden });
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener("resize", this.requestResize);
    this.gui?.destroy();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
      geometries.add(object.geometry);
      const mats = Array.isArray(object.material) ? object.material : [object.material];
      mats.forEach((material) => {
        materials.add(material);
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
      });
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    this.hall?.sun.shadow.map?.dispose();
    this.postMat?.dispose();
    this.blurMat?.dispose();
    this.blackBloom.dispose();
    this.envTex?.dispose();
    this.sceneRT?.dispose();
    this.bloomA?.dispose();
    this.bloomB?.dispose();
    this.renderer?.dispose();
  }
}

export function detectQuality(): Quality {
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 4;
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (mobile || cores <= 4 || mem <= 4) return "low";
  if (cores <= 8 || window.devicePixelRatio > 2.2) return "medium";
  return "high";
}
