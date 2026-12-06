import { useEffect, useRef } from "react";
import { observeSection } from "../lib/scroll";
import { getState } from "../lib/store";
import { setStyle } from "./cinema";

/* ============================================================
   MANIFESTO — the first words after the day.
   Scroll-scrubbed line reveal: each line rotates up out of a clipping
   edge with depth, then the supporting text follows. Deterministic,
   reversible, and no time-based animation.
   ============================================================ */

const LINES = ["Built to hold", "one line of light."];
const BODY =
  "A boathouse is a room that lets the water in. We let the sky in instead: a forty-metre slit along the ridge, so the sun writes one line across the floor every day. Everything we host happens inside it.";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

export default function Manifesto() {
  const sec = useRef<HTMLElement>(null);
  const lineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const bodyRef = useRef<HTMLParagraphElement>(null);
  const ruleRef = useRef<HTMLDivElement>(null);
  const kickRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = sec.current;
    if (!el) return;
    return observeSection(el, ({ progress: prog, visible }) => {
      if (!visible) return;
      const reduced = !getState().motionOn;
      setStyle(kickRef.current, "opacity", ease((prog - 0.02) / 0.12).toFixed(3));

      lineRefs.current.forEach((span, i) => {
        if (!span) return;
        const t = ease((prog - 0.08 - i * 0.14) / 0.3);
        if (reduced) {
          setStyle(span, "opacity", "1");
          setStyle(span, "transform", "none");
          return;
        }
        const rot = (1 - t) * -72;
        const y = (1 - t) * 105;
        setStyle(span, "transform", `translate3d(0, ${y.toFixed(2)}%, 0) rotateX(${rot.toFixed(2)}deg)`);
        setStyle(span, "opacity", clamp01(t * 1.6).toFixed(3));
      });

      const tb = ease((prog - 0.46) / 0.26);
      setStyle(ruleRef.current, "transform", `scaleX(${tb.toFixed(3)})`);
      setStyle(bodyRef.current, "opacity", tb.toFixed(3));
      setStyle(bodyRef.current, "transform", reduced ? "none" : `translate3d(0, ${((1 - tb) * 18).toFixed(1)}px, 0)`);
    });
  }, []);

  return (
    <section ref={sec} id="manifesto" aria-labelledby="manifesto-title" className="relative z-30 bg-ink" style={{ height: "calc(var(--scene-vh, 1svh) * 190)" }}>
      <div className="scene-frame sticky top-0 flex h-[100dvh] min-h-[100svh] max-h-[100dvh] items-center px-6 sm:px-12">
        <div className="mx-auto w-full max-w-6xl">
          <p ref={kickRef} className="mono mb-6 text-[0.62rem] tracking-[0.34em] text-amber-2 sm:text-[0.66rem]" style={{ opacity: 0 }}>
            NAUST · ØYSTESE · WHAT THE BUILDING IS FOR
          </p>
          <h2 id="manifesto-title" className="font-display leading-[0.92] tracking-[-0.02em] text-bone" style={{ fontSize: "clamp(2.5rem, 13vw, 7rem)" }}>
            {LINES.map((line, i) => (
              <span key={line} className="reveal-line">
                <span
                  ref={(n) => {
                    lineRefs.current[i] = n;
                  }}
                  style={{ opacity: 0, transform: "translate3d(0,105%,0) rotateX(-72deg)" }}
                >
                  {line}
                </span>
              </span>
            ))}
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-[0.5fr_1fr] sm:gap-14">
            <div ref={ruleRef} className="h-px w-full origin-left bg-amber/70 sm:mt-3" style={{ transform: "scaleX(0)" }} />
            <p ref={bodyRef} className="max-w-[52ch] text-[1.05rem] leading-[1.7] text-bone-2 sm:text-[1.15rem]" style={{ opacity: 0 }}>
              {BODY}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
