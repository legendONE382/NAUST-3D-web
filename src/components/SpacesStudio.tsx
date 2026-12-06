import { useRef, useState } from "react";
import { CatmullRomCurve3, Vector3 } from "three";
import { scrollToPosition, type NaustInput } from "../lib/input";
import type { NaustAudio } from "../lib/audio";
import { motion, track } from "../lib/store";
import { CinemaBars, KeepScrolling, setStyle, useScrub, range, clamp01 } from "./cinema";

/* ============================================================
   THE ROOMS — a dolly through the real hall.
   Pinned takeover. Scroll drives the 3D camera down the nave,
   passing each of the nine glulam portal frames. Every ~2 frames a
   room caption lands with a clip reveal and the light shifts to
   that room's hour. The ridge beam is the through-line.
   ============================================================ */

interface SpaceItem {
  id: "hall" | "slipway" | "quay" | "kitchen";
  n: string;
  name: string;
  area: string;
  tagline: string;
  body: string;
  specs: string[];
  /** camera stop (world space) and the hour it is shown at */
  cam: { p: [number, number, number]; t: [number, number, number]; fov: number };
  slotX: number;
  slotW: number;
  key: number;
  temp: [number, number, number];
  night: number;
  lantern: number;
}

const SPACES: SpaceItem[] = [
  {
    id: "hall",
    n: "01",
    name: "The Main Hall",
    area: "1,240 m² · 16 × 44 m",
    tagline: "Nine portal frames, zero columns, forty metres of open ridge.",
    body: "Sixteen metres of uninterrupted span under laminated Norwegian spruce. No pillar in a sightline or a photograph. The ridge above is open for forty metres, so the sun writes one line across the floor every day.",
    specs: ["16 m clear span", "12.6 m apex", "800 standing · 320 seated", "35 m panoramic glass"],
    cam: { p: [0, 1.7, 19.5], t: [0, 4.6, -20], fov: 46 },
    slotX: 2.6,
    slotW: 1.5,
    key: 1.35,
    temp: [1, 0.86, 0.66],
    night: 0,
    lantern: 0.15,
  },
  {
    id: "slipway",
    n: "02",
    name: "The Concrete Slipway",
    area: "214 seated · Heated 21 °C",
    tagline: "Board-marked concrete that still slopes straight into the water.",
    body: "Poured against rough spruce formwork and left honest. Ceremonies gather along its axis as the ridge light crosses dead centre. At 02:30 the water doors stay pinned wide and guests drift down to the tide line.",
    specs: ["Hydronic heated slab", "Original slipway slope", "5.6 m pivot water doors", "Direct tide access"],
    cam: { p: [-2.2, 1.15, 13.5], t: [1.2, 2.2, -12], fov: 44 },
    slotX: -2.4,
    slotW: 1.9,
    key: 1.25,
    temp: [1, 0.76, 0.5],
    night: 0.1,
    lantern: 0.4,
  },
  {
    id: "quay",
    n: "03",
    name: "The Fjord Quay & Pier",
    area: "Granite terrace · 16 m timber pier",
    tagline: "Cut Hardanger granite, brass bollards, a wooden faering on the swell.",
    body: "Step off a twelve-metre launch onto weathered larch, or arrive by road through the birch headland. Low warm bollards line the promenade without polluting the night sky.",
    specs: ["12 m boat berth", "Granite seawall", "East boardwalk", "74 min from Bergen"],
    cam: { p: [14.5, 2.4, 27], t: [-3, 3.4, 6], fov: 48 },
    slotX: -6.2,
    slotW: 1.4,
    key: 0.35,
    temp: [0.7, 0.8, 1],
    night: 0.75,
    lantern: 0.7,
  },
  {
    id: "kitchen",
    n: "04",
    name: "North Kitchen & Craft Bar",
    area: "40 km sourcing radius · 9.6 m slate bar",
    tagline: "A chef's pass behind the stage wall. Service never crosses the room.",
    body: "Six servers plate forty metres of table from a stainless pass hidden behind the north acoustic wall. Along the west wall, backlit shelves anchor the craft bar until 01:00.",
    specs: ["Full commercial pass", "Ingredients within 40 km", "9.6 m slate bar", "Crew of six"],
    cam: { p: [4.8, 2.6, -6.5], t: [-6.4, 2.2, 4.5], fov: 50 },
    slotX: -5.4,
    slotW: 1.2,
    key: 0.55,
    temp: [1, 0.64, 0.36],
    night: 0.45,
    lantern: 1,
  },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

// Exterior transitions go through the open south door, never through the side wall.
const cameraPaths = [
  [SPACES[0].cam.p, SPACES[1].cam.p],
  [SPACES[1].cam.p, [0, 1.9, 18], [0, 2.4, 25], [3, 2.4, 30], [10, 2.4, 30], SPACES[2].cam.p],
  [SPACES[2].cam.p, [12, 2.4, 31], [0, 2.4, 28], [0, 2.5, 19], SPACES[3].cam.p],
].map((points) => new CatmullRomCurve3(points.map((p) => new Vector3(p[0], p[1], p[2])), false, "centripetal"));

export default function SpacesStudio({ audio, input }: { audio: NaustAudio; input: NaustInput }) {
  const [selected, setSelected] = useState<SpaceItem["id"]>("hall");
  const sec = useRef<HTMLElement>(null);
  const topBar = useRef<HTMLDivElement>(null);
  const botBar = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const caps = useRef<(HTMLDivElement | null)[]>([]);
  const railFill = useRef<HTMLSpanElement>(null);
  const railDots = useRef<(HTMLSpanElement | null)[]>([]);
  const live = useRef({ fired: -1, left: false });

  useScrub(sec, (p, dt, C) => {
    if (p < 0) {
      C.active = 0;
      C.camWeight = 0;
      C.cam = null;
      live.current.fired = -1;
      return;
    }

    // engage → dolly → hold → release
    const engage = range(0.0, 0.1, p);
    const release = 1 - range(0.93, 1.0, p);
    const active = engage * release;
    const dolly = clamp01((p - 0.1) / 0.76);

    // camera: piecewise between the four stops, eased per leg
    const legs = SPACES.length - 1;
    const u = dolly * legs;
    const li = Math.min(legs - 1, Math.floor(u));
    const lf = smoothLeg(u - li);
    const A = SPACES[li], B = SPACES[li + 1];
    // Widen the lens on phones; scaling world coordinates moved the camera into walls.
    const portrait = motion.viewportWidth / motion.viewportHeight < 0.8;
    const position = cameraPaths[li].getPointAt(lf);
    const cam = {
      p: position.toArray() as [number, number, number],
      t: lerp3(A.cam.t, B.cam.t, lf),
      fov: lerp(A.cam.fov, B.cam.fov, lf) + (portrait ? 14 : 0),
    };
    // light follows the same leg so each room arrives in its own hour
    const light = {
      slotX: lerp(A.slotX, B.slotX, lf),
      slotW: lerp(A.slotW, B.slotW, lf),
      key: lerp(A.key, B.key, lf),
      temp: lerp3(A.temp, B.temp, lf),
      night: lerp(A.night, B.night, lf),
      lantern: lerp(A.lantern, B.lantern, lf),
    };

    C.active = active;
    C.cam = cam;
    C.camWeight = active;
    C.slotX = light.slotX;
    C.slotW = light.slotW * 0.5;
    C.key = light.key;
    C.temp = light.temp;
    C.night = light.night;
    C.lantern = light.lantern;
    C.layout = "banquet";
    C.furnish = SPACES[li].id === "quay" ? 0 : 1;
    C.crowd = 0;
    C.rig = 0;
    C.structure = 0;

    // which caption is up
    const idx = Math.round(dolly * legs);
    caps.current.forEach((el, i) => {
      // Only one caption is readable at a time; adjacent text must not ghost over it.
      const v = i === idx ? (1 - range(0.28, 0.5, Math.abs(u - i))) * engage * release : 0;
      setStyle(el, "opacity", v.toFixed(3));
      setStyle(el, "transform", `translate3d(0, ${((1 - v) * 26).toFixed(1)}px, 0)`);
      setStyle(el, "pointerEvents", v > 0.4 ? "auto" : "none");
    });

    // cinema bars
    const barH = active * Math.min(motion.viewportHeight * 0.085, 76);
    setStyle(topBar.current, "height", `${barH.toFixed(1)}px`);
    setStyle(botBar.current, "height", `${barH.toFixed(1)}px`);

    // cue after the first caption has landed, before the dolly starts moving fast
    setStyle(cue.current, "opacity", (range(0.1, 0.18, p) * (1 - range(0.26, 0.34, p))).toFixed(3));

    // progress rail
    setStyle(railFill.current, "transform", `scaleY(${dolly.toFixed(3)})`);
    railDots.current.forEach((d, i) => setStyle(d, "opacity", i <= idx ? "1" : "0.35"));

    // one swell on first engage; a soft note on each new room
    if (!live.current.left && active > 0.02 && live.current.fired === -1) {
      live.current.fired = 0;
      audio.swell(1.6, 0.7);
    }
    if (idx !== live.current.fired && live.current.fired >= 0) {
      live.current.fired = idx;
      audio.note(idx * 2, 0.7);
      setSelected(SPACES[idx].id);
      track("rooms_arrive", { room: SPACES[idx].id });
    }
    void dt;
  });

  const current = SPACES.find((s) => s.id === selected) ?? SPACES[0];

  const inspect = (id: SpaceItem["id"]) => {
    // jump to the dolly stop for this room inside this takeover
    const el = sec.current;
    if (!el) return;
    const i = SPACES.findIndex((s) => s.id === id);
    const legs = SPACES.length - 1;
    const target = 0.1 + 0.76 * (i / legs);
    const top = el.getBoundingClientRect().top + window.scrollY;
    const frame = el.querySelector<HTMLElement>(".scene-frame");
    scrollToPosition(top + (el.offsetHeight - (frame?.offsetHeight ?? motion.viewportHeight)) * target);
    audio.pluck(0.6, [0, 7, 14]);
    track("rooms_jump", { room: id });
  };

  return (
    <section ref={sec} id="spaces" aria-labelledby="spaces-title" className="relative z-30" style={{ height: "calc(var(--scene-vh, 1svh) * 520)" }}>
      {/* No background: the fixed WebGL canvas behind is the environment. */}
      <div className="scene-frame sticky top-0 h-[100dvh] min-h-[100svh] max-h-[100dvh] w-full overflow-hidden">
        {/* scrims: text sits left, so only the left edge is darkened */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-r from-ink/85 via-ink/35 to-transparent sm:w-[62%]" />

        {/* captions */}
        <div className="absolute inset-y-0 left-0 flex w-full items-center px-6 sm:w-[58%] sm:px-12 lg:w-[46%]">
          <div className="relative h-[21rem] w-full max-w-[34rem] sm:h-[24rem]">
            {SPACES.map((sp, i) => (
              <div
                key={sp.id}
                ref={(n) => {
                  caps.current[i] = n;
                }}
                className="room-caption absolute inset-x-0 top-1/2 -translate-y-1/2"
                style={{ opacity: 0, textShadow: "0 2px 24px rgba(10,12,11,0.9)" }}
                aria-hidden={sp.id !== selected}
              >
                <p className="mono mb-3 text-[0.62rem] tracking-[0.32em] text-amber-2">
                  {sp.n} · {sp.area.toUpperCase()}
                </p>
                <h3 className="font-display leading-[0.98] tracking-[-0.015em] text-bone" style={{ fontSize: "clamp(1.8rem, 8.4vw, 3.5rem)" }}>
                  {sp.name}
                </h3>
                <p className="mt-4 max-w-[38ch] font-display text-[1.25rem] leading-[1.25] text-amber-2/90 sm:text-[1.5rem]">{sp.tagline}</p>
                <p className="mt-4 max-w-[42ch] text-[0.95rem] leading-[1.65] text-bone-2 sm:text-[1rem]">{sp.body}</p>
                <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                  {sp.specs.map((s) => (
                    <li key={s} className="mono text-[0.62rem] tracking-[0.14em] text-bone">
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* title (first beat only) */}
        <h2 id="spaces-title" className="sr-only">
          One roof, four rooms
        </h2>

        {/* room rail — right edge (desktop) */}
        <div className="absolute top-1/2 right-5 hidden -translate-y-1/2 flex-col items-end gap-4 sm:right-10 md:flex">
          <div className="relative flex flex-col items-end gap-3">
            <span className="absolute top-0 right-[3px] h-full w-px bg-bone-2/25" />
            <span ref={railFill} className="absolute top-0 right-[3px] h-full w-px origin-top bg-amber" style={{ transform: "scaleY(0)" }} />
            {SPACES.map((sp, i) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => inspect(sp.id)}
                aria-label={`Go to ${sp.name}`}
                className="group flex h-6 items-center gap-3"
              >
                <span className={`mono text-[0.6rem] tracking-[0.2em] transition-colors ${sp.id === selected ? "text-amber-2" : "text-bone-2 opacity-0 group-hover:opacity-100"}`}>
                  {sp.name}
                </span>
                <span
                  ref={(n) => {
                    railDots.current[i] = n;
                  }}
                  className={`block h-[7px] w-[7px] rounded-full transition-opacity ${sp.id === selected ? "bg-amber-2" : "bg-bone-2"}`}
                  style={{ opacity: i === 0 ? 1 : 0.35 }}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Mobile room rail — bottom */}
        <div className="absolute bottom-0 left-0 right-0 md:hidden px-4 pb-4 pt-2">
          <div className="bg-ink/95 backdrop-blur border-t border-ink-3 rounded-t-lg p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="mono text-[0.55rem] tracking-[0.2em] text-bone-2">ROOMS</span>
              <span ref={railFill} className="flex-1 h-px w-px origin-left bg-amber" style={{ transform: "scaleX(0)" }} />
            </div>
            <div className="flex gap-1 overflow-x-auto pb-2 -mx-2 px-2 scrollbar-hide">
              {SPACES.map((sp, i) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => inspect(sp.id)}
                  aria-label={`Go to ${sp.name}`}
                  className={`tap flex-shrink-0 flex flex-col items-center gap-1 px-3 py-2 border rounded transition-colors ${
                    sp.id === selected ? "border-amber bg-amber/10 text-amber-2" : "border-ink-3 text-bone-2"
                  }`}
                >
                  <span className="mono text-[0.5rem] tracking-[0.15em]">{sp.n}</span>
                  <span className="font-display text-[0.85rem] leading-tight whitespace-nowrap">{sp.name}</span>
                  <span className="block h-1.5 w-1.5 rounded-full mt-1 transition-colors" style={{ backgroundColor: sp.id === selected ? "#f0c98c" : "#b7b2a6" }} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* inspect the current room in the story */}
        <div className="absolute top-5 right-6 hidden sm:block" style={{ marginTop: "calc(min(8.5vh, 76px) + 8px)" }}>
          <button
            type="button"
            onClick={() => {
              input.scrollToProgress(0.19);
              audio.ui("open");
              track("rooms_to_story", { from: current.id });
            }}
            className="tap mono whitespace-nowrap border border-bone-2/40 px-3.5 py-2 text-[0.62rem] tracking-[0.2em] text-bone uppercase transition-colors hover:border-amber hover:text-amber-2"
          >
            ↩ Back to the day
          </button>
        </div>

        {/* Mobile back button */}
        <div className="absolute bottom-0 left-0 right-0 md:hidden px-4 pb-4 pt-2">
          <button
            type="button"
            onClick={() => {
              input.scrollToProgress(0.19);
              audio.ui("open");
              track("rooms_to_story", { from: current.id });
            }}
            className="tap w-full mono border border-bone-2/40 px-3.5 py-2.5 text-[0.62rem] tracking-[0.2em] text-bone uppercase transition-colors hover:border-amber hover:text-amber-2 bg-ink/95 backdrop-blur"
          >
            ↩ Back to the day
          </button>
        </div>

        <KeepScrolling cueRef={cue} />
        <CinemaBars topRef={topBar} botRef={botBar} />
      </div>
    </section>
  );
}

function smoothLeg(t: number) {
  // ease in and out of each stop so the caption has time to land
  return t * t * (3 - 2 * t);
}
