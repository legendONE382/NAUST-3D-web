/* ============================================================
   NAUST — GLSL Library.
   Procedural Nordic atmosphere, fjord water with warm building
   reflections, skylight-ribbed concrete floor, volumetric
   god-ray shaft, and filmic ACES post-processing grade.
   ============================================================ */

export const COMMON = /* glsl */ `
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p){
  float s = 0.0; float a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 11.3; a *= 0.5; }
  return s;
}
float fbm3(vec2 p){
  float s = 0.0; float a = 0.5;
  for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.07 + 5.1; a *= 0.5; }
  return s;
}
vec3 naustFog(vec3 col, float dist, vec3 fcol, float dens){
  float f = 1.0 - exp(-pow(dist * dens, 1.75));
  return mix(col, fcol, clamp(f, 0.0, 0.94));
}
vec3 aces(vec3 x){
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
`;

/* ---------- SKY DOME: Nordic atmosphere, clouds, fjord horizons, aurora ---------- */
export const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDir = normalize(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun;
uniform vec3 uSunDir; uniform float uNight; uniform float uTime; uniform float uSunI;

${COMMON}

void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -1.0, 1.0);
  float az = atan(d.x, d.z);
  vec3 sDir = normalize(uSunDir);
  float sd = max(dot(d, sDir), 0.0);

  // Nordic sky dome gradient with warm Mie horizon scattering
  vec3 col = mix(uHorizon, uTop, pow(clamp(h * 1.35 + 0.04, 0.0, 1.0), 0.68));
  float mie = pow(sd, 5.0) * smoothstep(0.45, -0.05, h) * uSunI;
  col += uSun * mie * 0.34;

  // Stratocumulus fjord clouds lit from beneath near sunrise/sunset
  if (h > 0.008) {
    vec2 cp = d.xz / (h + 0.11);
    float cl1 = fbm(cp * 0.85 + vec2(uTime * 0.005, uTime * 0.0018));
    float cl2 = fbm(cp * 2.2 - vec2(uTime * 0.009, 0.004));
    float mask = smoothstep(0.48, 0.84, cl1 * 0.68 + cl2 * 0.42) * smoothstep(0.01, 0.18, h) * smoothstep(0.9, 0.25, h);
    vec3 cloudShadow = mix(uHorizon * 0.72, uTop * 0.9, clamp(h * 1.4, 0.0, 1.0));
    vec3 cloudLit = mix(uHorizon * 1.08, vec3(1.0), 0.25) + uSun * (0.28 + pow(sd, 6.0) * 0.65) * uSunI;
    vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(0.35, 0.78, cl2 + sd * 0.25));
    col = mix(col, cloudCol, mask * (0.58 - uNight * 0.32));
  }

  // Subtle aurora veil + crisp stars at 02:36
  if (uNight > 0.01) {
    float st = hash21(floor(d.xz / max(abs(d.y), 0.04) * 210.0));
    float stars = smoothstep(0.9968, 1.0, st) * smoothstep(0.04, 0.38, h) * uNight;
    col += vec3(0.84, 0.91, 1.0) * stars * (0.65 + 0.35 * sin(uTime * 1.8 + st * 40.0));

    // Faint Hardangerfjord aurora ribbon high in the northern sky
    float aurWave = fbm3(vec2(az * 2.4 + uTime * 0.025, h * 3.5));
    float aurBand = smoothstep(0.14, 0.36, h) * smoothstep(0.62, 0.30, h) * smoothstep(0.46, 0.78, aurWave);
    col += vec3(0.14, 0.56, 0.52) * aurBand * uNight * 0.22;

    // Moon disc + silver halo
    vec3 md = normalize(vec3(-0.38, 0.48, -0.78));
    float mdd = max(dot(d, md), 0.0);
    col += vec3(0.76, 0.84, 0.96) * (pow(mdd, 3600.0) * 5.0 + pow(mdd, 85.0) * 0.16) * uNight;
  }

  // Far atmospheric fjord range silhouettes beyond the 3D terrain
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float scale = 1.9 + fi * 1.6;
    float amp = 0.095 - fi * 0.028;
    float r = fbm(vec2(az * scale + fi * 17.3, fi * 5.2)) * amp - 0.008;
    float m = smoothstep(r + 0.003, r - 0.003, h);
    vec3 ridge = mix(uHorizon * 0.58, uHorizon * 0.38 + uTop * 0.15, fi);
    col = mix(col, ridge, m * 0.85);
  }

  // Sun disc + warm solar bloom
  float disc = pow(sd, 1600.0) * 8.0;
  float halo = pow(sd, 40.0) * 0.48 + pow(sd, 8.0) * 0.14;
  col += uSun * (disc + halo) * uSunI * smoothstep(-0.04, 0.03, h);

  // Below horizon mirror
  float wmask = smoothstep(0.0, -0.02, h);
  vec3 wcol = mix(uHorizon * 0.48, uTop * 0.24, clamp(-h * 1.8, 0.0, 1.0));
  col = mix(col, wcol, wmask);

  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------- SLIPWAY FLOOR: architectural concrete + skylight-ribbed daylight band ---------- */
export const FLOOR_VERT = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying float vDist;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 mv = viewMatrix * wp;
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

export const FLOOR_FRAG = /* glsl */ `
precision highp float;
varying vec3 vW; varying vec3 vN; varying float vDist;
uniform vec4 uSlot;      // x = centre offset, y = half width, z = softness, w = intensity
uniform vec3 uSlotCol;
uniform vec3 uSlotDir;
uniform vec3 uBase; uniform vec3 uFogCol; uniform float uFogD;
uniform vec3 uSkyTop; uniform vec3 uSkyHor;
uniform float uTime; uniform float uWet; uniform float uRig; uniform vec3 uRigCol;
uniform float uCeremony; uniform float uLantern; uniform float uPulse;

${COMMON}

void main(){
  vec2 p = vW.xz;

  // Architectural board-marked concrete slabs with expansion joints + formwork tie holes
  float board = fbm(vec2(p.x * 1.4, p.y * 0.28));
  float grain = fbm3(p * 6.5) * 0.45;
  float jointX = smoothstep(0.492, 0.5, abs(fract(p.x * 0.25) - 0.5));
  float jointZ = smoothstep(0.494, 0.5, abs(fract(p.y * 0.20) - 0.5));
  float joint = max(jointX, jointZ);
  float tie = smoothstep(0.04, 0.0, length(fract(p * 0.75) - vec2(0.5, 0.5)));

  vec3 alb = uBase * (0.82 + board * 0.30) * (1.0 - joint * 0.24) - grain * 0.055;
  alb *= 1.0 - tie * 0.16;

  // Slipway wet darkening as concrete slopes toward the fjord
  float slipWet = smoothstep(12.0, 24.5, vW.z);
  alb *= mix(1.0, 0.64, slipWet * 0.7);

  // Subtle architectural AO near walls and portal-frame column bases every 5.5m
  float inHall = smoothstep(23.0, 21.5, abs(vW.z)) * smoothstep(8.5, 7.6, abs(vW.x));
  float wallAO = mix(1.0, smoothstep(8.4, 5.2, abs(p.x)) * 0.35 + 0.65, inHall);
  float archAO = 1.0 - smoothstep(1.1, 0.2, abs(mod(vW.z + 22.0, 5.5) - 2.75)) * 0.18 * inHall;
  float ao = wallAO * archAO;

  // ---- THE RIDGE LINE: crisp architectural daylight shaft with skylight mullion shadows ----
  float bx = abs(vW.x - uSlot.x);
  float band = smoothstep(uSlot.y * 1.18, uSlot.y * 0.52, bx);
  // Subtle structural skylight transom shadow lines every 2.75m along the 40m slit
  float mullion = 1.0 - smoothstep(0.11, 0.03, abs(mod(vW.z + 22.0, 2.75) - 1.375)) * 0.36;
  float streak = 0.90 + 0.10 * fbm(vec2(vW.x * 2.4, vW.z * 0.14 + uTime * 0.04));
  band *= smoothstep(22.2, 20.5, abs(vW.z)) * mullion * streak;

  // Interactive click ripple travelling along the ridge light line
  float ripple = exp(-abs(length(vec2((vW.x - uSlot.x) * 2.2, vW.z * 0.15)) - (1.0 - uPulse) * 5.0) * 1.8) * uPulse;

  vec3 slotCol = uSlotCol * (uSlot.w + ripple * 1.3);

  // Night concert moving rig beam replaces daylight
  float rigX = sin(uTime * 0.38) * 2.4;
  float rigBand = smoothstep(1.3, 0.18, abs(vW.x - rigX)) * smoothstep(22.0, 16.0, abs(vW.z));
  float rigPulse = 0.72 + 0.28 * sin(uTime * 1.8 + vW.z * 0.18);
  vec3 rigLight = uRigCol * uRig * rigBand * 2.35 * rigPulse;

  // Warm ambient bounce from table lanterns & wall sconces at dusk/evening
  float lanGlow = smoothstep(7.5, 1.0, abs(vW.x)) * smoothstep(21.0, 15.0, abs(vW.z)) * uLantern;
  vec3 warmBounce = vec3(1.0, 0.72, 0.40) * lanGlow * 0.42;

  // Panoramic east glass-wall spill light
  float glassSpill = smoothstep(3.0, 8.0, vW.x) * smoothstep(19.0, 12.0, abs(vW.z)) * (0.28 + uSlot.w * 0.28);

  // Shallow puddles & grazing sky reflection on concrete
  float puddle = smoothstep(0.62, 0.85, fbm(p * 2.1 + 3.2)) * (0.18 + 0.82 * slipWet) * uWet;
  vec3 V = normalize(cameraPosition - vW);
  vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
  vec3 skyRef = mix(uSkyHor, uSkyTop, clamp(R.y * 1.4, 0.0, 1.0));
  float spec = pow(max(dot(R, normalize(uSlotDir)), 0.0), 260.0);
  vec3 sheen = skyRef * (0.06 + puddle * 0.58) + uSlotCol * spec * (0.7 + puddle * 2.6) * uSlot.w * 0.35;

  // Soft white ceremony petals drifting gently on the aisle
  float petal = smoothstep(0.87, 0.99, fbm(vec2(p.x * 1.6, p.y * 1.6 - uTime * 0.10))) * uCeremony * smoothstep(4.5, 0.5, abs(vW.x));
  alb = mix(alb, vec3(0.95, 0.92, 0.88), petal * 0.42);

  // Ambient interior/exterior daylight fill (never crushed black)
  vec3 amb = mix(vec3(0.28, 0.31, 0.35), uSkyHor * 0.55 + vec3(0.18), 0.5) * (0.36 + uSlot.w * 0.26);
  vec3 col = alb * ao * (amb + vec3(glassSpill * 0.55));
  col += alb * slotCol * band * (1.28 + puddle * 0.45);
  col += alb * rigLight;
  col += alb * warmBounce;
  col += sheen * (0.35 + puddle * 0.65);

  col = naustFog(col, vDist, uFogCol, uFogD);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------- THE FJORD: deep water, capillary chop, warm interior reflection & foam ---------- */
export const WATER_VERT = FLOOR_VERT;

export const WATER_FRAG = /* glsl */ `
precision highp float;
varying vec3 vW; varying vec3 vN; varying float vDist;
uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSun; uniform vec3 uSunDir;
uniform vec3 uFogCol; uniform float uFogD; uniform float uTime; uniform float uAmp;
uniform float uHallGlow; uniform float uPulse;

${COMMON}

void main(){
  vec2 p = vW.xz;
  float t = uTime * 0.36;

  // Layered fjord wave spectrum: long swell + cross chop + fine capillary shimmer
  float w1 = fbm(p * 0.055 + vec2(t * 0.45, -t * 0.30));
  float w2 = fbm(p * 0.18 - vec2(t * 0.85, t * 0.55));
  float w3 = fbm3(p * 0.72 + vec2(-t * 1.7, t * 1.25));
  float hgt = (w1 - 0.5) * 0.9 + (w2 - 0.5) * 0.35 + (w3 - 0.5) * 0.12;

  vec2 e = vec2(0.45, 0.0);
  float hx = (fbm((p + e.xy) * 0.055 + vec2(t * 0.45, -t * 0.30)) - w1) * 1.0 +
             (fbm((p + e.xy) * 0.18 - vec2(t * 0.85, t * 0.55)) - w2) * 0.55;
  float hz = (fbm((p + e.yx) * 0.055 + vec2(t * 0.45, -t * 0.30)) - w1) * 1.0 +
             (fbm((p + e.yx) * 0.18 - vec2(t * 0.85, t * 0.55)) - w2) * 0.55;

  // Interactive click ring ripple radiating across the cove water
  float distCove = length(p - vec2(0.0, 29.0));
  float clickWave = sin(distCove * 0.9 - (1.0 - uPulse) * 14.0) * exp(-distCove * 0.06) * uPulse * 0.22;

  vec3 n = normalize(vec3(-(hx * 5.2 + clickWave) * uAmp, 1.0, -(hz * 3.8 + clickWave) * uAmp));

  vec3 V = normalize(cameraPosition - vW);
  float ndv = max(dot(V, n), 0.0);
  float fres = 0.04 + 0.96 * pow(1.0 - ndv, 4.2);

  vec3 R = reflect(-V, n);
  vec3 sky = mix(uSkyHor, uSkyTop, clamp(R.y * 1.45, 0.0, 1.0));
  // Crisp sun sparkle ribbon on water ripples
  float sunSpec = pow(max(dot(R, normalize(uSunDir)), 0.0), 420.0) * 5.2 +
                  pow(max(dot(R, normalize(uSunDir)), 0.0), 28.0) * 0.32;
  sky += uSun * sunSpec;

  // Rich Hardangerfjord deep glacial blue-teal water body
  vec3 deep = mix(vec3(0.012, 0.036, 0.052), vec3(0.042, 0.095, 0.122), clamp(hgt + 0.5, 0.0, 1.0));
  vec3 col = mix(deep, sky * 0.78, clamp(0.08 + fres * 0.62, 0.0, 0.78));

  // Warm golden reflection shimmer from NAUST's illuminated glass facade & south water door!
  float glowX = exp(-pow((vW.x - 4.0) / 14.0, 2.0));
  float glowZ = smoothstep(68.0, 22.0, vW.z) * smoothstep(14.0, 23.0, vW.z);
  float shimmer = 0.55 + 0.45 * sin(vW.z * 1.6 + w2 * 10.0 - uTime * 2.2);
  col += vec3(1.0, 0.68, 0.34) * glowX * glowZ * shimmer * uHallGlow * 0.55;

  // Pier lantern reflection spot near (-13.5, 29)
  float pierD = length(p - vec2(-13.5, 30.0));
  col += vec3(1.0, 0.72, 0.38) * exp(-pierD * 0.18) * shimmer * (0.28 + uHallGlow * 0.45);

  // Subtle shoreline foam breaking against the quay & slipway edge
  float edgeZ = abs(vW.z - 25.5);
  float edgeX = max(0.0, abs(vW.x) - 14.5);
  float shoreMask = smoothstep(5.5, 0.2, edgeZ) * smoothstep(16.0, 0.0, edgeX);
  float foam = smoothstep(0.55, 0.84, w2 + w3 * 0.3) * shoreMask;
  col += vec3(0.68, 0.74, 0.78) * foam * 0.28;

  col = naustFog(col, vDist, uFogCol, uFogD);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------- THE BEAM: volumetric participating shaft with skylight god-rays ---------- */
export const BEAM_VERT = /* glsl */ `
varying vec3 vL; varying vec3 vW; varying vec3 vNrm;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vL = position;
  vNrm = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const BEAM_FRAG = /* glsl */ `
precision highp float;
varying vec3 vL; varying vec3 vW; varying vec3 vNrm;
uniform vec3 uCol; uniform float uI; uniform float uTime; uniform float uMotes;
uniform vec3 uCam;
${COMMON}
void main(){
  vec3 V = normalize(uCam - vW);
  float grazing = pow(1.0 - abs(dot(V, vNrm)), 1.45);
  float ends = smoothstep(21.5, 16.0, abs(vW.z));
  float vert = mix(0.32, 0.95, smoothstep(0.0, 12.2, vW.y));
  // Skylight mullion god-ray striations along the 40m length
  float rays = 0.72 + 0.28 * sin(vW.z * 2.28);
  float dust = fbm(vec2(vL.x * 2.8, vW.z * 0.32 + uTime * 0.09)) * 0.5 + 0.6;
  float a = grazing * ends * vert * rays * dust * uI * uMotes * 0.42;
  gl_FragColor = vec4(uCol * a, a);
}
`;

/* ---------- DUST MOTES ---------- */
export const DUST_VERT = /* glsl */ `
attribute float aSeed;
uniform float uTime; uniform vec4 uSlot; uniform float uMotes; uniform float uPx;
varying float vB;
void main(){
  vec3 p = position;
  float s = aSeed * 6.2831;
  p.x += sin(uTime * 0.11 + s) * 1.4 + sin(uTime * 0.043 + s * 2.1) * 0.8;
  p.y += cos(uTime * 0.075 + s * 1.3) * 1.0 + sin(uTime * 0.03 + s) * 0.4;
  p.z += sin(uTime * 0.09 + s * 0.7) * 1.8;
  // Interpolate beam center X from ridge (0 at y=12.6) to floor (uSlot.x at y=0)
  float frac = clamp(1.0 - p.y / 12.6, 0.0, 1.0);
  float beamX = uSlot.x * frac;
  float inBand = smoothstep(uSlot.y * 1.4 + 0.8, 0.25, abs(p.x - beamX));
  vB = inBand * (0.35 + 0.65 * fract(aSeed * 7.3)) * uMotes;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (0.7 + fract(aSeed * 3.7) * 2.1) * uPx * (46.0 / max(-mv.z, 1.0));
  if (vB < 0.005) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
}
`;

export const DUST_FRAG = /* glsl */ `
precision highp float;
varying float vB;
uniform vec3 uCol;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = 1.0 - smoothstep(0.08, 0.5, length(c));
  gl_FragColor = vec4(uCol * vB * d * 0.68, d * vB * 0.68);
}
`;

/* ---------- SOLIDS / INSTANCED CHAIRS ---------- */
export const SOLID_VERT = /* glsl */ `
varying vec3 vN; varying vec3 vP; varying float vSeed; varying float vDist;
uniform float uTime;
${COMMON}
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vP = wp.xyz;
  vSeed = hash21(position.xy * 3.7 + position.z);
  vec4 mv = viewMatrix * wp;
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

export const BUILD_VERT = /* glsl */ `
attribute float aSeed; attribute vec3 aTarget;
uniform float uBuild; uniform float uTime;
varying vec3 vN; varying vec3 vP; varying float vSeed; varying float vDist;
void main(){
  float s = aSeed;
  float d = clamp(uBuild * 1.32 - s * 0.42, 0.0, 1.0);
  float ease = d < 1.0 ? 1.0 - pow(1.0 - d, 2.8) : 1.0;
  float bounce = sin(d * 3.14159) * 0.04;
  float rest = 1.0 - smoothstep(0.6, 1.0, d);
  vec3 from = vec3(aTarget.x * 1.12, 5.5 + s * 4.5, aTarget.z);
  vec3 pos = mix(from, aTarget, ease);
  pos.y += bounce * (1.0 - d) * 5.0;
  float wob = (1.0 - ease) * rest;
  pos.x += sin(uTime * 2.4 + s * 9.0) * 0.09 * wob;
  vec3 localPos = position * smoothstep(0.0, 0.14, d);
  vec4 wp = modelMatrix * vec4(pos + localPos, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vP = wp.xyz; vSeed = s;
  vec4 mv = viewMatrix * wp;
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

export const LIT_FRAG = /* glsl */ `
precision highp float;
varying vec3 vN; varying vec3 vP; varying float vSeed; varying float vDist;
uniform vec3 uColA; uniform vec3 uColB; uniform vec3 uSlotCol; uniform vec4 uSlot;
uniform vec3 uRigCol; uniform float uRig; uniform float uLantern; uniform vec3 uSunDir;
uniform vec3 uFogCol; uniform float uFogD; uniform float uKey;
${COMMON}
void main(){
  vec3 n = normalize(vN);
  vec3 alb = mix(uColA, uColB, fract(vSeed * 5.31));
  float lx = abs(vP.x - uSlot.x);
  float band = smoothstep(uSlot.y * 1.35, uSlot.y * 0.35, lx);

  vec3 keyDir = normalize(-uSunDir);
  float kd = max(dot(n, keyDir), 0.0);
  float fill = max(dot(n, normalize(vec3(0.45, 0.65, 0.60))), 0.0);

  vec3 col = alb * (0.28 + uKey * 0.48 * kd + fill * 0.26);
  col += alb * uSlotCol * band * uSlot.w * 1.25;
  col += uRigCol * uRig * smoothstep(1.8, 0.2, lx) * 1.4;
  col += alb * vec3(1.0, 0.76, 0.45) * uLantern * 0.65;
  col = naustFog(col, vDist, uFogCol, uFogD);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------- CROWD: 560 silhouettes, breathing, swaying ---------- */
export const CROWD_VERT = /* glsl */ `
attribute vec3 aOffset; attribute float aSeed;
uniform float uTime; uniform float uOn; uniform float uBeat;
varying float vSeed; varying vec3 vP;
void main(){
  float grow = clamp(uOn * 1.6 - fract(aSeed * 13.7) * 0.6, 0.0, 1.0);
  vec3 local = position;
  local.y *= grow;
  float s = aSeed * 6.2831;
  float sway = sin(uTime * 2.2 + s) * 0.14 * uBeat + sin(uTime * 0.65 + s * 1.7) * 0.05;
  local.x += sway * local.y * 0.45;
  vec3 p = aOffset + local;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vSeed = aSeed;
  vP = p;
  gl_Position = projectionMatrix * mv;
}
`;

export const CROWD_FRAG = /* glsl */ `
precision highp float;
varying float vSeed; varying vec3 vP;
uniform vec3 uCol; uniform vec3 uSlotCol; uniform vec4 uSlot; uniform vec3 uRigCol; uniform float uRig;
void main(){
  float lx = abs(vP.x - uSlot.x);
  float rim = smoothstep(3.6, 0.25, lx);
  vec3 col = uCol * (0.55 + 0.45 * fract(vSeed * 3.1));
  col += uRigCol * rim * (0.18 + uRig * 0.42) * smoothstep(0.95, 1.52, vP.y);
  col += uSlotCol * 0.08 * smoothstep(1.1, 1.52, vP.y);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------- POST: clean filmic ACES grade + halation + subtle grain ---------- */
export const POST_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const POST_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uScene; uniform sampler2D uBloom;
uniform float uExposure; uniform vec3 uShadow; uniform vec3 uHighlight;
uniform float uSat; uniform float uContrast; uniform float uVig;
uniform float uGrain; uniform float uTime; uniform float uVel; uniform float uHalation;
uniform float uReduced; uniform float uCinema;

${COMMON}

void main(){
  vec2 uv = vUv;
  // Scroll velocity gently stretches the frame (off in reduced motion)
  float warp = uReduced > 0.5 ? 0.0 : uVel * 0.0024;
  vec2 wuv = uv;
  if (abs(warp) > 0.00001) {
    wuv += vec2(0.0, 1.0) * warp * (0.4 + 0.6 * fbm3(vec2(uv.x * 5.0, uv.y * 2.5 + uTime * 0.6)));
  }

  vec2 c = wuv - 0.5;
  float amt = uReduced > 0.5 ? 0.0 : (0.0009 + uVel * 0.0045);
  vec3 col;
  col.r = texture2D(uScene, wuv + c * amt).r;
  col.g = texture2D(uScene, wuv).g;
  col.b = texture2D(uScene, wuv - c * amt).b;

  // Skip the bloom texture taps entirely in the low-power tier.
  if (uHalation > 0.001) {
  vec3 bl = texture2D(uBloom, wuv).rgb;
  col += bl * uHalation * vec3(1.0, 0.80, 0.62);

  // Anamorphic streak: a thin horizontal blue-amber flare from the brightest
  // points (the ridge light, pendants). Strength rises in takeovers.
  vec3 streak = vec3(0.0);
  for (int i = -5; i <= 5; i++) {
    float fi = float(i);
    float k = exp(-fi * fi / 9.0);
    vec3 sc = texture2D(uBloom, wuv + vec2(fi * 0.012, 0.0)).rgb;
    streak += sc * k;
  }
  streak /= 7.2;
  col += streak * (0.12 + uCinema * 0.42) * vec3(0.55, 0.72, 1.0);
  }

  // Filmic exposure -> ACES tone mapping FIRST so shadows are NEVER crushed!
  col = aces(max(col * uExposure, 0.0));

  // Subtle architectural split-tone grading (preserves natural midtones & shadow detail)
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 shadowLift = (uShadow - 0.1) * 0.22 * (1.0 - smoothstep(0.0, 0.55, l));
  vec3 hiTint = mix(vec3(1.0), uHighlight, 0.22 * smoothstep(0.35, 1.0, l));
  col = max(col * hiTint + shadowLift, 0.0);

  // Clean saturation & gentle S-curve contrast around perceptual mid-grey
  float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l2), col, uSat);
  col = clamp((col - 0.5) * mix(1.0, uContrast, 0.55) + 0.5, 0.0, 1.0);

  // Subtle edge vignette; tightens during takeovers to focus the frame
  float vig = 1.0 - (uVig + uCinema * 0.22) * dot(c, c) * 1.15;
  col *= clamp(vig, 0.0, 1.0);

  // Fine Kodak-like optical grain
  float g = hash21(gl_FragCoord.xy + vec2(uTime * 47.0, uTime * 29.0)) - 0.5;
  col += g * uGrain * (0.4 + 0.6 * (1.0 - l2));

  // Linear -> sRGB
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  gl_FragColor = vec4(col, 1.0);
}
`;

export const BLUR_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex; uniform vec2 uDir; uniform vec3 uThresh;
void main(){
  vec3 s = vec3(0.0);
  float w = 0.0;
  for (int i = -6; i <= 6; i++) {
    float fi = float(i);
    float k = exp(-fi * fi / 12.0);
    vec3 c = texture2D(uTex, vUv + uDir * fi).rgb;
    s += max(c - uThresh, vec3(0.0)) * k;
    w += k;
  }
  gl_FragColor = vec4(s / w, 1.0);
}
`;
