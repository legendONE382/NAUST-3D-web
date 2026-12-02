import * as THREE from "three";

/* ============================================================
   NAUST — Procedural PBR Texture Suite + Fjord Sky IBL.
   Every material gets paired albedo + bump + roughness maps
   so wood grain, zinc seams, board-marked concrete, granite,
   and acoustic birch slats catch real directional & sky light.
   ============================================================ */

export interface PBRMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

function ctx2d(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function makeTex(
  c: HTMLCanvasElement,
  rx = 1,
  ry = 1,
  srgb = true,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---------------- Procedural Fjord Environment (PMREM IBL) ---------------- */
export function createFjordEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const [c, g] = ctx2d(512, 256);
  // Zenith to horizon Nordic sky gradient
  const sky = g.createLinearGradient(0, 0, 0, 134);
  sky.addColorStop(0.0, "#1c334a");
  sky.addColorStop(0.45, "#4d677a");
  sky.addColorStop(0.78, "#9da6a8");
  sky.addColorStop(0.95, "#e6c396");
  sky.addColorStop(1.0, "#f5d7a8");
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 134);

  // Horizon sun bloom for metallic/glass specular highlights
  const sun = g.createRadialGradient(340, 114, 4, 340, 114, 96);
  sun.addColorStop(0, "rgba(255,244,218,1)");
  sun.addColorStop(0.25, "rgba(248,200,136,0.75)");
  sun.addColorStop(1, "rgba(248,200,136,0)");
  g.fillStyle = sun;
  g.fillRect(0, 0, 512, 160);

  // Warm interior bounce glow band for subtle ambient fill
  const warm = g.createRadialGradient(140, 145, 6, 140, 145, 110);
  warm.addColorStop(0, "rgba(220,165,105,0.45)");
  warm.addColorStop(1, "rgba(220,165,105,0)");
  g.fillStyle = warm;
  g.fillRect(0, 80, 512, 160);

  // Lower hemisphere: fjord teal water + dark granite earth bounce
  const ground = g.createLinearGradient(0, 134, 0, 256);
  ground.addColorStop(0.0, "#465e66");
  ground.addColorStop(0.35, "#25353a");
  ground.addColorStop(1.0, "#181d1c");
  g.fillStyle = ground;
  g.fillRect(0, 134, 512, 122);

  const eq = new THREE.CanvasTexture(c);
  eq.mapping = THREE.EquirectangularReflectionMapping;
  eq.colorSpace = THREE.SRGBColorSpace;
  const rt = pmrem.fromEquirectangular(eq);
  eq.dispose();
  pmrem.dispose();
  return rt.texture;
}

/* ---------------- 1. Glulam Nordic Spruce (Arches & Purlins) ---------------- */
export function glulamMaps(rx = 1, ry = 1): PBRMaps {
  const [c, g] = ctx2d(512, 512);
  const [bc, bg] = ctx2d(512, 512);
  const R = rng(1207);

  g.fillStyle = "#b98f5c";
  g.fillRect(0, 0, 512, 512);
  bg.fillStyle = "#808080";
  bg.fillRect(0, 0, 512, 512);

  // Lamination planks with subtle tone variation
  const lam = 64;
  for (let y = 0; y < 512; y += lam) {
    const shade = 0.92 + R() * 0.16;
    g.fillStyle = `rgb(${Math.round(188 * shade)},${Math.round(145 * shade)},${Math.round(92 * shade)})`;
    g.fillRect(0, y, 512, lam);
  }

  // Flowing timber grain fibers
  for (let i = 0; i < 480; i++) {
    const y = R() * 512;
    const dark = R() > 0.45;
    const alpha = 0.05 + R() * 0.16;
    g.strokeStyle = dark ? `rgba(92,58,28,${alpha})` : `rgba(228,188,134,${alpha * 0.85})`;
    g.lineWidth = 0.7 + R() * 2.2;
    bg.strokeStyle = dark ? `rgba(60,60,60,${alpha * 1.3})` : `rgba(185,185,185,${alpha})`;
    bg.lineWidth = g.lineWidth;

    g.beginPath();
    bg.beginPath();
    g.moveTo(-10, y);
    bg.moveTo(-10, y);
    for (let x = 0; x <= 512; x += 32) {
      const yy = y + Math.sin(x * 0.018 + i) * 2.8 + (R() - 0.5) * 1.4;
      g.lineTo(x, yy);
      bg.lineTo(x, yy);
    }
    g.stroke();
    bg.stroke();
  }

  // Crisp glue-lamination seams
  for (let y = 0; y < 512; y += lam) {
    g.fillStyle = "rgba(74,48,22,0.42)";
    g.fillRect(0, y, 512, 1.5);
    bg.fillStyle = "#303030";
    bg.fillRect(0, y, 512, 2);
  }

  // Subtle Nordic spruce knots
  for (let i = 0; i < 8; i++) {
    const x = R() * 512;
    const y = R() * 512;
    const r = 3.5 + R() * 6.5;
    const grad = g.createRadialGradient(x, y, 1, x, y, r * 2.4);
    grad.addColorStop(0, "rgba(72,44,20,0.82)");
    grad.addColorStop(0.45, "rgba(118,78,40,0.45)");
    grad.addColorStop(1, "rgba(118,78,40,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y, r * 2.3, r * 1.25, 0, 0, Math.PI * 2);
    g.fill();
  }

  return { map: makeTex(c, rx, ry, true), bumpMap: makeTex(bc, rx, ry, false) };
}

/* ---------------- 2. Acoustic Birch Ceiling Slats ---------------- */
export function acousticSlatMaps(rx = 4, ry = 10): PBRMaps {
  const [c, g] = ctx2d(512, 512);
  const [bc, bg] = ctx2d(512, 512);
  const R = rng(3011);

  g.fillStyle = "#181715"; // dark acoustic felt behind slats
  g.fillRect(0, 0, 512, 512);
  bg.fillStyle = "#151515";
  bg.fillRect(0, 0, 512, 512);

  const count = 16;
  const sw = 512 / count;
  for (let i = 0; i < count; i++) {
    const x = i * sw;
    const tone = 0.88 + R() * 0.2;
    g.fillStyle = `rgb(${Math.round(174 * tone)},${Math.round(140 * tone)},${Math.round(98 * tone)})`;
    g.fillRect(x + 3, 0, sw - 7, 512);
    bg.fillStyle = "#d8d8d8";
    bg.fillRect(x + 3, 0, sw - 7, 512);
    // warm chamfer highlight
    g.fillStyle = "rgba(235,205,165,0.22)";
    g.fillRect(x + 3, 0, 2, 512);
  }
  return { map: makeTex(c, rx, ry, true), bumpMap: makeTex(bc, rx, ry, false) };
}

/* ---------------- 3. Norwegian Tarred Board-and-Batten Cladding ---------------- */
export function claddingMaps(rx = 6, ry = 1.4): PBRMaps {
  const [c, g] = ctx2d(512, 512);
  const [bc, bg] = ctx2d(512, 512);
  const R = rng(4411);

  g.fillStyle = "#483f35";
  g.fillRect(0, 0, 512, 512);
  bg.fillStyle = "#686868";
  bg.fillRect(0, 0, 512, 512);

  const boards = 8;
  const bw = 512 / boards;
  for (let b = 0; b < boards; b++) {
    const x = b * bw;
    const tone = 0.84 + R() * 0.3;
    // rich weathered Nordic pine-tar brown/charcoal (bright enough to read grain!)
    g.fillStyle = `rgb(${Math.round(88 * tone)},${Math.round(74 * tone)},${Math.round(58 * tone)})`;
    g.fillRect(x + 2, 0, bw - 4, 512);
    bg.fillStyle = "#909090";
    bg.fillRect(x + 2, 0, bw - 4, 512);

    // raised narrow batten strip over joint
    const battenW = 14;
    g.fillStyle = `rgb(${Math.round(98 * tone)},${Math.round(82 * tone)},${Math.round(64 * tone)})`;
    g.fillRect(x + 2, 0, battenW, 512);
    bg.fillStyle = "#ececec";
    bg.fillRect(x + 2, 0, battenW, 512);

    // crisp shadow beside batten
    g.fillStyle = "rgba(12,10,8,0.82)";
    g.fillRect(x, 0, 2.5, 512);
    g.fillRect(x + 2 + battenW, 0, 3.5, 512);
    bg.fillStyle = "#202020";
    bg.fillRect(x, 0, 2.5, 512);
    bg.fillRect(x + 2 + battenW, 0, 3, 512);

    // fine vertical wood grain
    for (let i = 0; i < 32; i++) {
      const gx = x + 3 + R() * (bw - 6);
      g.strokeStyle = R() > 0.5 ? `rgba(26,20,14,${0.08 + R() * 0.16})` : `rgba(155,134,108,${0.06 + R() * 0.1})`;
      g.lineWidth = 0.7 + R() * 1.4;
      g.beginPath();
      g.moveTo(gx, 0);
      g.lineTo(gx + (R() - 0.5) * 4, 512);
      g.stroke();
    }
  }

  // Natural fjord salt-silvering streaks
  for (let i = 0; i < 16; i++) {
    const x = R() * 512;
    const y = R() * 512;
    const r = 35 + R() * 85;
    const grad = g.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, "rgba(165,158,144,0.16)");
    grad.addColorStop(1, "rgba(165,158,144,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  return { map: makeTex(c, rx, ry, true), bumpMap: makeTex(bc, rx, ry, false) };
}

/* ---------------- 4. Standing-Seam Patinated Zinc Roof ---------------- */
export function roofMaps(rx = 10, ry = 4): PBRMaps {
  const [c, g] = ctx2d(512, 512);
  const [bc, bg] = ctx2d(512, 512);
  const [rc, rg] = ctx2d(512, 512);
  const R = rng(902);

  g.fillStyle = "#545d66";
  g.fillRect(0, 0, 512, 512);
  bg.fillStyle = "#707070";
  bg.fillRect(0, 0, 512, 512);
  rg.fillStyle = "#9e9e9e";
  rg.fillRect(0, 0, 512, 512);

  const seams = 8;
  const sw = 512 / seams;
  for (let i = 0; i < seams; i++) {
    const x = i * sw;
    const tone = 0.9 + R() * 0.18;
    // weathered architectural titanium-zinc (catches sky light beautifully!)
    g.fillStyle = `rgb(${Math.round(86 * tone)},${Math.round(94 * tone)},${Math.round(102 * tone)})`;
    g.fillRect(x, 0, sw, 512);

    // subtle brushed patina streaks along panel length
    for (let s = 0; s < 16; s++) {
      const sx = x + 6 + R() * (sw - 12);
      g.strokeStyle = `rgba(175,186,196,${0.04 + R() * 0.08})`;
      g.lineWidth = 1 + R() * 2.5;
      g.beginPath();
      g.moveTo(sx, 0);
      g.lineTo(sx + (R() - 0.5) * 3, 512);
      g.stroke();
    }

    // standing seam profile (bright highlight ridge + deep shadow flank)
    g.fillStyle = "rgba(218,226,234,0.48)";
    g.fillRect(x, 0, 3, 512);
    g.fillStyle = "rgba(18,22,26,0.88)";
    g.fillRect(x + 3, 0, 4, 512);

    bg.fillStyle = "#ffffff";
    bg.fillRect(x, 0, 4, 512);
    bg.fillStyle = "#242424";
    bg.fillRect(x + 4, 0, 3, 512);

    // lower roughness on raised seams so they glint
    rg.fillStyle = "#626262";
    rg.fillRect(x, 0, 4, 512);
  }

  return {
    map: makeTex(c, rx, ry, true),
    bumpMap: makeTex(bc, rx, ry, false),
    roughnessMap: makeTex(rc, rx, ry, false),
  };
}

/* ---------------- 5. Board-Marked Architectural Concrete ---------------- */
export function concreteMaps(rx = 4, ry = 4): PBRMaps {
  const [c, g] = ctx2d(512, 512);
  const [bc, bg] = ctx2d(512, 512);
  const R = rng(771);

  g.fillStyle = "#97938a";
  g.fillRect(0, 0, 512, 512);
  bg.fillStyle = "#888888";
  bg.fillRect(0, 0, 512, 512);

  // Fine mineral aggregate
  for (let i = 0; i < 9000; i++) {
    const v = 122 + R() * 64;
    g.fillStyle = `rgba(${v},${v},${v - 5},${0.1 + R() * 0.24})`;
    g.fillRect(R() * 512, R() * 512, 1.5, 1.5);
  }

  // Horizontal formwork impressions
  for (let y = 0; y < 512; y += 64) {
    const tint = (R() - 0.5) * 14;
    g.fillStyle = `rgba(${145 + tint},${142 + tint},${134 + tint},0.22)`;
    g.fillRect(0, y, 512, 64);

    g.fillStyle = "rgba(56,54,48,0.45)";
    g.fillRect(0, y, 512, 2);
    g.fillStyle = "rgba(218,215,208,0.28)";
    g.fillRect(0, y + 2, 512, 1.5);

    bg.fillStyle = "#404040";
    bg.fillRect(0, y, 512, 2.5);
  }

  // Architectural formwork tie-rod recesses
  for (let y = 32; y < 512; y += 64) {
    for (let x = 32; x < 512; x += 128) {
      g.fillStyle = "rgba(44,42,38,0.6)";
      g.beginPath();
      g.arc(x, y, 4.5, 0, Math.PI * 2);
      g.fill();
      bg.fillStyle = "#202020";
      bg.beginPath();
      bg.arc(x, y, 5, 0, Math.PI * 2);
      bg.fill();
    }
  }

  return { map: makeTex(c, rx, ry, true), bumpMap: makeTex(bc, rx, ry, false) };
}

/* ---------------- 6. Weathered Nordic Larch Deck & Tables ---------------- */
export function deckMaps(rx = 2, ry = 4): PBRMaps {
  const [c, g] = ctx2d(512, 512);
  const [bc, bg] = ctx2d(512, 512);
  const R = rng(331);

  g.fillStyle = "#8a7254";
  g.fillRect(0, 0, 512, 512);
  bg.fillStyle = "#909090";
  bg.fillRect(0, 0, 512, 512);

  const planks = 8;
  const ph = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    const tone = 0.86 + R() * 0.26;
    g.fillStyle = `rgb(${Math.round(142 * tone)},${Math.round(118 * tone)},${Math.round(88 * tone)})`;
    g.fillRect(0, y + 1.5, 512, ph - 3);
    for (let i = 0; i < 28; i++) {
      const gy = y + 3 + R() * (ph - 6);
      g.strokeStyle = `rgba(68,48,26,${0.08 + R() * 0.16})`;
      g.lineWidth = 0.8 + R() * 1.4;
      g.beginPath();
      g.moveTo(0, gy);
      g.lineTo(512, gy + (R() - 0.5) * 4);
      g.stroke();
    }
    g.fillStyle = "rgba(18,14,10,0.88)";
    g.fillRect(0, y, 512, 2.2);
    bg.fillStyle = "#1c1c1c";
    bg.fillRect(0, y, 512, 2.5);
  }
  return { map: makeTex(c, rx, ry, true), bumpMap: makeTex(bc, rx, ry, false) };
}

/* ---------------- 7. Hardanger Granite Seawall & Boulders ---------------- */
export function graniteMaps(rx = 3, ry = 2): PBRMaps {
  const [c, g] = ctx2d(512, 512);
  const [bc, bg] = ctx2d(512, 512);
  const R = rng(8842);

  g.fillStyle = "#5b6062";
  g.fillRect(0, 0, 512, 512);
  bg.fillStyle = "#808080";
  bg.fillRect(0, 0, 512, 512);

  // Mineral striations & quartz flecks
  for (let i = 0; i < 6500; i++) {
    const v = 55 + R() * 90;
    g.fillStyle = `rgba(${v},${v + 2},${v + 4},${0.16 + R() * 0.3})`;
    g.fillRect(R() * 512, R() * 512, 2 + R() * 3, 1 + R() * 2);
  }
  // Cut granite blocks / crevices
  for (let y = 0; y < 512; y += 128) {
    g.fillStyle = "rgba(22,25,26,0.55)";
    g.fillRect(0, y, 512, 3);
    bg.fillStyle = "#222222";
    bg.fillRect(0, y, 512, 4);
    for (let k = 0; k < 3; k++) {
      const bx = ((k * 170 + (y % 256) * 0.5) % 512);
      g.fillStyle = "rgba(22,25,26,0.5)";
      g.fillRect(bx, y, 3, 128);
      bg.fillStyle = "#222222";
      bg.fillRect(bx, y, 4, 128);
    }
  }
  return { map: makeTex(c, rx, ry, true), bumpMap: makeTex(bc, rx, ry, false) };
}

/* ---------------- 8. Brushed Structural Steel ---------------- */
export function steelMaps(): PBRMaps {
  const [c, g] = ctx2d(256, 256);
  const [bc, bg] = ctx2d(256, 256);
  const R = rng(55);
  g.fillStyle = "#3a3f45";
  g.fillRect(0, 0, 256, 256);
  bg.fillStyle = "#808080";
  bg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 45 + R() * 55;
    g.fillStyle = `rgba(${v},${v + 4},${v + 8},${0.12 + R() * 0.25})`;
    g.fillRect(R() * 256, R() * 256, 1 + R() * 3, 1.5);
  }
  return { map: makeTex(c, 1, 1, true), bumpMap: makeTex(bc, 1, 1, false) };
}

/* ---------------- 9. Hardangerfjord Mossy Granite Terrain ---------------- */
export function terrainMaps(rx = 18, ry = 18): PBRMaps {
  const [c, g] = ctx2d(512, 512);
  const [bc, bg] = ctx2d(512, 512);
  const R = rng(5150);

  g.fillStyle = "#8a8d86";
  g.fillRect(0, 0, 512, 512);
  bg.fillStyle = "#808080";
  bg.fillRect(0, 0, 512, 512);

  // Layered rock strata, moss clumps, heather flecks & gravel detail
  for (let i = 0; i < 60; i++) {
    const x = R() * 512;
    const y = R() * 512;
    const r = 18 + R() * 68;
    const dark = R() > 0.45;
    const gr = g.createRadialGradient(x, y, 2, x, y, r);
    gr.addColorStop(0, dark ? "rgba(52,58,50,0.42)" : "rgba(176,180,166,0.32)");
    gr.addColorStop(1, "rgba(100,100,96,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();

    const bgr = bg.createRadialGradient(x, y, 2, x, y, r);
    bgr.addColorStop(0, dark ? "rgba(40,40,40,0.5)" : "rgba(210,210,210,0.5)");
    bgr.addColorStop(1, "rgba(128,128,128,0)");
    bg.fillStyle = bgr;
    bg.beginPath();
    bg.arc(x, y, r, 0, Math.PI * 2);
    bg.fill();
  }
  // Fine craggy rock fracture grain
  for (let i = 0; i < 9500; i++) {
    const v = 70 + R() * 110;
    g.fillStyle = `rgba(${v},${v + 4},${v - 4},${0.16 + R() * 0.25})`;
    g.fillRect(R() * 512, R() * 512, 2 + R() * 3, 1 + R() * 2);
  }
  return { map: makeTex(c, rx, ry, true), bumpMap: makeTex(bc, rx, ry, false) };
}

/* ---------------- Soft Contact Shadow ---------------- */
export function shadowTexture(): THREE.CanvasTexture {
  const [c, g] = ctx2d(128, 128);
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, "rgba(4,5,5,0.48)");
  grad.addColorStop(0.55, "rgba(4,5,5,0.22)");
  grad.addColorStop(1, "rgba(4,5,5,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
