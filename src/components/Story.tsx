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

/** Cinematic text lines per scene — each line reveals independently */
const CINEMATIC_LINES: Record<string, { text: string; delay: number; position: "start" | "center" | "end" }[]> = {
  arrival: [
    { text: "Forty metres of open ridge.", delay: 0.1, position: "start" },
    { text: "The sun draws a single line.", delay: 0.25, position: "center" },
    { text: "Across the concrete.", delay: 0.4, position: "end" },
  ],
  slot: [
    { text: "The line moves.", delay: 0.1, position: "center" },
    { text: "East wall. Centre. Water side.", delay: 0.25, position: "center" },
    { text: "Ask for your hour.", delay: 0.4, position: "center" },
  ],
  loadin: [
    { text: "Three hundred chairs.", delay: 0.1, position: "end" },
    { text: "Forty metres of table.", delay: 0.2, position: "end" },
    { text: "Ninety minutes.", delay: 0.3, position: "end" },
    { text: "The last hour is yours.", delay: 0.45, position: "start" },
  ],
  ceremony: [
    { text: "17:40 in October.", delay: 0.1, position: "start" },
    { text: "The line goes wide and amber.", delay: 0.25, position: "center" },
    { text: "Nobody photographs it.", delay: 0.4, position: "end" },
  ],
  table: [
    { text: "Three long tables.", delay: 0.1, position: "center" },
    { text: "Twenty-six lanterns.", delay: 0.2, position: "center" },
    { text: "Service from the north end.", delay: 0.3, position: "center" },
  ],
  night: [
    { text: "One cold beam.", delay: 0.1, position: "start" },
    { text: "The 12.6 m apex holds the bass.", delay: 0.25, position: "center" },
    { text: "Curfew 01:00.", delay: 0.4, position: "end" },
  ],
  after: [
    { text: "Chairs away.", delay: 0.1, position: "start" },
    { text: "Water door open.", delay: 0.2, position: "center" },
    { text: "Somebody stays on the slipway.", delay: 0.35, position: "end" },
  ],
  finale: [
    { text: "Tell us the day.", delay: 0.1, position: "center" },
    { text: "We will tell you where the light will be.", delay: 0.3, position: "center" },
  ],
};

export default function Story() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const lineRefs = useRef<Map<string, HTMLSpanElement[]>>(new Map());
  const cueRef = useRef<HTMLDivElement>(null);
  const booting = useStore().booting;

  useEffect(() => {
    let last = "";
    return frameLoop.subscribe(() => {
      const stamp = `${motion.smooth.toFixed(6)}|${motion.progress.toFixed(6)}|${getState().motionOn}`;
      if (stamp === last) return;
      last = stamp;
      const p = motion.smooth;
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

        // Cinematic line reveals per scene
        const lines = CINEMATIC_LINES[b.id];
        if (lines) {
          const refsForScene = lineRefs.current.get(b.id) || [];
          lines.forEach((line, idx) => {
            const ref = refsForScene[idx];
            if (!ref) return;
            const sceneProgress = range(b.start, b.end, p);
            const t = range(line.delay, line.delay + 0.35, sceneProgress);
            if (getState().motionOn) {
              const y = (1 - t) * 40;
              const opacity = t < 0.1 ? 0 : t > 0.9 ? 1 : t;
              setStyle(ref, "transform", `translate3d(0, ${y.toFixed(1)}px, 0)`);
              setStyle(ref, "opacity", opacity.toFixed(3));
            } else {
              setStyle(ref, "transform", "none");
              setStyle(ref, "opacity", "1");
            }
          });
        }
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
        const lines = CINEMATIC_LINES[b.id] || [];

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
                <h1 className="lit font-display max-w-[11ch] leading-[0.9] tracking-[-0.02em] text-bone" style={{ fontSize: "clamp(2.5rem, 14vw, 6.5rem)" }}>
                  {heroLines(title).map((line) => (
                    <span key={line} className="hero-line">
                      <span>{line}</span>
                    </span>
                  ))}
                </h1>
              ) : (
                <h2
                  className={`lit font-display leading-[0.92] tracking-[-0.015em] text-bone ${big ? "" : ""}`}
                  style={{ fontSize: big ? "clamp(2.2rem, 12vw, 5.5rem)" : "clamp(1.8rem, 9vw, 4.5rem)" }}
                >
                  <span>{title}</span>
                </h2>
              )}

              {/* Cinematic body lines — reveal independently */}
              {lines.length > 0 && (
                <div className="mt-6 flex flex-col gap-2" style={{ willChange: "transform, opacity" }}>
                  {lines.map((line, idx) => {
                    const posClass = line.position === "start" ? "items-start" : line.position === "end" ? "items-end" : "items-center";
                    return (
                      <span
                        key={`${b.id}-${idx}`}
                        ref={(el) => {
                          const map = lineRefs.current;
                          const arr = map.get(b.id) || [];
                          arr[idx] = el as HTMLSpanElement;
                          map.set(b.id, arr);
                        }}
                        className={`flex w-full ${posClass} cinematic-line`}
                        style={{
                          opacity: 0,
                          transform: "translate3d(0, 40px, 0)",
                          willChange: "transform, opacity",
                          fontSize: "clamp(1rem, 1.8vw, 1.15rem)",
                          lineHeight: 1.6,
                          color: "var(--color-bone)",
                          textShadow: "0 1px 18px rgba(10,12,11,0.92)",
                        }}
                      >
                        {line.text}
                      </span>
                    );
                  })}
                </div>
              )}

              {copy.specs.length > 0 && (
                <ul
                  className={`mt-8 flex flex-wrap gap-x-3 gap-y-2 ${al.inner.includes("text-center") ? "justify-center" : ""} ${isHero ? "hero-fade" : ""}`}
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
