import { useRef, useState } from "react";
import type { NaustAudio } from "../lib/audio";
import { motion, track } from "../lib/store";
import { CinemaBars, KeepScrolling, setStyle, useScrub } from "./cinema";

/* ============================================================
   COMPOSE YOUR HOUR — full-viewport takeover.
   The section pins. Two door panels part along the ridge seam and
   the real 3D hall is revealed behind. Hour, season and layout drive
   the actual sun, lanterns, furniture and crowd in the scene.
   ============================================================ */

type Season = "solstice" | "equinox" | "winter";
type Layout = "ceremony" | "banquet" | "concert" | "empty";

const SEASONS: { id: Season; label: string; maxEl: number; dayStart: number; dayEnd: number; note: string }[] = [
  { id: "solstice", label: "June", maxEl: 53, dayStart: 4.5, dayEnd: 22.8, note: "18 hours of light · centre at 13:40" },
  { id: "equinox", label: "October", maxEl: 26, dayStart: 7.2, dayEnd: 18.6, note: "Long amber shafts into the rafters" },
  { id: "winter", label: "January", maxEl: 10, dayStart: 9.4, dayEnd: 15.6, note: "Horizontal copper sun · lanterns from 15:30" },
];

const LAYOUTS: { id: Layout; label: string; count: string }[] = [
  { id: "ceremony", label: "Ceremony", count: "214 seated" },
  { id: "banquet", label: "Long tables", count: "320 seated" },
  { id: "concert", label: "Concert", count: "800 standing" },
  { id: "empty", label: "Open hall", count: "1,240 m²" },
];

const HOUR_MIN = 5;
const HOUR_MAX = 23;

export function fmtHour(h: number) {
  const hh = Math.floor(h) % 24;
  const mm = Math.round((h - Math.floor(h)) * 60) % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function solarState(hour: number, season: Season) {
  const S = SEASONS.find((x) => x.id === season)!;
  const noon = 13.67;
  const halfDay = (S.dayEnd - S.dayStart) * 0.5;
  const norm = (hour - noon) / Math.max(1, halfDay);
  const dayFrac = Math.cos(Math.min(1, Math.abs(norm)) * Math.PI * 0.5);
  const isNight = Math.abs(norm) >= 0.98;
  const altitude = isNight ? -8 : Math.max(1.5, dayFrac * S.maxEl);
  const slotX = Math.max(-7.4, Math.min(7.4, -norm * 7.6));
  const width = isNight ? 1.1 : Math.min(4.2, 0.84 / Math.sin(Math.max(0.22, (altitude * Math.PI) / 180)));
  const kelvin = isNight ? 6800 : Math.round(2300 + Math.pow(Math.max(0, altitude / 53), 0.65) * 3300);
  const warm = 1 - Math.min(1, altitude / 42);
  const rgb: [number, number, number] = isNight
    ? [135, 178, 255]
    : [255, Math.round(244 - warm * 68), Math.round(226 - warm * 124)];
  const dusk = isNight ? 1 : Math.max(0, 1 - altitude / 14);
  return { altitude, slotX, width, kelvin, isNight, rgb, norm, dusk };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const range = (a: number, b: number, x: number) => smooth(clamp01((x - a) / (b - a)));

export default function ComposeHour({ audio }: { audio: NaustAudio }) {
  const [hour, setHour] = useState(17.73);
  const [season, setSeason] = useState<Season>("solstice");
  const [layout, setLayout] = useState<Layout>("banquet");
  const sectionRef = useRef<HTMLElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const seamRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const topBar = useRef<HTMLDivElement>(null);
  const botBar = useRef<HTMLDivElement>(null);
  const fired = useRef(false);
  const live = useRef({ hour, season, layout });
  live.current = { hour, season, layout };

  const sol = solarState(hour, season);
  const seasonInfo = SEASONS.find((s) => s.id === season)!;

  /* ---- scroll-driven choreography + 3D state (no React in the loop) ---- */
  useScrub(sectionRef, (prog, _dt, C) => {
    if (prog < 0) {
      // left the screen: release camera override so other sections can drive
      C.active = 0;
      C.camWeight = 0;
      C.cam = null;
      return;
    }

    // 1. Doors part along the seam.     2. Content lands.     3. Doors close as we leave.
    const open = range(0.03, 0.3, prog) * (1 - range(0.9, 0.995, prog));
    const land = range(0.2, 0.42, prog) * (1 - range(0.88, 0.96, prog));
    const cue = range(0.36, 0.5, prog) * (1 - range(0.8, 0.9, prog));

    setStyle(leftRef.current, "transform", `translate3d(${(-open * 100).toFixed(2)}%, 0, 0)`);
    setStyle(rightRef.current, "transform", `translate3d(${(open * 100).toFixed(2)}%, 0, 0)`);
    const barH = open * Math.min(motion.viewportHeight * 0.085, 76);
    setStyle(topBar.current, "height", `${barH.toFixed(1)}px`);
    setStyle(botBar.current, "height", `${barH.toFixed(1)}px`);
    if (!fired.current && open > 0.02) {
      fired.current = true;
      audio.swell(1.8, 0.8);
      track("compose_arrive");
    }
    if (open <= 0.001) fired.current = false;
    if (seamRef.current) {
      seamRef.current.style.opacity = (1 - range(0.2, 0.34, prog) + range(0.9, 0.99, prog)).toFixed(3);
      seamRef.current.style.transform = `scaleY(${(0.2 + 0.8 * range(0, 0.08, prog)).toFixed(3)})`;
    }
    if (headRef.current) {
      headRef.current.style.opacity = land.toFixed(3);
      headRef.current.style.transform = `translate3d(0, ${((1 - land) * 24).toFixed(1)}px, 0)`;
    }
    if (panelRef.current) {
      panelRef.current.style.opacity = land.toFixed(3);
      panelRef.current.style.transform = `translate3d(0, ${((1 - land) * 32).toFixed(1)}px, 0)`;
      panelRef.current.style.pointerEvents = land > 0.5 ? "auto" : "none";
    }
    if (cueRef.current) cueRef.current.style.opacity = cue.toFixed(3);

    // 3D takeover state
    const { hour: h, season: s, layout: l } = live.current;
    const st = solarState(h, s);
    C.active = open;
    C.cam = null;
    C.camWeight = 0;
    C.slotX = st.slotX;
    C.slotW = st.width * 0.5;
    C.key = st.isNight ? 0.1 : 0.5 + (st.altitude / 53) * 1.1;
    C.temp = [st.rgb[0] / 255, st.rgb[1] / 255, st.rgb[2] / 255];
    C.night = st.isNight ? 1 : st.dusk * 0.55;
    C.lantern = l === "concert" ? 0.2 : Math.max(l === "banquet" ? 0.35 : 0.1, st.dusk);
    C.layout = l;
    C.furnish = -1;
    C.crowd = -1;
    C.rig = -1;
    C.structure = 0;
  });

  const hourPct = ((hour - HOUR_MIN) / (HOUR_MAX - HOUR_MIN)) * 100;

  return (
    <section
      ref={sectionRef}
      id="compose"
      aria-labelledby="compose-title"
      className="relative z-30"
      style={{ height: "calc(var(--scene-vh, 1svh) * 360)" }}
    >
      <div className="scene-frame sticky top-0 h-[100dvh] min-h-[100svh] max-h-[100dvh] w-full overflow-hidden">
        {/* Readability scrims only where text sits. The hall stays visible. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-ink/80 via-ink/30 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-ink via-ink/78 to-transparent sm:h-[54%] sm:via-ink/70" />

        {/* Headline — lands after the doors part */}
        <div ref={headRef} className="takeover-heading absolute top-[12vh] left-6 right-6 sm:left-12 sm:top-[13vh]" style={{ opacity: 0 }}>
          <p className="mono mb-3 text-[0.62rem] tracking-[0.32em] text-amber-2 sm:text-[0.66rem]">STEP INSIDE · COMPOSE YOUR HOUR</p>
          <h2
            id="compose-title"
            className="font-display max-w-[12ch] leading-[0.9] tracking-[-0.02em] text-bone"
            style={{ fontSize: "clamp(2.2rem, 10.5vw, 5.5rem)", textShadow: "0 2px 30px rgba(10,12,11,0.9)" }}
          >
            The hall at {fmtHour(hour)}.
          </h2>
          <p className="mt-3 max-w-[40ch] text-[0.92rem] leading-[1.55] text-bone sm:mt-4 sm:text-[1.05rem]" style={{ textShadow: "0 1px 18px rgba(10,12,11,0.9)" }}>
            Drag the day. Choose a month and a room. Everything you see is the real building responding.
          </p>
        </div>

        {/* Live readout — right, quiet */}
        <div className="pointer-events-none absolute top-[13vh] right-6 hidden flex-col items-end gap-1.5 text-right sm:right-12 md:flex" aria-live="polite">
          {[
            ["ALTITUDE", sol.isNight ? "BELOW HORIZON" : `${sol.altitude.toFixed(1)}°`],
            ["BAND", `${sol.width.toFixed(2)} m`],
            ["FLOOR AXIS", `${sol.slotX >= 0 ? "+" : ""}${sol.slotX.toFixed(1)} m`],
            ["COLOUR", `${sol.kelvin} K`],
          ].map(([k, v]) => (
            <p key={k} className="mono text-[0.66rem] tracking-[0.18em] text-bone-2" style={{ textShadow: "0 1px 6px rgba(10,12,11,1), 0 0 18px rgba(10,12,11,0.95)" }}>
              <span className="text-bone-2/70">{k} · </span>
              <span className="text-bone">{v}</span>
            </p>
          ))}
        </div>

        {/* Instrument — bottom */}
        <div ref={panelRef} className="takeover-controls absolute inset-x-0 bottom-0 px-6 pb-[4.25rem] sm:px-12 sm:pb-[4.75rem]" style={{ opacity: 0, textShadow: "0 1px 14px rgba(10,12,11,0.9)" }}>
          <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[1.4fr_1fr_1fr] lg:items-end lg:gap-10">
            {/* Hour rail */}
            <div>
              <div className="mb-3 flex items-baseline justify-between">
                <label htmlFor="compose-hour" className="mono text-[0.62rem] tracking-[0.24em] text-bone-2">
                  THE DAY · DRAG
                </label>
                <span className="mono hidden text-[0.62rem] tracking-[0.18em] text-bone-2 sm:inline">{seasonInfo.note.toUpperCase()}</span>
              </div>
              <div
                className="hour-rail relative h-12 cursor-ew-resize select-none focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-amber-2"
              >
                {/* track + ticks */}
                <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-bone-2/30" />
                {Array.from({ length: 19 }, (_, i) => {
                  const h = HOUR_MIN + i;
                  const major = h % 3 === 0;
                  return (
                    <span
                      key={h}
                      className="absolute top-1/2 w-px -translate-y-1/2 bg-bone-2/50"
                      style={{ left: `${((h - HOUR_MIN) / (HOUR_MAX - HOUR_MIN)) * 100}%`, height: major ? 10 : 5 }}
                    />
                  );
                })}
                {/* lit portion: the day */}
                <div
                  className="absolute top-1/2 h-px -translate-y-1/2"
                  style={{
                    left: `${((seasonInfo.dayStart - HOUR_MIN) / (HOUR_MAX - HOUR_MIN)) * 100}%`,
                    width: `${((seasonInfo.dayEnd - seasonInfo.dayStart) / (HOUR_MAX - HOUR_MIN)) * 100}%`,
                    background: `rgb(${sol.rgb.join(",")})`,
                    opacity: 0.75,
                  }}
                />
                {/* sun marker */}
                <div
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 tap"
                  style={{ left: `${hourPct}%` }}
                >
                  <div
                    className="h-6 w-6 rounded-full"
                    style={{
                      background: `rgb(${sol.rgb.join(",")})`,
                      boxShadow: `0 0 18px 4px rgba(${sol.rgb.join(",")},${sol.isNight ? 0.25 : 0.55})`,
                    }}
                  />
                  <span className="font-display absolute top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[1.25rem] leading-none text-bone">
                    {fmtHour(hour)}
                  </span>
                </div>
                <input
                  id="compose-hour"
                  type="range"
                  min={HOUR_MIN}
                  max={HOUR_MAX}
                  step={0.05}
                  value={hour}
                  onChange={(e) => setHour(Number(e.target.value))}
                  className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
                  aria-valuetext={fmtHour(hour)}
                />
              </div>
              <div className="mt-6 flex flex-wrap justify-between gap-1 text-[0.55rem]">
                {["05:00", "08:00", "11:00", "14:00", "17:00", "20:00", "23:00"].map((t) => (
                  <span key={t} className="mono tracking-[0.14em] text-bone-2/70 whitespace-nowrap">
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Season */}
            <fieldset>
              <legend className="mono mb-3 text-[0.62rem] tracking-[0.24em] text-bone-2">MONTH AT 60.4°N</legend>
              <div className="flex flex-wrap gap-1.5">
                {SEASONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={season === s.id}
                    onClick={() => {
                      setSeason(s.id);
                      audio.ui("tick");
                      track("compose_season", { season: s.id });
                    }}
                    className={`tap flex flex-1 min-w-[90px] items-baseline justify-between border px-3.5 py-2.5 text-left transition-colors ${
                      season === s.id ? "border-amber text-amber-2" : "border-bone-2/30 text-bone hover:border-bone"
                    }`}
                  >
                    <span className="text-[0.9rem]">{s.label}</span>
                    <span className="mono hidden text-[0.58rem] opacity-70 sm:inline">{s.maxEl}°</span>
                  </button>
                ))}
              </div>
            </fieldset>

            {/* Layout */}
            <fieldset>
              <legend className="mono mb-3 text-[0.62rem] tracking-[0.24em] text-bone-2">THE ROOM</legend>
              <div className="grid grid-cols-2 gap-1.5">
                {LAYOUTS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={layout === l.id}
                    onClick={() => {
                      setLayout(l.id);
                      audio.pluck(0.45, l.id === "concert" ? [0, 7, 12, 19] : [0, 4, 7]);
                      track("compose_layout", { layout: l.id });
                    }}
                    className={`tap flex flex-col justify-center border px-3 py-2 text-left transition-colors ${
                      layout === l.id ? "border-amber text-amber-2" : "border-bone-2/30 text-bone hover:border-bone"
                    }`}
                  >
                    <span className="text-[0.88rem] leading-tight">{l.label}</span>
                    <span className="mono mt-0.5 text-[0.56rem] opacity-70">{l.count}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </div>

        <KeepScrolling cueRef={cueRef} />
        <CinemaBars topRef={topBar} botRef={botBar} />

        {/* The doors. Opaque panels that part along the ridge seam. */}
        <div ref={leftRef} className="absolute inset-y-0 left-0 w-1/2 bg-ink will-change-transform" />
        <div ref={rightRef} className="absolute inset-y-0 right-0 w-1/2 bg-ink will-change-transform" />
        <div
          ref={seamRef}
          className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2 origin-top"
          style={{
            background: "linear-gradient(to bottom, transparent, #f0c98c 18%, #fff6e2 50%, #f0c98c 82%, transparent)",
            boxShadow: "0 0 24px 2px rgba(240,201,140,0.55)",
          }}
        />
      </div>
    </section>
  );
}
