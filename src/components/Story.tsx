import { useEffect, useRef } from "react";
import { BEATS } from "../world/story";
import { SCENES } from "../content";
import { getState, motion, useStore } from "../lib/store";
import { frameLoop } from "../lib/frame";
import { setStyle } from "./cinema";

/** Each scene gets its own composition — one focal point per frame. */
const ALIGN: Record<string, { box: string; inner: string }> = {
  arrival: { box: "items-end justify-start", inner: "items-start pb-[13vh] pl-6 sm:pl-14" },
  slot: { box: "items-center justify-center", inner: "items-center text-center" },
  loadin: { box: "items-center justify-end", inner: "items-end text-right pr-6 sm:pr-16" },
  ceremony: { box: "items-center justify-start", inner: "items-start pl-6 sm:pl-14" },
  table: { box: "items-end justify-center", inner: "items-center text-center pb-[10vh]" },
  night: { box: "items-center justify-start", inner: "items-start pl-6 sm:pl-16" },
  after: { box: "items-center justify-center", inner: "items-center text-center" },
  finale: { box: "items-start justify-center", inner: "items-center text-center pt-[8vh]" },
};

const smooth = (t: number) => t * t * (3 - 2 * t);
const range = (a: number, b: number, x: number) => smooth(Math.min(1, Math.max(0, (x - a) / (b - a))));

/** Split the hero title into two lines at the first sentence break. */
function heroLines(title: string): string[] {
  const idx = title.indexOf(". ");
  if (idx < 0) return [title];
  return [title.slice(0, idx + 1), title.slice(idx + 2)];
}

export default function Story() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const cueRef = useRef<HTMLDivElement>(null);
  const booting = useStore().booting;

  useEffect(() => {
    let last = "";
    return frameLoop.subscribe(() => {
      const stamp = `${motion.smooth.toFixed(6)}|${motion.progress.toFixed(6)}|${getState().motionOn}`;
      if (stamp === last) return;
      last = stamp;
      const p = motion.smooth;
      // Dissolve the overlay across the final stretch of the track so there is
      // never a visible switch as the solid sections arrive.
      const past = 1 - range(0.972, 0.996, motion.progress);

      for (let i = 0; i < BEATS.length; i++) {
        const el = refs.current[i];
        if (!el) continue;
        const b = BEATS[i];
        const local = (p - b.start) / (b.end - b.start);
        const a =
          i === 0
            ? 1 - range(0.78, 0.98, local)
            : range(0, 0.13, local) * (1 - range(0.86, 1, local));
        const drift = (1 - Math.min(1, Math.max(0, local))) * 3.2 - 2.2;
        setStyle(el, "opacity", (a * past).toFixed(3));
        setStyle(el, "visibility", a * past > 0.001 ? "visible" : "hidden");
        setStyle(el, "transform", i === 0 || !getState().motionOn ? "none" : `translate3d(0, ${(drift * motion.viewportHeight / 100).toFixed(1)}px, 0)`);
      }
      if (cueRef.current) {
        const a = 1 - range(0.015, 0.06, motion.progress);
        setStyle(cueRef.current, "opacity", a.toFixed(3));
      }
    });
  }, []);

  return (
    <div id="story" className={`pointer-events-none fixed inset-0 z-20 ${booting ? "" : "is-live"}`}>
      {BEATS.map((b, i) => {
        const copy = SCENES[i];
        const al = ALIGN[b.id] ?? ALIGN.arrival;
        const isHero = i === 0;
        const big = b.id === "slot";
        const title = copy.lit ?? copy.title;
        return (
          <div
            key={b.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className={`absolute inset-0 flex ${al.box}`}
            style={{ opacity: isHero ? 1 : 0, willChange: "opacity, transform" }}
          >
            <div
              className={`flex w-full max-w-full flex-col px-6 sm:px-0 ${al.inner}`}
              style={{ textShadow: "0 2px 28px rgba(10,12,11,0.95), 0 0 90px rgba(10,12,11,0.75)" }}
            >
              <p className={`mono chip mb-4 text-[0.62rem] tracking-[0.3em] text-amber-2 sm:text-[0.68rem] ${isHero ? "hero-fade" : ""}`}>
                {copy.kicker}
              </p>

              {isHero ? (
                <>
                  <h1 className="lit font-display max-w-[11ch] leading-[0.9] tracking-[-0.02em] text-bone" style={{ fontSize: "clamp(2.5rem, 14vw, 6.5rem)" }}>
                    {heroLines(title).map((line) => (
                      <span key={line} className="hero-line">
                        <span>{line}</span>
                      </span>
                    ))}
                  </h1>
                  {/* Clear positioning statement — visible immediately */}
                  <p className="mt-4 max-w-[42ch] text-[1rem] leading-[1.65] text-bone-2 sm:text-[1.08rem] hero-fade" style={{ textShadow: "0 1px 18px rgba(10,12,11,0.92)" }}>
                    An architectural event venue on the Hardangerfjord. One room, 1 240 m², no columns. Forty metres of open ridge — the sun draws a single line of light across the floor every day.
                  </p>
                  {/* Early CTA for immediate enquiry access */}
                  <a
                    href="#request"
                    className="tap mt-6 inline-flex items-center gap-2 border border-amber/60 bg-ink/40 px-5 py-3 text-[0.68rem] tracking-[0.18em] text-amber-2 uppercase transition-colors duration-300 hover:bg-amber hover:text-ink hero-fade"
                    style={{ textShadow: "0 1px 14px rgba(10,12,11,0.9)" }}
                  >
                    Request a date
                    <span aria-hidden>→</span>
                  </a>
                </>
              ) : (
                <h2
                  className={`lit font-display leading-[0.92] tracking-[-0.015em] text-bone ${big ? "" : ""}`}
                  style={{ fontSize: big ? "clamp(2.2rem, 12vw, 5.5rem)" : "clamp(1.8rem, 9vw, 4.5rem)" }}
                >
                  <span>{title}</span>
                </h2>
              )}

              <p
                className={`mt-5 max-w-[34ch] text-[1rem] leading-[1.62] text-bone sm:max-w-[44ch] sm:text-[1.08rem] ${
                  al.inner.includes("text-center") ? "mx-auto" : ""
                } ${isHero ? "hero-fade" : ""}`}
              >
                {copy.body}
              </p>

              {copy.specs.length > 0 && (
                <ul
                  className={`mt-6 flex flex-wrap gap-x-3 gap-y-2 ${al.inner.includes("text-center") ? "justify-center" : ""} ${
                    isHero ? "hero-fade" : ""
                  }`}
                >
                  {copy.specs.map((s) => (
                    <li key={s} className="mono chip text-[0.66rem] tracking-[0.16em] text-bone">
                      {s}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      })}

      {/* Scroll cue — a single falling line, the same gesture as the ridge light. */}
      <div ref={cueRef} className="absolute right-6 bottom-[4.5rem] hidden sm:right-10 md:block" aria-hidden="true">
        <div className={`flex flex-col items-center gap-3 ${booting ? "opacity-0" : "hero-fade"}`}>
          <span className="mono text-[0.58rem] tracking-[0.34em] text-bone-2 [writing-mode:vertical-rl]">SCROLL · ONE DAY</span>
          <span className="cue-line" />
        </div>
      </div>
    </div>
  );
}
