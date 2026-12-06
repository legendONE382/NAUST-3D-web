import { useEffect, useRef, useState } from "react";
import { boot, getState, setState } from "../lib/store";
import { FACTS } from "../content";

/**
 * The preloader teaches the signature mechanic before the site does:
 * a band of light crosses the wordmark. Opt-in audio lives here, once.
 */
export default function Preloader({ onEnter }: { onEnter: (sound: boolean) => void }) {
  const [pct, setPct] = useState(0);
  const markRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "leaving">("loading");
  const phaseRef = useRef<"loading" | "ready" | "leaving">("loading");

  // One stable loop. React is only touched when the displayed integer changes,
  // so the preloader never re-renders at 60 fps.
  useEffect(() => {
    let raf = 0;
    let lastPct = -1;
    const t0 = performance.now();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const el = (performance.now() - t0) / 1000;
      const p = Math.min(1, boot.p * 0.75 + Math.min(1, el / 0.85) * 0.25);
      const rounded = Math.round(p * 100);
      if (rounded !== lastPct) {
        lastPct = rounded;
        setPct(rounded);
      }
      if (markRef.current) markRef.current.style.setProperty("--lit", `${p * 118 - 6}%`);
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
      if (p >= 1 && boot.done && phaseRef.current === "loading") {
        phaseRef.current = "ready";
        setPhase("ready");
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const enter = (sound: boolean) => {
    if (phaseRef.current === "leaving") return;
    phaseRef.current = "leaving";
    setPhase("leaving");
    onEnter(sound);
    window.setTimeout(() => setState({ booting: false }), 880);
  };

  const skip = () => {
    setState({ skipped: true });
    enter(false);
  };

  // Keep the Enter buttons reachable by keyboard the moment loading finishes.
  useEffect(() => {
    if (phase !== "ready") return;
    const btn = document.querySelector<HTMLButtonElement>("[data-enter-sound]");
    btn?.focus({ preventScroll: true });
  }, [phase]);

  if (!getState().booting) return null;

  return (
    <div
      className="grain fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden bg-ink px-6 py-6 transition-opacity duration-700 sm:px-10 sm:py-8"
      style={{ opacity: phase === "leaving" ? 0 : 1 }}
      role="dialog"
      aria-label="Loading NAUST"
    >
      <div className="flex items-baseline justify-between">
        <p className="mono text-[0.66rem] tracking-[0.42em] text-bone-2">{FACTS.place.toUpperCase()}</p>
        <p className="mono text-[0.66rem] tracking-[0.28em] text-bone-2">EST. {FACTS.built}</p>
      </div>

      <div className="flex flex-col items-start gap-6">
        <div ref={markRef} className="lit relative select-none">
          <span className="font-display leading-[0.82] tracking-[-0.02em]" style={{ fontSize: "clamp(3rem, 19vw, 8rem)" }}>
            <span>NAUST</span>
          </span>
        </div>
        <div className="w-full max-w-[34rem]">
          <div className="mb-3 h-px w-full bg-ink-3">
            <div
              ref={barRef}
              className="h-px origin-left bg-amber"
              style={{ transform: "scaleX(0)", transition: "transform 120ms linear" }}
            />
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <p className="mono text-[0.68rem] leading-relaxed tracking-[0.18em] text-bone-2">
              {phase === "loading"
                ? "BUILDING THE HALL · 1,240 m² · NO COLUMNS"
                : "READY · ONE DAY OF LIGHT LOADED"}
            </p>
            <p className="mono text-[0.68rem] tracking-[0.18em] text-bone">{pct}%</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            data-enter-sound
            onClick={() => enter(true)}
            disabled={phase !== "ready"}
            className="tap group flex items-center gap-3 border border-amber/70 bg-amber/10 px-6 py-3 text-[0.78rem] tracking-[0.2em] text-amber-2 uppercase transition-all duration-300 hover:bg-amber hover:text-ink disabled:opacity-30"
          >
            Enter with sound
            <span aria-hidden className="mono text-[0.7rem] opacity-70">↵</span>
          </button>
          <button
            onClick={() => enter(false)}
            disabled={phase !== "ready"}
            className="tap border border-ink-3 px-6 py-3 text-[0.78rem] tracking-[0.2em] text-bone-2 uppercase transition-colors duration-300 hover:border-bone-2 hover:text-bone disabled:opacity-30"
          >
            Enter quietly
          </button>
        </div>
        <div className="flex items-center justify-between gap-6">
          <p className="max-w-[42ch] text-[0.78rem] leading-relaxed text-bone-2">
            The whole site is one day, 05:12 to 03:12. Scroll to move the sun.
          </p>
          <button
            onClick={skip}
            className="mono shrink-0 text-[0.68rem] tracking-[0.22em] text-bone-2 uppercase underline decoration-ink-3 underline-offset-4 hover:text-bone"
          >
            Skip intro
          </button>
        </div>
      </div>
    </div>
  );
}
