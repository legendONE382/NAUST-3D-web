import { FACTS, SCENES, LEDGER, VOICES } from "../content";

/**
 * No WebGL, or a GPU that gave up. The same story, told in CSS and SVG.
 * Nothing here is a placeholder — it is the site, at a lower ceiling.
 */
export default function Fallback() {
  return (
    <main id="story" className="relative z-20">
      {/* the hall, drawn flat: one light band crossing it, forever */}
      <div className="relative h-[92vh] overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 90% at 50% 110%, #1a1f1e 0%, #0a0c0b 62%), linear-gradient(#0a0c0b, #0a0c0b)",
          }}
        />
        <svg
          viewBox="0 0 1600 700"
          preserveAspectRatio="xMidYMax slice"
          className="absolute inset-0 h-full w-full"
          aria-hidden
        >
          <defs>
            <linearGradient id="band" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#D9A05B" stopOpacity="0" />
              <stop offset="45%" stopColor="#F0C98C" stopOpacity="0.85" />
              <stop offset="55%" stopColor="#FFF6E6" stopOpacity="1" />
              <stop offset="100%" stopColor="#D9A05B" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path
              key={i}
              d={`M ${300 + i * 150} 640 L ${640 + i * 96} 120 L ${960 + i * 78} 640`}
              fill="none"
              stroke="#1f2624"
              strokeWidth={5 - i * 0.4}
            />
          ))}
          <rect x="0" y="620" width="1600" height="80" fill="#141817" />
          <g>
            <rect x="560" y="0" width="14" height="700" fill="url(#band)" opacity="0.85" />
            <rect x="536" y="0" width="62" height="700" fill="url(#band)" opacity="0.22" />
          </g>
        </svg>
        <div className="relative flex h-full flex-col items-center justify-end px-6 pb-[16vh] text-center">
          <p className="mono mb-4 text-[0.66rem] tracking-[0.3em] text-amber-2">{SCENES[0].kicker}</p>
          <h1 className="lit font-display leading-[0.9]" style={{ fontSize: "clamp(2.5rem, 12vw, 6rem)" }}>
            <span>{SCENES[0].title}</span>
          </h1>
          <p className="mt-5 max-w-[46ch] text-[1rem] leading-relaxed text-bone">{SCENES[0].body}</p>
        </div>
      </div>

      <div className="mx-auto flex max-w-5xl flex-col gap-24 px-6 py-24">
        {SCENES.slice(1).map((s) => (
          <section key={s.id} className="flex flex-col gap-4 border-t border-ink-3 pt-8">
            <p className="mono text-[0.64rem] tracking-[0.28em] text-amber-2">{s.kicker}</p>
            <h2 className="font-display leading-none text-bone" style={{ fontSize: "clamp(1.8rem, 4vw, 3.5rem)" }}>{s.title}</h2>
            <p className="max-w-[52ch] text-[1rem] leading-[1.65] text-bone-2">{s.body}</p>
            <ul className="mt-2 flex flex-wrap gap-x-8 gap-y-2">
              {s.specs.map((x) => (
                <li key={x} className="mono text-[0.66rem] tracking-[0.16em] text-bone-2">
                  {x}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="border-t border-ink-3 pt-8">
          <p className="mono mb-4 text-[0.64rem] tracking-[0.28em] text-amber-2">THE LEDGER · 2026 RATES</p>
          <ul className="flex flex-col">
            {LEDGER.map((l) => (
              <li key={l.label} className="border-b border-ink-3 py-4">
                <div className="flex items-baseline justify-between gap-4 flex-wrap">
                  <span className="font-display text-bone" style={{ fontSize: "clamp(1.3rem, 3vw, 2rem)" }}>{l.label}</span>
                  <span className="mono text-bone" style={{ fontSize: "clamp(0.7rem, 2vw, 1rem)" }}>
                    {l.price} <span className="text-bone-2">{l.unit}</span>
                  </span>
                </div>
                <p className="mt-2 max-w-[52ch] text-[0.85rem] text-bone-2">{l.note}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-ink-3 pt-8">
          <p className="mono mb-6 text-[0.64rem] tracking-[0.28em] text-amber-2">WHAT PEOPLE SAY AFTER</p>
          <ul className="flex flex-col gap-8">
            {VOICES.map((v) => (
              <li key={v.who}>
                <blockquote className="font-display text-bone leading-[1.25]" style={{ fontSize: "clamp(1.2rem, 3.5vw, 2rem)" }}>“{v.quote}”</blockquote>
                <p className="mono mt-3 text-[0.64rem] tracking-[0.16em] text-bone-2">{v.who}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-ink-3 pt-8">
          <p className="mono mb-4 text-[0.64rem] tracking-[0.28em] text-amber-2">REQUEST A DATE</p>
          <h2 className="font-display leading-none text-bone" style={{ fontSize: "clamp(1.8rem, 4vw, 3.5rem)" }}>Ask for the hour.</h2>
          <p className="mt-4 max-w-[52ch] text-[1rem] leading-[1.65] text-bone-2">
            Email {FACTS.email} or call {FACTS.phone}. Tell us the month; we will tell you when the line crosses the
            middle of the floor.
          </p>
        </section>
      </div>
    </main>
  );
}
