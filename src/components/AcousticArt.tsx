import { useRef, useState } from "react";
import type { NaustAudio } from "../lib/audio";
import { getState, motion, track } from "../lib/store";
import { CinemaBars, KeepScrolling, setStyle, useScrub, range } from "./cinema";

/* ============================================================
   THE ROOF IS THE INSTRUMENT — takeover inside the real vault.
   Pinned. The 3D camera rises into the roof. Sound is shown as a
   pulse of light travelling along the nine glulam frames from the
   stage to the water door; the time it takes to fade is the decay.
   Tap or drag anywhere to strike the room; choose a source to change
   the note, the speed and the colour of the pulse.
   ============================================================ */

type VoiceId = "cello" | "choir" | "piano" | "sub" | "rain";

const VOICES: { id: VoiceId; label: string; freq: string; rt60: string; chord: number[]; speed: number; rgb: [number, number, number]; note: number }[] = [
  { id: "cello", label: "Cello", freq: "110 Hz · A2", rt60: "1.72 s", chord: [0, 7, 12, 16], speed: 9.5, rgb: [236, 178, 102], note: 0 },
  { id: "choir", label: "Choir", freq: "246 Hz · B3", rt60: "2.15 s", chord: [0, 4, 7, 11, 14], speed: 7.2, rgb: [244, 224, 186], note: 2 },
  { id: "piano", label: "Piano", freq: "196 Hz · G3", rt60: "1.58 s", chord: [0, 7, 14, 19, 23], speed: 11.5, rgb: [217, 160, 91], note: 4 },
  { id: "sub", label: "Sub", freq: "44 Hz · F1", rt60: "1.34 s", chord: [0, 7, 12], speed: 5.5, rgb: [108, 176, 196], note: 6 },
  { id: "rain", label: "Ridge rain", freq: "Broadband", rt60: "0.95 s", chord: [0, 5, 10, 14], speed: 14, rgb: [134, 194, 206], note: 1 },
];

interface Strike {
  head: number; // −1..1: −1 = stage end, +1 = water door end
  power: number; // 0..1
  speed: number;
  from: number; // start position (−1 or +1), pulses travel away from the strike point
  dir: 1 | -1;
  life: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export default function AcousticArt({ audio }: { audio: NaustAudio }) {
  const [voice, setVoice] = useState<VoiceId>("cello");
  const [strikes, setStrikes] = useState(0);
  const sec = useRef<HTMLElement>(null);
  const topBar = useRef<HTMLDivElement>(null);
  const botBar = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const meterNo = useRef<HTMLSpanElement>(null);
  const live = useRef({ voice: VOICES[0], strikes: [] as Strike[], auto: 0, fired: false, level: 0 });
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const lastStrike = useRef(-Infinity);
  live.current.voice = VOICES.find((v) => v.id === voice) ?? VOICES[0];

  const strike = (at: number /* −1..1 along the hall */, power = 1) => {
    if (performance.now() - lastStrike.current < 120) return;
    lastStrike.current = performance.now();
    const v = live.current.voice;
    live.current.strikes.push({ head: at, power, speed: v.speed, from: at, dir: at > 0 ? -1 : 1, life: 1 });
    if (live.current.strikes.length > 6) live.current.strikes.shift();
    audio.note(v.note + Math.round(at * 2), 0.9 * power);
    audio.impact(undefined, 0.25 * power);
    live.current.level = Math.min(1, live.current.level + 0.45 * power);
    setStrikes((c) => c + 1);
  };

  useScrub(sec, (p, dt, C) => {
    const S = live.current;
    if (p < 0) {
      C.active = 0;
      C.camWeight = 0;
      C.cam = null;
      C.structure = 0;
      S.strikes.length = 0;
      S.fired = false;
      return;
    }

    // engage → rise into the roof → hold (interactive) → release
    const engage = range(0.0, 0.1, p);
    const release = 1 - range(0.9, 1.0, p);
    const active = engage * release;
    const rise = range(0.08, 0.42, p);

    // camera: from nave eye-level up to the apex, looking down the ridge toward the stage
    const portrait = motion.viewportWidth / motion.viewportHeight < 0.8;
    const camP: [number, number, number] = lerp3([0.6, 2.0, 16.5], portrait ? [0.0, 8.2, 15.5] : [0.0, 9.4, 9.5], rise);
    const camT: [number, number, number] = lerp3([0, 3.2, -16], [0, 6.2, -21], rise);
    C.active = active;
    C.cam = { p: camP, t: camT, fov: lerp(46, portrait ? 66 : 58, rise) };
    C.camWeight = active;
    C.slotX = lerp(1.5, -3.8, rise);
    C.slotW = 0.5;
    // cold moonlight through the ridge: enough to read the birch, not enough to flatten it
    C.key = lerp(0.3, 0.22, rise);
    C.temp = [0.5, 0.64, 0.95];
    C.night = 0.82;
    C.lantern = 0.1;
    C.layout = "empty";
    C.furnish = 0;
    C.crowd = 0;
    C.rig = 0;

    // advance pulses. The strongest live pulse drives the roof light.
    let best: Strike | null = null;
    for (let i = S.strikes.length - 1; i >= 0; i--) {
      const s = S.strikes[i];
      s.head += (s.dir * s.speed * dt) / 44;
      s.life -= dt / 3.2;
      if (s.life <= 0 || s.head < -1.05 || s.head > 1.05) {
        S.strikes.splice(i, 1);
        continue;
      }
      if (!best || s.life > best.life) best = s;
    }
    C.structure = best ? (best.head + 1) * 0.5 : 0;

    // the section's own arrival: one strike from the stage end, once
    if (getState().motionOn && !S.fired && rise > 0.55) {
      S.fired = true;
      strike(-1, 0.8);
      audio.swell(1.2, 0.5);
      track("acoustics_arrive");
    }
    // ambient: quiet pulses from alternating ends while held
    if (getState().motionOn && rise >= 1 && release > 0.5) {
      S.auto += dt;
      if (S.auto > 3.4) {
        S.auto = 0;
        strike(Math.random() > 0.5 ? -1 : 1, 0.35);
      }
    }

    // level meter
    S.level *= Math.pow(0.35, dt);
    const lvl = Math.max(S.level, best ? best.life * best.power * 0.6 : 0);
    setStyle(meter.current, "transform", `scaleX(${lvl.toFixed(3)})`);
    setStyle(meterNo.current, "textContent", `${Math.round(32 + lvl * 58)} dB`);

    // UI
    const land = range(0.3, 0.46, p) * release;
    setStyle(panel.current, "opacity", land.toFixed(3));
    setStyle(panel.current, "transform", `translate3d(0, ${((1 - land) * 28).toFixed(1)}px, 0)`);
    setStyle(panel.current, "pointerEvents", land > 0.5 ? "auto" : "none");
    const barH = active * Math.min(motion.viewportHeight * 0.085, 76);
    setStyle(topBar.current, "height", `${barH.toFixed(1)}px`);
    setStyle(botBar.current, "height", `${barH.toFixed(1)}px`);
    setStyle(cue.current, "opacity", (range(0.5, 0.6, p) * (1 - range(0.78, 0.88, p))).toFixed(3));
    // apex marker: a hairline that brightens with the pulse
    const glow = best ? best.life * 0.9 : 0.18;
    setStyle(head.current, "opacity", (rise * release * (0.35 + glow)).toFixed(3));
  });

  const onPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest("button, a, input, select")) return;
    // horizontal position maps to where along the hall the sound starts
    const r = e.currentTarget.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    strike(nx * 2 - 1, 1);
    track("acoustic_strike", { voice });
  };

  const pick = (id: VoiceId) => {
    setVoice(id);
    const v = VOICES.find((x) => x.id === id)!;
    live.current.voice = v;
    live.current.strikes.push({ head: -1, power: 1, speed: v.speed, from: -1, dir: 1, life: 1 });
    audio.note(v.note, 0.9);
    track("acoustic_voice", { voice: id });
  };

  const active = VOICES.find((v) => v.id === voice) ?? VOICES[0];

  return (
    <section ref={sec} id="acoustics" aria-labelledby="acoustics-title" className="relative z-30" style={{ height: "calc(var(--scene-vh, 1svh) * 460)" }}>
      <div
        className="scene-frame sticky top-0 h-[100dvh] min-h-[100svh] max-h-[100dvh] w-full cursor-crosshair touch-pan-y overflow-hidden"
        style={{ touchAction: "pan-y pinch-zoom" }}
        onPointerDown={(e) => {
          if ((e.target as Element).closest("button, a, input, select")) return;
          gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          if (e.pointerType !== "touch" && e.button === 0) onPointer(e);
        }}
        onPointerMove={(e) => {
          const g = gesture.current;
          if (e.pointerType === "touch") {
            if (g && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8) gesture.current = null;
          } else if (e.buttons === 1) onPointer(e);
        }}
        onPointerUp={(e) => {
          const g = gesture.current;
          if (e.pointerType === "touch" && g?.id === e.pointerId && !motion.isScrolling) onPointer(e);
          gesture.current = null;
        }}
        onPointerCancel={() => { gesture.current = null; }}
      >
        {/* scrims */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-ink/85 via-ink/30 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-t from-ink via-ink/70 to-transparent sm:h-[48%]" />

        {/* title */}
        <div className="takeover-heading absolute top-[11vh] left-6 right-6 sm:left-12 sm:top-[12vh]">
          <p className="mono mb-3 text-[0.62rem] tracking-[0.32em] text-amber-2 sm:text-[0.66rem]">ACOUSTIC VAULT · 12.6 M APEX</p>
          <h2 id="acoustics-title" className="font-display max-w-[11ch] leading-[0.92] tracking-[-0.02em] text-bone" style={{ fontSize: "clamp(2.2rem, 11vw, 5.5rem)" }}>
            The roof is the instrument.
          </h2>
          <p className="mt-4 max-w-[40ch] text-[0.95rem] leading-[1.6] text-bone sm:text-[1.02rem]" style={{ textShadow: "0 1px 14px rgba(10,12,11,0.9)" }}>
            Strike the room. Light runs the length of the nine frames, stage to water door, and fades with the decay.
          </p>
        </div>

        {/* apex hairline marker (brightens with each pulse) */}
        <div ref={head} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-px" style={{ opacity: 0, background: "linear-gradient(90deg, transparent, rgba(240,201,140,0.8), transparent)" }} />

        {/* instrument */}
        <div ref={panel} className="takeover-controls absolute inset-x-0 bottom-0 px-6 pb-[4.25rem] sm:px-12 sm:pb-[4.75rem]" style={{ opacity: 0 }}>
          <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[1fr_auto] lg:items-end lg:gap-10">
            <div>
              <p className="mono mb-2 text-[0.62rem] tracking-[0.24em] text-bone-2">SOURCE · TAP OR DRAG THE HALL</p>
              <div className="flex flex-wrap gap-1.5">
                {VOICES.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={voice === v.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      pick(v.id);
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className={`tap border px-3.5 py-2 text-[0.8rem] transition-colors ${voice === v.id ? "border-amber text-amber-2" : "border-bone-2/30 text-bone hover:border-bone"}`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-5 sm:gap-7">
              <div>
                <dt className="mono text-[0.56rem] tracking-[0.16em] text-bone-2/70">FUNDAMENTAL</dt>
                <dd className="mono mt-0.5 text-[0.82rem] text-bone">{active.freq}</dd>
              </div>
              <div>
                <dt className="mono text-[0.56rem] tracking-[0.16em] text-bone-2/70">DECAY RT60</dt>
                <dd className="mono mt-0.5 text-[0.82rem] text-amber-2">{active.rt60}</dd>
              </div>
              <div>
                <dt className="mono text-[0.56rem] tracking-[0.16em] text-bone-2/70">STRIKES</dt>
                <dd className="mono mt-0.5 text-[0.82rem] text-bone">{strikes}</dd>
              </div>
              <div className="col-span-3">
                <div className="mb-1 flex items-baseline justify-between">
                  <dt className="mono text-[0.56rem] tracking-[0.16em] text-bone-2/70">ROOM LEVEL</dt>
                  <dd className="mono text-[0.62rem] text-bone-2">
                    <span ref={meterNo}>32 dB</span>
                  </dd>
                </div>
                <div className="h-px w-full bg-bone-2/25">
                  <span ref={meter} className="block h-px origin-left bg-amber-2" style={{ transform: "scaleX(0)" }} />
                </div>
              </div>
            </dl>
          </div>
        </div>

        <KeepScrolling cueRef={cue} />
        <CinemaBars topRef={topBar} botRef={botBar} />
      </div>
    </section>
  );
}
