import { useEffect, useRef } from "react";
import { motion, track } from "../lib/store";
import { frameLoop } from "../lib/frame";
import { observeSection } from "../lib/scroll";
import { setStyle } from "./cinema";

/* ============================================================
   MATERIAL LAB — grazing light over real height fields.
   Each specimen is a procedural height map. Normals are precomputed;
   every frame each pixel is lit with a low light (Lambert + Blinn-Phong,
   per-material roughness, distance falloff). Scroll moves one lamp along
   a path through the specimens; the pointer takes over locally.
   ============================================================ */

interface Spec {
  id: string;
  name: string;
  origin: string;
  note: string;
  roughness: number; // 0 polished .. 1 matte
  specular: number;
  bump: number;
  albedo: [number, number, number];
  build: (x: number, y: number, n: (x: number, y: number) => number) => { h: number; tint: number };
}

/* --- small deterministic value noise --- */
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x: number, y: number, o = 4) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < o; i++) {
    v += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return v;
}

const SPECS: Spec[] = [
  {
    id: "glulam",
    name: "Glulam spruce",
    origin: "Voss · 38 km",
    note: "Nine laminated portal frames",
    roughness: 0.62,
    specular: 0.35,
    bump: 1.0,
    albedo: [176, 134, 86],
    build: (x, y, n) => {
      const lam = Math.abs(((y * 4) % 1) - 0.5);
      const seam = lam > 0.47 ? -0.35 : 0;
      const grain = Math.sin((y * 42 + n(x * 3, y * 9) * 2.4) * 1.0) * 0.5 + 0.5;
      const fine = n(x * 40, y * 220) * 0.4;
      const knot = Math.exp(-(((x - 0.68) ** 2) * 60 + ((y - 0.38) ** 2) * 160)) * 0.5;
      return { h: 0.5 + grain * 0.18 + fine * 0.12 + seam - knot * 0.5, tint: 0.85 + grain * 0.25 - knot * 0.35 };
    },
  },
  {
    id: "pine",
    name: "Tarred heart-pine",
    origin: "Hardanger · local",
    note: "Board and batten cladding",
    roughness: 0.78,
    specular: 0.22,
    bump: 1.2,
    albedo: [74, 60, 46],
    build: (x, y, n) => {
      const bx = (x * 4) % 1;
      const batten = bx < 0.18 ? 0.42 : bx < 0.21 ? -0.4 : 0;
      const gap = bx > 0.96 ? -0.5 : 0;
      const grain = n(x * 160, y * 6) * 0.28;
      return { h: 0.5 + batten + gap + grain, tint: 0.8 + n(x * 6, y * 2) * 0.4 + (batten > 0 ? 0.12 : 0) };
    },
  },
  {
    id: "zinc",
    name: "Standing-seam zinc",
    origin: "Pre-weathered",
    note: "0.7 mm folded roof seams",
    roughness: 0.28,
    specular: 1.0,
    bump: 0.9,
    albedo: [116, 126, 136],
    build: (x, y, n) => {
      const sx = (x * 3.2 + 0.1) % 1;
      const seam = sx < 0.05 ? 0.55 - Math.abs(sx - 0.025) * 12 : 0;
      const brushed = n(x * 8, y * 260) * 0.08 + n(x * 50, y * 12) * 0.05;
      return { h: 0.5 + seam + brushed, tint: 0.9 + n(x * 5, y * 5) * 0.2 };
    },
  },
  {
    id: "concrete",
    name: "Slipway concrete",
    origin: "Board-marked, in situ",
    note: "Heated 21 °C slab",
    roughness: 0.92,
    specular: 0.12,
    bump: 1.1,
    albedo: [146, 142, 132],
    build: (x, y, n) => {
      const form = Math.abs(((y * 5) % 1) - 0.5) > 0.47 ? -0.3 : 0;
      const boardTone = Math.floor(y * 5) % 2 === 0 ? 0.04 : -0.04;
      const tie = Math.min(
        1,
        Math.exp(-(((x - 0.25) ** 2 + (y - 0.3) ** 2) * 900)) + Math.exp(-(((x - 0.75) ** 2 + (y - 0.7) ** 2) * 900)),
      );
      const agg = n(x * 90, y * 60) * 0.22 + n(x * 300, y * 200) * 0.1;
      return { h: 0.5 + form + boardTone + agg - tie * 0.7, tint: 0.92 + n(x * 3, y * 3) * 0.16 - tie * 0.3 };
    },
  },
  {
    id: "granite",
    name: "Hardanger granite",
    origin: "Quarry · 14 km",
    note: "Split-face seawall quay",
    roughness: 0.7,
    specular: 0.45,
    bump: 1.4,
    albedo: [104, 108, 110],
    build: (x, y, n) => {
      const joint = Math.abs(((y * 2.6) % 1) - 0.5) > 0.47 || Math.abs(((x * 2.2 + (Math.floor(y * 2.6) % 2) * 0.5) % 1) - 0.5) > 0.47 ? -0.6 : 0;
      const face = n(x * 14, y * 14) * 0.5 + n(x * 70, y * 70) * 0.25;
      const crystals = hash(Math.floor(x * 180), Math.floor(y * 120)) > 0.93 ? 0.25 : 0;
      return { h: 0.5 + face * 0.6 + joint + crystals, tint: 0.85 + face * 0.3 + crystals * 0.8 };
    },
  },
];

interface Baked {
  W: number;
  H: number;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  alb: Float32Array; // r,g,b per pixel (0..1)
  img: ImageData;
}

function bake(spec: Spec, W: number, H: number, ctx: CanvasRenderingContext2D): Baked {
  const h = new Float32Array(W * H);
  const tint = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const r = spec.build(x / W, y / H, fbm);
      h[y * W + x] = r.h;
      tint[y * W + x] = r.tint;
    }
  }
  const nx = new Float32Array(W * H), ny = new Float32Array(W * H), nz = new Float32Array(W * H), alb = new Float32Array(W * H * 3);
  const s = 6.5 * spec.bump;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const l = h[y * W + Math.max(0, x - 1)], r = h[y * W + Math.min(W - 1, x + 1)];
      const u = h[Math.max(0, y - 1) * W + x], d = h[Math.min(H - 1, y + 1) * W + x];
      let vx = -(r - l) * s, vy = -(d - u) * s, vz = 1;
      const len = Math.hypot(vx, vy, vz);
      nx[i] = vx / len; ny[i] = vy / len; nz[i] = vz / len;
      alb[i * 3] = (spec.albedo[0] / 255) * tint[i];
      alb[i * 3 + 1] = (spec.albedo[1] / 255) * tint[i];
      alb[i * 3 + 2] = (spec.albedo[2] / 255) * tint[i];
    }
  }
  return { W, H, nx, ny, nz, alb, img: ctx.createImageData(W, H) };
}

/** Light one specimen. Light position/height are in specimen-local units where width = 1. */
function shade(b: Baked, spec: Spec, lx: number, ly: number, lz: number, lightRGB: [number, number, number], strength: number) {
  const { W, H, nx, ny, nz, alb, img } = b;
  const data = img.data;
  const aspect = H / W;
  const shin = 6 + (1 - spec.roughness) * 90;
  const specK = spec.specular * (1 - spec.roughness * 0.55);
  const amb = 0.075;
  const vz = 1; // viewer straight on
  for (let y = 0; y < H; y++) {
    const py = (y / H) * aspect;
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const px = x / W;
      let dx = lx - px, dy = ly - py, dz = lz;
      const dist2 = dx * dx + dy * dy + dz * dz;
      const inv = 1 / Math.sqrt(dist2);
      dx *= inv; dy *= inv; dz *= inv;
      const ndl = Math.max(0, nx[i] * dx + ny[i] * dy + nz[i] * dz);
      // half vector with view (0,0,1)
      let hx = dx, hy = dy, hz = dz + vz;
      const hl = 1 / Math.hypot(hx, hy, hz);
      hx *= hl; hy *= hl; hz *= hl;
      const ndh = Math.max(0, nx[i] * hx + ny[i] * hy + nz[i] * hz);
      const att = strength / (1 + dist2 * 2.2);
      const diff = ndl * att;
      const specV = Math.pow(ndh, shin) * specK * att * (ndl > 0 ? 1 : 0);
      const o = i * 4;
      const r = alb[i * 3] * (amb + diff * lightRGB[0]) + specV * lightRGB[0];
      const g = alb[i * 3 + 1] * (amb + diff * lightRGB[1]) + specV * lightRGB[1];
      const bl = alb[i * 3 + 2] * (amb + diff * lightRGB[2]) + specV * lightRGB[2];
      // filmic-ish clamp
      data[o] = Math.min(255, (r / (1 + r)) * 1.6 * 255);
      data[o + 1] = Math.min(255, (g / (1 + g)) * 1.6 * 255);
      data[o + 2] = Math.min(255, (bl / (1 + bl)) * 1.6 * 255);
      data[o + 3] = 255;
    }
  }
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const range = (a: number, b: number, x: number) => smooth(clamp01((x - a) / (b - a)));

export default function MaterialLab() {
  const sec = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const lampRef = useRef<HTMLDivElement>(null);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const readout = useRef<HTMLSpanElement>(null);
  const pointer = useRef({ x: 0, y: 0, inside: false, idle: 999 });

  useEffect(() => {
    const el = sec.current;
    const st = stage.current;
    if (!el || !st) return;
    const small = window.matchMedia("(pointer: coarse)").matches;
    const W = small ? 112 : 160;
    const H = Math.round(W * 2 / 3);
    const ctxs: CanvasRenderingContext2D[] = [];
    const baked: Baked[] = [];
    let geometryDirty = true;
    let width = 1;
    let rects: { left: number; top: number; width: number; height: number }[] = [];
    let points: { x: number; y: number }[] = [];
    let lastKey = "";
    let lastPaint = -Infinity;
    let budget = 1000 / 30;
    let tracked = false;
    const cur = { x: -0.2, y: 0.3, z: 0.14 };
    const warm: [number, number, number] = [1, 0.86, 0.68];
    const cool: [number, number, number] = [0.72, 0.84, 1];

    // Geometry is read in the shared read phase, never after writing styles.
    const unmeasure = frameLoop.subscribe((frame) => {
      if (!geometryDirty && !frame.layoutChanged) return;
      const r = st.getBoundingClientRect();
      width = Math.max(1, r.width);
      rects = canvases.current.filter((cv): cv is HTMLCanvasElement => Boolean(cv)).map((cv) => {
        const rc = cv.getBoundingClientRect();
        return { left: rc.left - r.left, top: rc.top - r.top, width: rc.width, height: rc.height };
      });
      points = rects.flatMap((rc) => {
        const y = (rc.top + rc.height / 2) / width;
        return [
          { x: (rc.left - rc.width * 0.25) / width, y },
          { x: (rc.left + rc.width * 1.25) / width, y },
        ];
      });
      geometryDirty = false;
    }, 12);
    const observer = new ResizeObserver(() => { geometryDirty = true; });
    observer.observe(st);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" && motion.isScrolling) return;
      const r = st.getBoundingClientRect();
      pointer.current.x = (e.clientX - r.left) / width;
      pointer.current.y = (e.clientY - r.top) / width;
      pointer.current.inside = true;
      pointer.current.idle = 0;
    };
    const onLeave = () => { pointer.current.inside = false; };
    st.addEventListener("pointermove", onMove, { passive: true });
    st.addEventListener("pointerdown", onMove, { passive: true });
    st.addEventListener("pointerleave", onLeave);
    st.addEventListener("pointercancel", onLeave);
    st.addEventListener("pointerup", onLeave);

    const unsubscribe = observeSection(el, ({ progress: prog, visible }, frame) => {
      if (!visible || !points.length) return;
      pointer.current.idle += frame.dt;
      if (frame.now - lastPaint < budget) return;
      const elapsed = Math.min(0.5, (frame.now - lastPaint) / 1000);
      lastPaint = frame.now;
      const started = performance.now();
      // Bake lazily on first exposure, not during the hero's first paint.
      if (!baked.length) {
        canvases.current.forEach((cv, i) => {
          if (!cv) return;
          cv.width = W; cv.height = H;
          const c = cv.getContext("2d");
          if (!c) return;
          ctxs[i] = c;
          baked[i] = bake(SPECS[i], W, H, c);
        });
      }
      const count = points.length - 1;
      const sweep = range(0.06, 0.94, prog) * count;
      const i = Math.min(count - 1, Math.floor(sweep));
      const f = sweep - i;
      const guide = { x: points[i].x + (points[i + 1].x - points[i].x) * f, y: points[i].y + (points[i + 1].y - points[i].y) * f };
      const hold = pointer.current.inside ? 1 - range(1.6, 3.2, pointer.current.idle) : 0;
      const alpha = 1 - Math.exp(-elapsed / 0.075);
      cur.x += (guide.x + (pointer.current.x - guide.x) * hold - cur.x) * alpha;
      cur.y += (guide.y + (pointer.current.y - guide.y) * hold - cur.y) * alpha;
      cur.z += (0.15 - hold * 0.06 - cur.z) * alpha;
      if (!tracked && prog > 0.3) { tracked = true; track("material_lab_sweep"); }
      setStyle(lampRef.current, "transform", `translate3d(${(cur.x * width).toFixed(1)}px, ${(cur.y * width).toFixed(1)}px, 0) translate(-50%, -50%)`);
      setStyle(lampRef.current, "opacity", (0.5 + hold * 0.3).toFixed(2));
      const k = range(0.6, 1, prog) * (1 - hold);
      const key = `${cur.x.toFixed(3)}|${cur.y.toFixed(3)}|${cur.z.toFixed(3)}|${k.toFixed(2)}`;
      if (key === lastKey) return;
      lastKey = key;
      const rgb = warm.map((v, c) => v + (cool[c] - v) * k) as [number, number, number];
      rects.forEach((rc, n) => {
        const b = baked[n], c = ctxs[n];
        if (!b || !c || rc.width < 1) return;
        const lx = (cur.x * width - rc.left) / rc.width;
        const ly = (cur.y * width - rc.top) / rc.width;
        const lz = cur.z * width / rc.width;
        shade(b, SPECS[n], lx, ly, lz, rgb, Math.abs(lx - 0.5) > 2.6 ? 0.6 : 1);
        c.putImageData(b.img, 0, 0);
        const near = 1 - clamp01((Math.abs(lx - 0.5) - 0.5) / 0.9);
        setStyle(labels.current[n], "opacity", (0.45 + near * 0.55).toFixed(2));
      });
      const index = Math.min(SPECS.length - 1, Math.max(0, Math.round(cur.x * SPECS.length - 0.5)));
      const spec = SPECS[index];
      setStyle(readout.current, "textContent", `${spec.name.toUpperCase()} · ROUGHNESS ${spec.roughness.toFixed(2)} · ${hold > 0.5 ? "POINTER" : "SCROLL"} LIGHT`);
      // Give input/compositing priority on slower CPUs; the material light still updates.
      const cost = performance.now() - started;
      if (cost > 12) budget = Math.min(100, Math.max(budget, cost * 3));
    }, { continuous: true });

    return () => {
      unsubscribe(); unmeasure(); observer.disconnect();
      st.removeEventListener("pointermove", onMove);
      st.removeEventListener("pointerdown", onMove);
      st.removeEventListener("pointerleave", onLeave);
      st.removeEventListener("pointercancel", onLeave);
      st.removeEventListener("pointerup", onLeave);
    };
  }, []);

  return (
    <section ref={sec} id="materials" aria-labelledby="materials-title" className="relative z-30 bg-ink" style={{ height: "calc(var(--scene-vh, 1svh) * 320)" }}>
      <div className="scene-frame material-frame sticky top-0 flex h-[100dvh] min-h-[100svh] max-h-[100dvh] flex-col justify-center px-5 pt-20 pb-8 sm:px-10 sm:py-16">
        <div className="mx-auto w-full max-w-[1400px]">
          <div className="mb-5 flex flex-col gap-2 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mono mb-3 text-[0.62rem] tracking-[0.32em] text-amber-2">MATERIAL LAB · GRAZING LIGHT</p>
              <h2 id="materials-title" className="font-display leading-[0.94] text-bone" style={{ fontSize: "clamp(2rem, 9vw, 4.5rem)" }}>
                Five honest surfaces.
              </h2>
            </div>
            <p className="max-w-[40ch] text-[0.86rem] leading-[1.55] text-bone-2 sm:text-[0.95rem]">
              Scroll to pass a low light across each material. Move your pointer to light them yourself.
            </p>
          </div>

          {/* Stage */}
          <div ref={stage} className="relative touch-pan-y" style={{ touchAction: "pan-y" }}>
            <div
              ref={lampRef}
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 h-[42vw] w-[42vw] max-h-[560px] max-w-[560px] rounded-full"
              style={{
                background: "radial-gradient(closest-side, rgba(240,201,140,0.16), rgba(240,201,140,0.05) 45%, transparent 70%)",
                opacity: 0.5,
              }}
            />
            <ul className="relative grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-4 md:grid-cols-5 md:gap-5">
              {SPECS.map((sp, i) => (
                <li key={sp.id}>
                  <div className="relative overflow-hidden border border-ink-3/80 bg-[#0c0f0e]">
                    <canvas
                      ref={(n) => {
                        canvases.current[i] = n;
                      }}
                      className="block aspect-[3/2] w-full"
                      style={{ imageRendering: "auto" }}
                      role="img"
                      aria-label={`${sp.name}, lit by a moving grazing light`}
                    />
                  </div>
                  <div
                    ref={(n) => {
                      labels.current[i] = n;
                    }}
                    className="mt-2 transition-opacity sm:mt-3"
                    style={{ opacity: 0.5 }}
                  >
                    <p className="font-display text-[1.05rem] leading-tight text-bone sm:text-[1.25rem]">{sp.name}</p>
                    <p className="mono mt-0.5 text-[0.56rem] tracking-[0.16em] text-amber-2/90 uppercase sm:mt-1 sm:text-[0.58rem]">{sp.origin}</p>
                    <p className="mt-1 text-[0.7rem] text-bone-2 sm:text-[0.78rem]">{sp.note}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <p className="mono mt-5 text-[0.58rem] tracking-[0.18em] text-bone-2/80 sm:mt-8 sm:text-[0.6rem]" aria-live="polite">
            <span ref={readout}>GLULAM SPRUCE · ROUGHNESS 0.62 · SCROLL LIGHT</span>
          </p>
        </div>
      </div>
    </section>
  );
}
