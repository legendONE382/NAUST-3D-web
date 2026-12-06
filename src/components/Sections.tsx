import { useEffect, useRef, useState } from "react";
import { FACTS } from "../content";
import { BEATS } from "../world/story";
import type { NaustInput } from "../lib/input";
import type { NaustAudio } from "../lib/audio";
import { getState, track } from "../lib/store";
import { observeSection } from "../lib/scroll";
import { setStyle } from "./cinema";

const NUMBERS: [string, string][] = [
  ["1,240", "m² of hall"],
  ["800", "standing"],
  ["40", "metres of open ridge"],
  ["12.6", "metres at the apex"],
  ["320", "at tables"],
  ["74", "minutes from Bergen"],
];

export function Numbers() {
  const sec = useRef<HTMLElement>(null);
  const vals = useRef<(HTMLElement | null)[]>([]);
  const rules = useRef<(HTMLElement | null)[]>([]);

  // Scroll-driven count-up. Deterministic and reversible; no timers.
  useEffect(() => {
    const el = sec.current;
    if (!el) return;
    return observeSection(el, ({ progress: t, visible }) => {
      if (!visible) return;
      const reduced = !getState().motionOn;
      const e = 1 - Math.pow(1 - t, 3);
      NUMBERS.forEach(([v], i) => {
        const node = vals.current[i];
        const rule = rules.current[i];
        const local = reduced ? 1 : Math.min(1, Math.max(0, (e - i * 0.07) / 0.6));
        setStyle(rule, "transform", `scaleY(${local.toFixed(3)})`);
        if (!node) return;
        const num = parseFloat(v.replace(/,/g, ""));
        const shown = num * local;
        setStyle(node, "textContent", v.includes(".") ? shown.toFixed(1) : Math.round(shown).toLocaleString("en-GB"));
        setStyle(node, "opacity", (0.25 + local * 0.75).toFixed(3));
      });
    }, { enter: true });
  }, []);

  return (
    <section
      ref={sec}
      aria-label="The building in numbers"
      className="relative z-30 border-t border-ink-3 bg-ink-2 px-5 py-20 sm:px-8 sm:py-24"
    >
      <div className="mx-auto max-w-6xl">
        <p className="mono mb-10 text-[0.66rem] tracking-[0.3em] text-amber-2">SPECIFICATIONS · MEASURED HONESTLY</p>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-6">
          {NUMBERS.map(([v, l], i) => (
            <div key={l} className="relative pl-4">
              <span
                ref={(n) => {
                  rules.current[i] = n;
                }}
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-0 w-px origin-top bg-amber/70"
                style={{ transform: "scaleY(0)" }}
              />
              <dd className="font-display text-[2.6rem] leading-none text-bone sm:text-[3.2rem]">
                <span
                  ref={(n) => {
                    vals.current[i] = n;
                  }}
                >
                  {v}
                </span>
              </dd>
              <dt className="mono mt-3 text-[0.62rem] leading-snug tracking-[0.16em] text-bone-2 uppercase">{l}</dt>
            </div>
          ))}
        </dl>
        <p className="mono mt-12 text-[0.62rem] tracking-[0.16em] text-bone-2/60">
          {FACTS.architect.toUpperCase()} · BUILT {FACTS.built} · {FACTS.org}
        </p>
      </div>
    </section>
  );
}

const DAY: [string, string, string, number][] = [
  ["05:12", "Arrival", "The sun clears Olsvikken. The line is on the north wall, four metres wide.", 0],
  ["07:40", "The line crosses", "Dust in the beam. The room starts keeping time.", 1],
  ["11:26", "Load-in", "Two hundred and sixty-four chairs, forty metres of table, ninety minutes.", 2],
  ["17:44", "The quiet part", "The line goes wide and amber. Nobody photographs it.", 3],
  ["19:08", "The table", "Twenty-four spun-brass pendants. Service from the north end.", 4],
  ["22:15", "800 standing", "One beam, cold, on a slow mover. The roof is the bass.", 5],
  ["02:36", "Back to the fjord", "Chairs away, water door open. Somebody is still on the slipway.", 6],
  ["03:12", "Your day", "Ask for the hour. We will tell you where the light will be.", 7],
];

export function TheDay({ input, audio }: { input: NaustInput; audio: NaustAudio }) {
  return (
    <section id="day" aria-labelledby="day-title" className="relative z-30 border-t border-ink-3 bg-ink px-5 py-24 sm:px-8 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 sm:grid-cols-[0.8fr_1.2fr] sm:gap-16">
          <div>
            <p className="mono mb-4 text-[0.66rem] tracking-[0.3em] text-amber-2">ONE DAY · EIGHT CAMERA STUDIES</p>
            <h2 id="day-title" className="font-display leading-[0.95] text-bone" style={{ fontSize: "clamp(2rem, 11vw, 4.5rem)" }}>
              The scrollbar is a day.
            </h2>
            <p className="mt-5 max-w-[42ch] text-[1rem] leading-[1.65] text-bone-2">
              Every date we take is planned around the same eight hours. Select any hour in the ledger to jump back
              directly into that live 3D camera moment.
            </p>
          </div>
          <ol className="flex flex-col">
            {DAY.map(([t, name, note, beatIdx], i) => (
              <li key={t} className={`border-t border-ink-3 ${i === DAY.length - 1 ? "border-b" : ""}`}>
                <button
                  type="button"
                  onClick={() => {
                    const b = BEATS[beatIdx];
                    if (b) input.scrollToProgress(b.start + 0.025);
                    audio.ui("tick");
                    track("day_jump_3d", { clock: t });
                  }}
                  className="tap group flex w-full items-start gap-6 py-5 text-left transition-colors hover:bg-ink-2/40"
                >
                  <span className="mono w-14 shrink-0 pt-1 text-[0.78rem] tracking-[0.1em] text-amber-2">{t}</span>
                  <div className="flex-1">
                    <h3 className="font-display text-[1.5rem] leading-none text-bone transition-colors group-hover:text-amber-2">
                      {name}
                    </h3>
                    <p className="mt-2 max-w-[48ch] text-[0.9rem] leading-relaxed text-bone-2">{note}</p>
                  </div>
                  <span className="mono hidden shrink-0 pt-1 text-[0.62rem] tracking-[0.16em] text-bone-2/60 uppercase group-hover:text-amber-2 sm:inline">
                    View ↑
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ---- Curated Past Gatherings Archive (editorial proof, never a card grid) ---- */
interface Chronicle {
  id: string;
  year: string;
  kind: "Wedding" | "Symposium" | "Concert" | "Launch";
  title: string;
  guests: string;
  hour: string;
  beam: string;
  story: string;
  detail: string;
}

const CHRONICLES: Chronicle[] = [
  {
    id: "hjelle",
    year: "JUN 2025",
    kind: "Wedding",
    title: "Marte & Jonas Hjelle",
    guests: "148 seated",
    hour: "13:40 · Dead Centre",
    beam: "1.12 m · 5,200 K",
    story:
      "Ceremony timed to the minute the solstice line bisected the concrete slipway. Guests arrived from Norheimsund by wooden ferry directly to the timber pier.",
    detail: "Menu: cured Hardanger fjord trout, elderflower, charred spring cabbage, wild cloudberry.",
  },
  {
    id: "nordvik",
    year: "SEP 2025",
    kind: "Symposium",
    title: "Nordic Timber Architecture Biennale",
    guests: "290 delegates",
    hour: "12:15 · East Axis",
    beam: "1.64 m · 4,400 K",
    story:
      "Two days of keynote talks under the nine laminated spruce portals with the water doors pinned wide to the autumn wind. Acoustic birch ceiling needed zero speech PA.",
    detail: "Setup: raked amphitheatre seating facing the fjord glass wall; coffee bar on the east quay.",
  },
  {
    id: "bookhand",
    year: "OCT 2025",
    kind: "Concert",
    title: "Bookhand · Autumn Residency",
    guests: "790 standing",
    hour: "22:15 · Moving Rig",
    beam: "Cold Bar · 6,800 K",
    story:
      "Three nights of live strings, modular sub-bass and solo piano recorded straight off the room mics hung from the 12.6-metre apex.",
    detail: "PA: L-Acoustics A15 Focus flown stereo + 6 × KS21 subs · RT60 measured at 1.68 s full house.",
  },
  {
    id: "polestar",
    year: "NOV 2025",
    kind: "Launch",
    title: "Vestland Electric Marine Showcase",
    guests: "180 guests",
    hour: "15:10 · Low Copper",
    beam: "3.40 m · 2,600 K",
    story:
      "Prototype hydrofoil moored directly against the slipway concrete while horizontal November sunlight poured across the wet hull through the open gable.",
    detail: "Power: 3 × 63 A quay feed, broadcast truck parked cleanly on the north gravel court.",
  },
];

export function Chronicles({ audio }: { audio: NaustAudio }) {
  const [filter, setFilter] = useState<string>("All");
  const [expanded, setExpanded] = useState<string>("hjelle");
  const kinds = ["All", "Wedding", "Symposium", "Concert", "Launch"];
  const items = filter === "All" ? CHRONICLES : CHRONICLES.filter((c) => c.kind === filter);

  return (
    <section
      id="chronicles"
      aria-labelledby="chronicles-title"
      className="relative z-30 border-t border-ink-3 bg-ink-2 px-5 py-24 sm:px-8 sm:py-32"
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mono mb-4 text-[0.66rem] tracking-[0.3em] text-amber-2">ARCHIVE · HELD IN THE LIGHT</p>
            <h2 id="chronicles-title" className="font-display leading-[0.95] text-bone" style={{ fontSize: "clamp(2rem, 11vw, 4.5rem)" }}>
              Recent gatherings.
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setFilter(k);
                  audio.ui("tick");
                }}
                className={`tap mono border px-3.5 py-2 text-[0.64rem] tracking-[0.18em] uppercase transition-colors ${
                  filter === k
                    ? "border-amber bg-amber/15 text-amber-2"
                    : "border-ink-3 text-bone-2 hover:border-bone-2 hover:text-bone"
                }`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col">
          {items.map((item, i) => {
            const open = expanded === item.id;
            return (
              <article
                key={item.id}
                className={`border-t border-ink-3 ${i === items.length - 1 ? "border-b" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(open ? "" : item.id);
                    audio.ui("tick");
                    track("chronicle_open", { id: item.id });
                  }}
                  aria-expanded={open}
                  className="tap flex flex-col gap-0 py-4 text-left transition-colors hover:bg-ink/40"
                >
                  <div className="flex flex-wrap items-baseline gap-3 py-2">
                    <span className="mono text-[0.66rem] tracking-[0.18em] text-bone-2 shrink-0">{item.year}</span>
                    <span className={`font-display leading-tight flex-1 min-w-[180px] ${open ? "text-amber-2" : "text-bone"}`} style={{ fontSize: "clamp(1.1rem, 2.5vw, 1.65rem)" }}>
                      {item.title}
                    </span>
                    <span className="mono text-[0.6rem] tracking-[0.14em] text-bone-2 uppercase shrink-0 hidden sm:inline">{item.kind} · {item.guests}</span>
                    <span className="mono text-[0.6rem] tracking-[0.12em] text-amber-2/90 shrink-0 hidden sm:inline">{item.hour}</span>
                    <span aria-hidden className={`mono text-[0.8rem] transition-transform ${open ? "rotate-45 text-amber-2" : "text-bone-2"}`}>
                      +
                    </span>
                  </div>
                  {/* Mobile-friendly detail row */}
                  <div className="flex flex-wrap gap-3 text-[0.75rem] text-bone-2/80 sm:hidden">
                    <span className="mono uppercase">{item.kind}</span>
                    <span>·</span>
                    <span>{item.guests}</span>
                    <span>·</span>
                    <span>{item.hour}</span>
                  </div>
                </button>
                <div
                  className="transition-all duration-500 ease-out overflow-hidden"
                  style={{ maxHeight: open ? "500px" : "0", opacity: open ? 1 : 0 }}
                >
                  <div className="border-t border-ink-3/60 bg-ink/50 px-4 py-6 sm:px-6">
                    <div className="flex flex-col gap-4 sm:grid sm:grid-cols-[1.2fr_0.8fr] sm:gap-6">
                      <p className="max-w-[54ch] text-[0.96rem] leading-[1.7] text-bone">{item.story}</p>
                      <div className="flex flex-col gap-3 border-l border-ink-3 pl-5">
                        <p className="mono text-[0.64rem] tracking-[0.16em] text-amber-2">RIDGE LIGHT · {item.beam}</p>
                        <p className="text-[0.86rem] leading-relaxed text-bone-2">{item.detail}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const FAQ: [string, string][] = [
  [
    "What happens if it rains?",
    "The hall is a hall. The roof is standing-seam zinc over 40 metres of structural glazed ridge, and it has never leaked in six winters. The water doors close in four minutes. Rain on the skylight is the best sound in the building.",
  ],
  [
    "Can we bring our own caterers?",
    "No — the kitchen is ours and the menu is written with Ingrid Fossæther. Everything comes from within forty kilometres. If you have a family recipe you cannot give up, tell us at the first meeting and we will find the room for it.",
  ],
  [
    "How late can we stay?",
    "01:00. The neighbours are fish, but the crew has a drive home and the fjord has its own schedule. The last hour is yours and the bar stays open until the end of it.",
  ],
  [
    "What does the light consult involve?",
    "You tell us the kind of day you want. We work out where the line will be at the hour you care about, and whether the ceremony, the dinner or the first dance should sit in it. It costs nothing and it is the thing people remember.",
  ],
  [
    "Is there parking and boat access?",
    "Yes — forty gravel spaces tucked behind the birch headland, a shuttle from Øystese station on request, and a sixteen-metre larch pier taking boats up to twelve metres directly off the Hardangerfjord.",
  ],
  [
    "What are the capacity limits?",
    "800 standing, 320 seated at long tables, 214 on the heated slipway for ceremonies. The 1 240 m² column-free span means no pillar obstructs sightlines or layouts.",
  ],
  [
    "What AV and power infrastructure is available?",
    "Three-phase 3 × 63 A quay feed, in-house L-Acoustics A15 Focus line array with 6 × KS21 subs, stage spot, acoustic birch ceiling (RT60 1.68 s full house). No external PA needed for speech.",
  ],
  [
    "What is the cancellation policy?",
    "Free cancellation up to 60 days before the event. Within 60 days, the deposit is retained. Force majeure (extreme weather, pandemic) handled case by case — we are reasonable.",
  ],
  [
    "How do we get there from abroad?",
    "Bergen Flesland (BGO) is the nearest international airport — 74 minutes by car. Direct flights from London, Amsterdam, Copenhagen, Oslo, Stockholm, and seasonal from Dubai, New York. We can arrange transfers.",
  ],
  [
    "Can we use the venue for corporate events?",
    "Yes. The hall suits product launches, offsites, conferences and gala dinners. Breakout space on the water side, high-speed fibre, whiteboard walls, catering from the north kitchen. Wi-Fi that behaves.",
  ],
  [
    "Are there accommodation options nearby?",
    "Øystese has boutique hotels and guesthouses within 10 minutes. Bergen city centre (45 min) offers full hotel range. We provide a curated stay guide with every booking.",
  ],
];

export function Faq() {
  const [open, setOpen] = useState(-1);
  return (
    <section id="faq" aria-labelledby="faq-title" className="relative z-30 border-t border-ink-3 bg-ink px-5 py-24 sm:px-8 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-10 sm:grid sm:grid-cols-[0.8fr_1.2fr] sm:gap-16">
          <div>
            <p className="mono mb-4 text-[0.66rem] tracking-[0.3em] text-amber-2">QUESTIONS</p>
            <h2 id="faq-title" className="font-display leading-[0.95] text-bone" style={{ fontSize: "clamp(2rem, 11vw, 4.5rem)" }}>
              Asked, answered.
            </h2>
            <p className="mt-5 max-w-[40ch] text-[1rem] leading-[1.65] text-bone-2">
              Anything else, call Dag. He answers between 08:00 and 17:00, and most of the rest of it.
            </p>
          </div>
          <div className="flex flex-col">
            {FAQ.map(([q, a], i) => {
              const isOpen = open === i;
              return (
                <div key={q} className={`border-t border-ink-3 ${i === FAQ.length - 1 ? "border-b" : ""}`}>
                  <h3>
                    <button
                      onClick={() => {
                        setOpen(isOpen ? -1 : i);
                        track("faq_toggle", { q: q.slice(0, 24), open: !isOpen });
                      }}
                      aria-expanded={isOpen}
                      className="tap flex w-full items-baseline justify-between gap-4 py-5 text-left"
                    >
                      <span className={`font-display leading-tight transition-colors ${isOpen ? "text-amber-2" : "text-bone"}`} style={{ fontSize: "clamp(1.1rem, 2.2vw, 1.5rem)" }}>
                        {q}
                      </span>
                      <span aria-hidden className={`mono shrink-0 text-[0.8rem] transition-transform duration-300 ${isOpen ? "rotate-45 text-amber-2" : "text-bone-2"}`}>
                        +
                      </span>
                    </button>
                  </h3>
                  <div
                    className="transition-all duration-500 ease-out overflow-hidden"
                    style={{ maxHeight: isOpen ? "400px" : "0", opacity: isOpen ? 1 : 0 }}
                  >
                    <div className="pb-6">
                      <p className="max-w-[56ch] text-[0.95rem] leading-[1.7] text-bone-2">{a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
