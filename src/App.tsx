import { useEffect, useRef, useState } from "react";
import { NaustAudio } from "./lib/audio";
import { frameLoop } from "./lib/frame";
import { NaustInput, TRACK_ID, trackPx } from "./lib/input";
import { NaustWorld } from "./world/NaustWorld";
import { BEATS } from "./world/story";
import { boot, getState, motion, setState, track, useStore } from "./lib/store";
import { initWebVitals } from "./lib/analytics";
import Preloader from "./components/Preloader";
import Story from "./components/Story";
import Manifesto from "./components/Manifesto";
import ComposeHour from "./components/ComposeHour";
import MaterialLab from "./components/MaterialLab";
import SpacesStudio from "./components/SpacesStudio";
import AcousticArt from "./components/AcousticArt";
import Finale from "./components/Finale";
import Fallback from "./components/Fallback";
import { Dock, Footer, SceneMenu, Spine, TopBar } from "./components/Chrome";
import { Numbers, TheDay, Chronicles, Faq } from "./components/Sections";

/**
 * When to stop rendering the 3D world.
 *
 * The canvas is fixed behind everything. It is worth rendering while
 *  - the story track is on screen (progress below the cover threshold), or
 *  - any pinned takeover has engaged (it drives the camera and light).
 *
 * Takeovers publish `motion.composer.active`; the flag is read fresh each
 * frame so there is no cached state that can get stuck, in either direction.
 */
function worldIsVisible(): boolean {
  if (motion.composer.active > 0.001 || motion.composer.camWeight > 0.001) return true;
  return motion.scrollY < trackPx();
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<NaustWorld | null>(null);
  const [webgl, setWebgl] = useState(true);
  // Created once. Stable identities keep child components from re-binding.
  const [audio] = useState(() => new NaustAudio());
  const [input] = useState(() => new NaustInput(!getState().motionOn));
  const s = useStore();

  /* ---------- one-time service setup (StrictMode safe) ---------- */
  useEffect(() => {
    let disposed = false;
    input.start();
    input.onFrame = (dt, t) => {
      if (getState().booting) return;
      const world = worldRef.current;
      if (!world) return;
      // Past the story the canvas is fully covered by opaque content: stop
      // spending GPU time on it. It resumes the moment the user scrolls back.
      if (!worldIsVisible()) { world.pause(); return; }
      world.update(dt, t);
    };

    // Initialize Core Web Vitals tracking
    const cleanupVitals = initWebVitals((metric) => {
      // Could send to analytics endpoint here
      track("web_vital", {
        name: metric.name,
        value: metric.value,
        rating: metric.rating,
      });
    });

    if (!worldRef.current && canvasRef.current) {
      try {
        const w = new NaustWorld(canvasRef.current, audio);
        if (w.init(!getState().motionOn)) {
          worldRef.current = w;
          w.setReducedMotion(!getState().motionOn);
          boot.webgl = true;
        } else {
          w.dispose();
          setState({ webgl: false, booting: false });
          setWebgl(false);
        }
      } catch (err) {
        console.warn("[naust] WebGL unavailable, showing static version", err);
        setState({ webgl: false, booting: false });
        setWebgl(false);
      }
    }

    const ready = () => {
      if (disposed) return;
      boot.p = 1;
      boot.done = true;
    };
    boot.p = 0.72;
    document.fonts?.ready.then(ready).catch(ready);
    const guard = window.setTimeout(ready, 2600);

    return () => {
      disposed = true;
      window.clearTimeout(guard);
      input.stop();
      input.onFrame = undefined;
      worldRef.current?.dispose();
      worldRef.current = null;
      cleanupVitals();
    };
  }, [input, audio]);

  /* ---------- scroll lock only while the preloader is up ---------- */
  useEffect(() => {
    document.body.style.overflow = s.booting ? "hidden" : "";
    if (!s.booting) track("first_scroll_ready");
    return () => { document.body.style.overflow = ""; };
  }, [s.booting]);

  useEffect(() => {
    input.setReduced(!s.motionOn);
    worldRef.current?.setReducedMotion(!s.motionOn);
    document.documentElement.dataset.motion = s.motionOn ? "on" : "off";
    frameLoop.invalidateLayout();
  }, [s.motionOn, input]);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setState({ motionOn: !preference.matches });
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  /* ---------- keyboard shortcuts (ignored while typing) ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(el.tagName))) return;
      const k = e.key.toLowerCase();
      if (k === "m") {
        setState({ menuOpen: !getState().menuOpen });
        audio.ui(getState().menuOpen ? "open" : "close");
      } else if (k === "g") {
        worldRef.current?.toggleGui();
      } else if (k === "escape") {
        setState({ menuOpen: false });
      } else if (/^[1-8]$/.test(e.key)) {
        const b = BEATS[Number(e.key) - 1];
        if (b) {
          input.scrollToProgress(b.start + 0.025);
          track("scene_jump", { scene: b.id, via: "keyboard" });
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [audio, input]);

  /* ---------- audio follows tab visibility ---------- */
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) audio.suspend();
      else audio.resume();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [audio]);

  const enterSite = (sound: boolean) => {
    setState({ booting: false });
    if (sound) {
      audio
        .enable()
        .then(() => {
          setState({ soundOn: true, soundCaption: BEATS[0].audio.caption });
          audio.pluck(0.9, [0, 7, 14, 19]);
        })
        .catch(() => setState({ soundOn: false }));
    }
    track("enter", { sound, webgl: boot.webgl });
  };

  // Services are passed as stable references; the world is read at click time.
  const props = { audio, input, world: worldRef };

  return (
    <>
      <a className="skip" href="#request">
        Skip the day — go straight to the request form
      </a>
      <a className="skip" href="#compose">
        Skip to Compose your hour
      </a>

      {webgl && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 block h-full w-full"
        />
      )}

      <p aria-live="polite" className="sr-only">
        {`Scene ${s.scene + 1} of 8: ${BEATS[s.scene].label}. ${BEATS[s.scene].clock}.`}
      </p>

      {webgl && <Story />}

      {webgl && s.booting && <Preloader onEnter={enterSite} />}

      <TopBar {...props} />
      <Spine input={input} />
      <Dock {...props} />
      <SceneMenu {...props} />

      <main>
        {webgl && (
          <div
            id={TRACK_ID}
            aria-hidden="true"
            style={{ height: `${trackPx()}px` }}
          />
        )}
        {webgl ? (
          <>
            <Manifesto />
            <ComposeHour audio={audio} />
            <SpacesStudio audio={audio} input={input} />
            <MaterialLab />
            <Numbers />
            <AcousticArt audio={audio} />
            <TheDay audio={audio} input={input} />
            <Chronicles audio={audio} />
            <Faq />
            <Finale />
          </>
        ) : (
          <Fallback />
        )}
      </main>

      <Footer {...props} />
    </>
  );
}

