import { useEffect, useRef, useState, type RefObject } from "react";
import { getState, motion, setState, track, useStore } from "../lib/store";
import { frameLoop } from "../lib/frame";
import { setStyle } from "./cinema";
import { BEATS, SCENE_COUNT } from "../world/story";
import { FACTS, KEYS, SCENES } from "../content";
import { NaustAudio } from "../lib/audio";
import { NaustInput } from "../lib/input";
import type { NaustWorld } from "../world/NaustWorld";

interface Props {
  audio: NaustAudio;
  input: NaustInput;
  world: RefObject<NaustWorld | null>;
}

/** 0 while the story is playing, easing to 1 as the solid sections take over. */
function fadeOut(p: number) {
  const t = Math.min(1, Math.max(0, (p - 0.972) / 0.024));
  return t * t * (3 - 2 * t);
}

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: getState().motionOn ? "smooth" : "auto", block: "start" });
}

function Icon({ kind }: { kind: "sound" | "soundOff" | "motion" | "motionOff" | "menu" | "grid" }) {
  const c = "currentColor";
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden fill="none" stroke={c} strokeWidth="1.3">
      {kind === "sound" && <path d="M2 6h2l3-2.5v9L4 10H2zM10 5.2c1.4 1.6 1.4 4 0 5.6M12.4 3.4c2.3 2.6 2.3 6.6 0 9.2" />}
      {kind === "soundOff" && <path d="M2 6h2l3-2.5v9L4 10H2zM10.5 5.5l4 5M14.5 5.5l-4 5" />}
      {kind === "motion" && <path d="M3 2.5v11M13 2.5v11M6 8h4M8 6v4" />}
      {kind === "motionOff" && <path d="M3 2.5v11M13 2.5v11M6 8h4" />}
      {kind === "menu" && <path d="M2 4.5h12M2 8h12M2 11.5h12" />}
      {kind === "grid" && <path d="M2.5 2.5h11v11h-11zM6 2.5v11M10 2.5v11M2.5 6h11M2.5 10h11" />}
    </svg>
  );
}

function TimeDisplay() {
  const clockRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let last = -1;
    return frameLoop.subscribe(() => {
      const p = motion.smooth;
      if (p === last) return;
      last = p;
      const dayMin = 5 * 60 + 12 + p * (24 * 60 - (5 * 60 + 12) + 3 * 60 + 12);
      const hh = String(Math.floor(dayMin / 60) % 24).padStart(2, "0");
      const mm = String(Math.floor(dayMin % 60)).padStart(2, "0");
      setStyle(clockRef.current, "textContent", `${hh}:${mm}`);
    });
  }, []);
  return (
    <span ref={clockRef} className="mono text-[0.6rem] tracking-[0.24em] text-bone-2/80" aria-hidden>
      05:12
    </span>
  );
}

/* ------------------------------------------------------------------ */
export function TopBar({ audio, input, world }: Props) {
  const s = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const jumpRequest = () => {
    scrollToId("request");
    track("cta_click", { from: "topbar", target: "request_date" });
    audio.ui("open");
  };
  const closeMobileMenu = () => setMobileMenuOpen(false);
  const navItems = [
    ["compose", "Compose your hour"],
    ["spaces", "The rooms"],
    ["materials", "Material lab"],
    ["acoustics", "Acoustic vault"],
    ["chronicles", "Gatherings"],
    ["request", "Request a date"],
  ] as const;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50">
      <div className="scrim-t pointer-events-none absolute inset-x-0 top-0 h-28" />
      <nav
        aria-label="Primary"
        className="pointer-events-auto relative flex items-center justify-between gap-2 px-3 py-4 sm:gap-4 sm:px-8 sm:py-5"
      >
        <div className="flex items-baseline gap-8">
          <a
            href="#story"
            className="group flex items-baseline gap-3"
            onClick={(e) => {
              e.preventDefault();
              input.scrollToProgress(0);
            }}
          >
            <span className="font-display text-[1.6rem] leading-none tracking-tight text-bone">NAUST</span>
            <span className="mono hidden text-[0.6rem] tracking-[0.3em] text-bone-2 sm:inline">60.4°N</span>
          </a>
          <div className="hidden items-center gap-6 lg:flex">
            {[
              ["compose", "Compose"],
              ["spaces", "Spaces"],
              ["materials", "Materials"],
              ["acoustics", "Acoustics"],
              ["chronicles", "Gatherings"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  scrollToId(id);
                  audio.ui("tick");
                  track("nav_jump", { target: id });
                }}
                className="mono text-[0.64rem] tracking-[0.22em] text-bone-2 uppercase transition-colors hover:text-amber-2"
              >
                {label}
              </button>
            ))}
          </div>
          {/* Mobile time display */}
          <div className="lg:hidden ml-2">
            <TimeDisplay />
          </div>
          {/* Mobile hamburger menu button */}
          <button
            className="lg:hidden tap flex h-11 w-11 items-center justify-center border bg-ink/40 backdrop-blur-[2px] transition-colors duration-300 border-ink-3 text-bone-2 hover:border-bone-2 hover:text-bone"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            <Icon kind="menu" />
          </button>
        </div>
        <div className="flex items-center gap-1 sm:gap-3">
          <button
            onClick={jumpRequest}
            aria-label="Request a date"
            className="tap whitespace-nowrap border border-amber/60 bg-ink/40 px-3.5 py-2.5 text-[0.66rem] tracking-[0.18em] text-amber-2 uppercase transition-colors duration-300 hover:bg-amber hover:text-ink sm:px-5 sm:text-[0.68rem] sm:tracking-[0.2em]"
          >
            <span className="hidden sm:inline">Request a date</span>
            <span className="sm:hidden">Enquire</span>
          </button>
          <IconBtn
            label={s.soundOn ? "Mute the score" : "Play the score"}
            active={s.soundOn}
            onClick={() => {
              if (!s.soundOn) {
                audio.enable().then(() => {
                  setState({ soundOn: true, soundCaption: BEATS[s.scene].audio.caption });
                  audio.ui("open");
                });
              } else {
                audio.setMute(true);
                setState({ soundOn: false, soundCaption: "Silent" });
              }
            }}
            icon={s.soundOn ? "sound" : "soundOff"}
          />
          <IconBtn
            label={s.motionOn ? "Reduce motion" : "Restore motion"}
            active={!s.motionOn}
            onClick={() => {
              const on = !s.motionOn;
              setState({ motionOn: on });
              world.current?.setReducedMotion(!on);
              input.setReduced(!on);
              track(on ? "motion_restored" : "motion_reduced");
              audio.ui("tick");
            }}
            icon={s.motionOn ? "motion" : "motionOff"}
          />
          <IconBtn
            label="Scene menu (M)"
            active={s.menuOpen}
            onClick={() => {
              setState({ menuOpen: !s.menuOpen });
              audio.ui(s.menuOpen ? "close" : "open");
            }}
            icon="menu"
          />
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-[60] flex" role="dialog" aria-label="Navigation menu">
          <button
            aria-label="Close navigation menu"
            className="absolute inset-0 cursor-default bg-ink/88 backdrop-blur-[3px]"
            onClick={closeMobileMenu}
          />
          <div className="relative w-full max-w-sm m-auto my-auto bg-ink border border-ink-3 rounded-lg overflow-hidden shadow-2xl" style={{ maxHeight: "90vh" }}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-ink-3">
              <span className="font-display text-[1.4rem] text-bone">NAUST</span>
              <button
                onClick={closeMobileMenu}
                className="tap flex h-10 w-10 items-center justify-center border bg-ink/40 backdrop-blur-[2px] border-ink-3 text-bone-2 hover:border-bone-2 hover:text-bone rounded"
                aria-label="Close menu"
              >
                <Icon kind="menu" />
              </button>
            </div>
            <nav className="flex flex-col overflow-y-auto max-h-[80vh]" aria-label="Main navigation">
              <div className="px-4 py-3 border-b border-ink-3">
                <button
                  onClick={() => {
                    closeMobileMenu();
                    jumpRequest();
                  }}
                  className="tap w-full flex items-center justify-center gap-3 border border-amber/60 bg-amber/10 px-5 py-3 text-[0.7rem] tracking-[0.18em] text-amber-2 uppercase transition-colors duration-300 hover:bg-amber hover:text-ink"
                >
                  Request a date
                  <span aria-hidden>→</span>
                </button>
              </div>
              <ul className="flex flex-col" role="list">
                {navItems.map(([id, label]) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => {
                        closeMobileMenu();
                        scrollToId(id);
                        audio.ui("tick");
                        track("nav_jump", { target: id, from: "mobile_drawer" });
                      }}
                      className="tap w-full flex items-center justify-between gap-4 px-4 py-3.5 text-left border-b border-ink-3 transition-colors hover:bg-ink-2"
                    >
                      <span className="font-display text-[1.2rem] leading-none text-bone">{label}</span>
                      <span className="mono text-[0.55rem] tracking-[0.15em] text-bone-2/60 uppercase">↓</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="px-4 py-4 border-t border-ink-3">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="mono text-[0.55rem] tracking-[0.2em] text-bone-2/70 uppercase">Sound</span>
                    <button
                      onClick={() => {
                        if (!s.soundOn) {
                          audio.enable().then(() => {
                            setState({ soundOn: true, soundCaption: BEATS[s.scene].audio.caption });
                            audio.ui("open");
                          });
                        } else {
                          audio.setMute(true);
                          setState({ soundOn: false, soundCaption: "Silent" });
                        }
                        audio.ui("tick");
                      }}
                      className={`tap flex h-7 w-7 items-center justify-center border transition-colors ${
                        s.soundOn ? "border-amber/60 text-amber-2" : "border-ink-3 text-bone-2 hover:border-bone-2 hover:text-bone"
                      }`}
                      aria-label={s.soundOn ? "Mute the score" : "Play the score"}
                      aria-pressed={s.soundOn}
                    >
                      <Icon kind={s.soundOn ? "sound" : "soundOff"} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="mono text-[0.55rem] tracking-[0.2em] text-bone-2/70 uppercase">Motion</span>
                    <button
                      onClick={() => {
                        const on = !s.motionOn;
                        setState({ motionOn: on });
                        world.current?.setReducedMotion(!on);
                        input.setReduced(!on);
                        track(on ? "motion_restored" : "motion_reduced");
                        audio.ui("tick");
                      }}
                      className={`tap flex h-7 w-7 items-center justify-center border transition-colors ${
                        s.motionOn ? "border-ink-3 text-bone-2" : "border-amber/60 text-amber-2"
                      }`}
                      aria-label={s.motionOn ? "Reduce motion" : "Restore motion"}
                      aria-pressed={!s.motionOn}
                    >
                      <Icon kind={s.motionOn ? "motion" : "motionOff"} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="mono text-[0.55rem] tracking-[0.2em] text-bone-2/70 uppercase">Scenes</span>
                    <button
                      onClick={() => {
                        setState({ menuOpen: !s.menuOpen });
                        audio.ui(s.menuOpen ? "close" : "open");
                        closeMobileMenu();
                      }}
                      className={`tap flex h-7 w-7 items-center justify-center border transition-colors ${
                        s.menuOpen ? "border-amber/60 text-amber-2" : "border-ink-3 text-bone-2 hover:border-bone-2 hover:text-bone"
                      }`}
                      aria-label="Scene menu"
                      aria-pressed={s.menuOpen}
                    >
                      <Icon kind="menu" />
                    </button>
                  </div>
                </div>
                <p className="mono mt-4 text-[0.55rem] tracking-[0.2em] text-bone-2/70 text-center">
                  ESC TO CLOSE · 1–8 SCENE SHORTCUTS
                </p>
              </div>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}

function IconBtn({
  label,
  onClick,
  icon,
  active,
}: {
  label: string;
  onClick: () => void;
  icon: "sound" | "soundOff" | "motion" | "motionOff" | "menu" | "grid";
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`tap flex h-11 w-11 items-center justify-center border bg-ink/40 backdrop-blur-[2px] transition-colors duration-300 ${
        active ? "border-amber/60 text-amber-2" : "border-ink-3 text-bone-2 hover:border-bone-2 hover:text-bone"
      }`}
    >
      <Icon kind={icon} />
    </button>
  );
}

/* ------------------------------------------------------------------ */
export function Spine({ input }: { input: NaustInput }) {
  const s = useStore();
  const wrapRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef<HTMLParagraphElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let last = -1;
    return frameLoop.subscribe(() => {
      const p = motion.smooth;
      if (p === last) return;
      last = p;
      const dayMin = 5 * 60 + 12 + p * (24 * 60 - (5 * 60 + 12) + 3 * 60 + 12);
      const hh = String(Math.floor(dayMin / 60) % 24).padStart(2, "0");
      const mm = String(Math.floor(dayMin % 60)).padStart(2, "0");
      setStyle(clockRef.current, "textContent", `${hh}:${mm}`);
      setStyle(fillRef.current, "transform", `scaleY(${p})`);
      if (wrapRef.current) {
        const show = 1 - fadeOut(motion.progress);
        setStyle(wrapRef.current, "opacity", show.toFixed(3));
        setStyle(wrapRef.current, "visibility", show > 0.001 ? "visible" : "hidden");
        wrapRef.current.inert = show <= 0.05;
      }
    });
  }, []);

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none fixed top-1/2 right-7 z-40 hidden -translate-y-1/2 flex-col items-end gap-4 md:flex"
    >
      <p ref={clockRef} className="mono text-[0.7rem] tracking-[0.24em] text-bone-2">
        05:12
      </p>
      <div className="pointer-events-auto flex flex-col items-end gap-2.5">
        {BEATS.map((b, i) => (
          <button
            key={b.id}
            onClick={() => {
              input.scrollToProgress(b.start + 0.025);
              track("scene_jump", { scene: b.id, via: "spine" });
            }}
            aria-label={`Go to scene ${i + 1}: ${b.label}`}
            className="group flex h-5 items-center gap-3"
          >
            <span
              className={`mono text-[0.62rem] tracking-[0.2em] transition-all duration-500 ${
                s.scene === i ? "text-amber-2 opacity-100" : "text-bone-2 opacity-0 group-hover:opacity-100"
              }`}
            >
              {b.label}
            </span>
            <span
              className={`h-px transition-all duration-500 ${
                s.scene === i ? "w-8 bg-amber" : "w-4 bg-bone-2/50 group-hover:w-6 group-hover:bg-bone"
              }`}
            />
          </button>
        ))}
      </div>
      <div className="relative h-24 w-px bg-ink-3">
        <div ref={fillRef} className="absolute inset-x-0 top-0 h-full origin-top bg-amber/70" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function Dock({ audio, input, world }: Props) {
  const s = useStore();
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let last = -1;
    return frameLoop.subscribe(() => {
      if (motion.progress === last) return;
      last = motion.progress;
      if (dockRef.current) {
        const show = 1 - fadeOut(motion.progress);
        setStyle(dockRef.current, "opacity", show.toFixed(3));
        setStyle(dockRef.current, "visibility", show > 0.001 ? "visible" : "hidden");
        dockRef.current.inert = show <= 0.05;
      }
    });
  }, []);

  return (
    <div
      ref={dockRef}
      className="pointer-events-none fixed bottom-0 left-0 z-40 flex w-full flex-col gap-2 px-5 pb-4 sm:px-8 sm:pb-5"
    >
      <div className="scrim-b pointer-events-none absolute inset-x-0 bottom-0 h-36" />
      {/* Mobile: simplified score display */}
      <p className="lg:hidden mono relative text-[0.6rem] tracking-[0.16em] text-bone-2/80 text-center">
        {s.soundOn ? `♪ ${BEATS[s.scene].audio.caption}` : "♪ Silent — tap speaker in menu"}
      </p>
      {/* Desktop: full score display */}
      <p className="hidden lg:block mono relative text-[0.64rem] tracking-[0.18em] text-bone-2">
        {s.soundOn ? `SCORE · ${BEATS[s.scene].audio.caption.toUpperCase()}` : "SCORE · SILENT — press speaker to listen"}
      </p>
      <div className="pointer-events-auto relative flex flex-wrap items-center gap-2">
        {/* Mobile: only Compose CTA (most important action) */}
        <button
          onClick={() => {
            scrollToId("compose");
            audio.ui("open");
          }}
          className="tap lg:hidden w-full mono border border-amber/40 bg-ink/50 px-4 py-2.5 text-[0.64rem] tracking-[0.2em] text-amber-2 uppercase transition-colors hover:border-amber hover:bg-amber hover:text-ink"
        >
          Compose your hour ↓
        </button>
        {/* Desktop: all controls */}
        <div className="hidden lg:flex flex-wrap items-center gap-2">
          <button
            onClick={() => input.scrollToProgress(0.01)}
            className="tap mono border border-ink-3 bg-ink/50 px-3 py-2 text-[0.64rem] tracking-[0.2em] text-bone-2 uppercase backdrop-blur-[2px] transition-colors hover:border-bone-2 hover:text-bone"
          >
            ↑ Dawn
          </button>
          <button
            onClick={() => {
              scrollToId("compose");
              audio.ui("open");
            }}
            className="tap mono border border-amber/40 bg-ink/50 px-3 py-2 text-[0.64rem] tracking-[0.2em] text-amber-2 uppercase transition-colors hover:border-amber hover:bg-amber hover:text-ink"
          >
            Compose your hour ↓
          </button>
          <button
            onClick={() => world.current?.toggleGui()}
            className="tap mono border border-ink-3 bg-ink/50 px-3 py-2 text-[0.64rem] tracking-[0.2em] text-bone-2 uppercase backdrop-blur-[2px] transition-colors hover:border-bone-2 hover:text-bone"
          >
            Rig · G
          </button>
          <span className="mono text-[0.6rem] tracking-[0.18em] text-bone-2/60 uppercase">
            {s.quality} · {Math.round(motion.fps)} fps
          </span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function SceneMenu({ audio, input }: Props) {
  const s = useStore();
  const firstRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (s.menuOpen) {
      firstRef.current?.focus({ preventScroll: true });
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") setState({ menuOpen: false });
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
  }, [s.menuOpen]);

  if (!s.menuOpen) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-5" role="dialog" aria-label="Jump to a scene">
      <button
        aria-label="Close scene menu"
        className="absolute inset-0 cursor-default bg-ink/88 backdrop-blur-[3px]"
        onClick={() => setState({ menuOpen: false })}
      />
      <div className="relative max-h-[86vh] w-full max-w-2xl overflow-y-auto py-4">
        <p className="mono mb-4 text-[0.66rem] tracking-[0.3em] text-bone-2">ONE DAY · {SCENE_COUNT} 3D SCENES</p>
        <ul className="flex flex-col">
          {BEATS.map((b, i) => (
            <li key={b.id}>
              <button
                ref={i === 0 ? firstRef : undefined}
                onClick={() => {
                  input.scrollToProgress(b.start + 0.025);
                  setState({ menuOpen: false });
                  track("scene_jump", { scene: b.id, via: "menu" });
                  audio.ui("tick");
                }}
                className={`tap group flex w-full items-baseline gap-5 border-b border-ink-3 py-2.5 text-left transition-colors duration-300 hover:bg-ink-2 ${
                  s.scene === i ? "text-amber-2" : "text-bone"
                }`}
              >
                <span className="mono w-6 shrink-0 text-[0.66rem] opacity-60">{KEYS[b.id] ?? i + 1}</span>
                <span className="font-display text-[1.55rem] leading-tight sm:text-[1.95rem]">{b.label}</span>
                <span className="mono ml-auto shrink-0 text-[0.66rem] opacity-60">{b.clock}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {[
            ["compose", "Compose your hour"],
            ["spaces", "The rooms"],
            ["materials", "Material lab"],
            ["acoustics", "Acoustic vault"],
            ["request", "Request a date"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setState({ menuOpen: false });
                scrollToId(id);
                audio.ui("open");
              }}
              className="tap mono border border-ink-3 px-3.5 py-2 text-[0.64rem] tracking-[0.18em] text-amber-2 uppercase hover:border-amber hover:bg-amber hover:text-ink"
            >
              {label} ↓
            </button>
          ))}
        </div>
        <p className="mono mt-5 text-[0.62rem] tracking-[0.2em] text-bone-2/70">
          ESC TO CLOSE · {SCENES.length} SCENES · 1–8 AS SHORTCUTS
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function Footer({ audio }: Props) {
  return (
    <footer className="relative z-30 border-t border-ink-3 bg-ink px-5 pt-16 pb-12 sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-display mb-4 text-2xl text-bone">Find us</p>
            <p className="text-[0.9rem] leading-relaxed text-bone-2">{FACTS.address}</p>
            <p className="mono mt-3 text-[0.68rem] tracking-[0.16em] text-bone-2">
              60.4032 N · 6.1742 E · {FACTS.drive}
            </p>
          </div>
          <div>
            <p className="font-display mb-4 text-2xl text-bone">Talk to Dag</p>
            <p className="text-[0.9rem] leading-relaxed text-bone-2">
              He answers the phone between 08:00 and 17:00, and most of the rest of it.
            </p>
            <a
              href={`tel:${FACTS.phone.replace(/\s/g, "")}`}
              onClick={() => track("cta_click", { from: "footer", target: "phone" })}
              className="tap mt-3 block text-[0.95rem] text-amber-2 underline decoration-ink-3 underline-offset-4 hover:decoration-amber"
            >
              {FACTS.phone}
            </a>
            <a
              href={`mailto:${FACTS.email}`}
              onClick={() => track("cta_click", { from: "footer", target: "email" })}
              className="tap block text-[0.95rem] text-amber-2 underline decoration-ink-3 underline-offset-4 hover:decoration-amber"
            >
              {FACTS.email}
            </a>
          </div>
          <div>
            <p className="font-display mb-4 text-2xl text-bone">How the site works</p>
            <ul className="flex flex-col gap-1.5">
              {[
                "Scroll: the scrollbar is one day.",
                "Pointer: you aim the light.",
                "Click: the hall answers with a chord.",
                "G: the lighting rig. M: the scenes.",
              ].map((t) => (
                <li key={t} className="mono text-[0.68rem] leading-relaxed tracking-[0.1em] text-bone-2">
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-display mb-4 text-2xl text-bone">Accessibility</p>
            <p className="text-[0.86rem] leading-relaxed text-bone-2">
              Built to WCAG 2.2 AA. Everything is real HTML; the hall is decoration. Press the pause button in the
              header for a calm version, or use the scene menu to jump without scrolling.
            </p>
            <button
              onClick={() => {
                scrollToId("request");
                track("cta_click", { from: "footer", target: "request_date" });
                audio.ui("open");
              }}
              className="tap mt-4 border border-amber/60 px-5 py-2.5 text-[0.68rem] tracking-[0.2em] text-amber-2 uppercase transition-colors hover:bg-amber hover:text-ink"
            >
              Request a date
            </button>
          </div>
        </div>

        <div className="hairline" />

        <div className="flex flex-col gap-3">
          <p className="mono text-[0.62rem] leading-relaxed tracking-[0.16em] text-bone-2/70">
            AUDIO TRANSCRIPT — {`"${FACTS.name}"`} IS SCORED LIVE BY YOUR BROWSER. NO AUDIO FILES ARE LOADED.
          </p>
          <p className="max-w-[75ch] text-[0.84rem] leading-relaxed text-bone-2">
            A low drone sits under the whole site and re-tunes itself at every scene: a fourth opens as the line of
            light crosses the floor, the filter closes for the ceremony, a sub-bass enters for the 800-person night,
            and only water remains at 02:36. Scrolling swells the filter; clicking the hall plucks a chord in the
            current key.
          </p>
          <div className="hairline my-2" />
          <p className="mono text-[0.62rem] tracking-[0.16em] text-bone-2/70">
            NAUST IS A FICTIONAL VENUE. DESIGN, CODE, WORDS AND SCORE — ONE STUDIO OF ONE · {FACTS.org} ·{" "}
            {FACTS.architect}
          </p>
        </div>
      </div>
    </footer>
  );
}
