# NAUST — Scorecard

_Updated after the creative-direction overhaul (hero, manifesto reveal, Compose-your-hour takeover, material lab)._

Scored honestly after the realism, camera-spline, and interactive-art rebuild.

| Category | Score | Notes |
|---|---|---|
| Concept originality | 8.5 | The 40-metre ridge sundial idea is specific to this architecture and now carries seamlessly across both the 3D journey and the interactive studios below. |
| Art direction | 8 | Standing-seam zinc, tarred board-and-batten timber, glazed south gable, panoramic fjord glass, acoustic birch slats, misty Hardangerfjord terrain, and museum-grade dark interactive drafting canvases feel cohesive and distinctive. |
| Lighting & materials | 8 | Procedural paired albedo/bump/roughness PBR maps, PMREM fjord sky IBL, real PCF shadow maps, skylight-mullion ribbed floor light band, and clean ACES filmic grading with zero crushed blacks. |
| Motion & camera | 8 | Doorway-safe Catmull-Rom spline glides cleanly from the cove through the open 5.6 m timber water doors, down the glulam nave, and back out to the moonlit fjord without clipping. Tables & chairs assemble on springs and clear before the concert crowd. |
| Interaction & art | 8.5 | Live Solar Simulator (drag sky arc, seasons, layouts, jump to 3D), Acoustic Vault ray/standing-wave instrument with live Web Audio chords, Interactive Room Drafting Studio with 3D inspect jumps, cursor-lit Materiality Specimens, and hall click-to-chime ripples. |
| Sound | 7.5 | Generative Web Audio bed re-tuning per beat, velocity-reactive filter, and live harmonic chords tied to both the 3D hall and the interactive Sundial & Acoustic Vault studios. |
| Pacing | 8 | Clear act rhythm: 3D day-journey → Solar Instrument → Rooms & Materiality → Specifications → Acoustic Vault → Interactive Day Ledger → Gatherings Archive → FAQ → Request Ledger. |
| Copy & conversion | 8.5 | Specific Nordic voice, early & finale CTAs scrolling directly to `#request`, and a computed light-crossing prediction upon submission. |
| Accessibility | 8 | Semantic landmarks, hidden-until-focused skip links, scene menu (`M`), keyboard shortcuts (`1–8`), reduced-motion mode, audio captions/transcript, and full non-WebGL fallback. |
| Performance | 7.5 | Single persistent canvas, instanced trees/arches/chairs/pendants/crowd, DPR cap, adaptive quality tiers, pause-when-hidden. Real-device phone profiling still recommended. |

## This pass

- Landing-page band fixed at the source: the kicker `.chip` was a stretched flex item (`align-self: stretch`), painting its background across the viewport. Now content-width; left-aligned compositions use `items-start`.
- Hero: two-line headline rising with depth, staged supporting copy, falling-line scroll cue.
- Manifesto: scroll-scrubbed 3D line reveal; reversible; no timers.
- Compose your hour: pinned 360vh takeover; doors part along the glowing ridge seam; the real 3D hall is the environment; controls change sun, lanterns, furniture, crowd and rig in 3D. KEEP SCROLLING cue. Doors close on exit.
- Material lab: per-pixel grazing light over procedural height fields; scroll-driven lamp path + pointer override; mobile 2-column grid.
- Numbers: scroll-driven count-up.
- Fixed a latent NaN: first rAF timestamp could precede the seeded `performance.now()`, producing a negative dt.

## Cinematic pass

- **Rooms** rebuilt as a 3D dolly takeover (was a 2D line drawing + tabs). Four camera stops, four hours of light, letterbox, rail, per-room note.
- **Acoustic vault** rebuilt inside the real roof (was a 2D ray canvas). Strikes drive a light pulse along the instanced glulam via a shader uniform; cold moonlight key; playable by tap/drag; five sources.
- **Score**: composed engine (pads, felt motif, sub, air) with riser/impact swells on takeover entry.
- **Finishing**: anamorphic streak + takeover vignette; neutral grade during takeovers.
- **Fixed**: opaque sticky backgrounds hid the canvas; roof pulse ignored instance transforms (lit every frame at once); Compose did not re-engage on reverse scroll (hand-rolled observer); render-pause rule raced with takeover flags.

## Remaining honest limitations

- Timing-dependent behaviour (door easing feel, lamp damping) was verified by code and by deterministic `?qa=1` captures; this sandbox renders software WebGL at ~0.3 fps so real-time feel was not observed here.
- Audio could not be heard in this environment (no sound device); the graph is verified to build and schedule without errors, but the mix has not been listened to.
- Only headless Chromium was exercised. Firefox, Safari, iOS Safari, Edge and Android were not tested.
- Procedural 3D conifers and crowd silhouettes are stylised up close compared to hand-sculpted photogrammetry meshes (see `ASSETS_NEEDED.md`).
- Visual tuning was verified via headless Chrome + SwiftShader; bloom thresholds and frame pacing should be verified on a real discrete GPU and mid-range mobile device.
- `public/og-naust.jpg` and self-hosted WOFF2 fonts remain artist/ops handoffs listed in `ASSETS_NEEDED.md`.
