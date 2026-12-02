# NAUST — Creative Brief

## 0. Research (from knowledge; no live browsing of the reference sites)

Six reference points, three lines each:

- **Lusion** — big idea: physics as the interface. Memorable moment: a
  material that behaves like the real thing. Technique: custom shaders,
  heavy use of real-world simulation, restrained palettes.
- **Active Theory** — big idea: the product *is* the scene. Memorable
  moment: a single object you can orbit that tells the whole story.
  Technique: WebGL as a product configurator, cinematic camera moves.
- **Resn** — big idea: typography as architecture. Memorable moment:
  letters that behave like physical objects. Technique: MSDF text in 3D,
  per-character motion, strong grids.
- **Immersive Garden** — big idea: a world with rules. Memorable moment:
  entering a place that keeps its own time. Technique: persistent scene,
  scroll as a timeline, ambient sound.
- **Dogstudio** — big idea: restraint as luxury. Memorable moment: one
  perfect transition. Technique: minimal chrome, generous negative space,
  flawless easing.
- **Bruno Simon's portfolio** — big idea: navigation as play. Memorable
  moment: driving to the work. Technique: a navigable 3D world, physics,
  diegetic UI.

**What these sites do that a template cannot:** they have one idea that
only this subject could have, executed consistently in every material,
every sound and every easing curve. A template has a hero, three cards
and a footer. These have a world with physics, light and time.

**Cliché list (avoided):** floating blob · dark background with neon
gradient · particle cloud as the only visual · glass cards · centred hero
with two buttons · fade-up on everything · "revolutionary / seamless /
elevate" copy · purple-blue gradient text.

## 1. The big idea

**This building is a sundial for gatherings.** The ridge is open for forty
metres, so the sun draws one line of light across the slipway floor each
day — 05:12 on the north wall, 13:40 dead centre, 19:08 on the water
side. The scrollbar *is* that day. Everything else — camera, grade,
score, copy — is lit by the same single light source.

- **What it really is:** a marketing site for a fictional 1,240 m² event
  house on the Hardangerfjord.
- **Who it is for:** people planning a wedding, a launch or a concert for
  80–800 people who are tired of venues that look like hotel ballrooms.
- **What visitors should feel:** that this room has a clock in it, and
  that choosing the hour is choosing the photograph.
- **The single action:** request a date.

**Five concepts considered.** (1) A boat-house you sail into. (2) A
sundial — the ridge line is the gnomon. (3) A working slipway you load
in like a ship. (4) A tide table. (5) A lighthouse. Killed 1 and 3 as
too literal. **Picked 2** — it is the one idea that only this building
can have. Reskin test: swap the name for a hotel and the concept
collapses, because a hotel has no open ridge. Good.

## 2. The world

- **Physics:** one light source, moving on a fixed path. The slit is
  fixed; the earth moves. Scroll velocity bends the frame (warp,
  chromatic split) and swells the score's filter.
- **Materials:** glulam, tarred pine, standing-seam steel, board-marked
  concrete, water. Four colours: ink `#0A0C0B`, bone `#E8E2D4`, amber
  `#D9A05B`, fjord `#3F6B72`.
- **Light:** a designed rig — warm key through the slit, cold fill off
  the fjord, rim to separate the arches from the dark, lantern points
  over the tables, a cold spot for the night beat.
- **Scale:** the hall is 16 × 44 m, apex 12.6 m. The camera is always
  inside the roof or outside the walls — never clipping.
- **Time:** 05:12 → 03:12. Eight beats, loud/quiet alternating:
  quiet → **signature** → build → quiet → build → loud → quiet → finale.
- **Sound:** a generative bed that re-tunes per beat. No audio files.

**The verb is *aim*.** You aim the light with the pointer, you aim the
day with the scroll, you aim the hour with the form. Clicking the hall
makes it answer with a chord and a flare.

**Signature moment:** the line crosses the floor at 07:40 while the
headline warms under it and the score opens a fourth. That is the moment
people will record.

## 3. Storyboard

| # | Clock | Beat | Camera | Light | Sound |
|---|---|---|---|---|---|
| 1 | 05:12 | Arrival | Low, near the water, looking north at the gable | Dawn, sun 5° | Low drone, water |
| 2 | 07:40 | The line crosses | Inside, low, down the hall to the stage | Band 4 m wide, warming | A fourth opens |
| 3 | 11:26 | Load-in | High corner, tables assembling | Noon-white, hard | Workshop pulse |
| 4 | 17:44 | The quiet part | Floor level, toward the stage | Wide amber band | Strings, one held note |
| 5 | 19:08 | The table | Above the tables, down their length | Lanterns on | Low keys, glass |
| 6 | 22:15 | 800 standing | Wide, stage + crowd + truss | Cold rig beam | Sub bass, one kick |
| 7 | 02:36 | Back to the fjord | From the water, looking back | Moonlight, lanterns low | Water only |
| 8 | 03:12 | Your day | High wide, whole scene | First light again | Full chord, the offer |

Then solid DOM sections scroll **in front** of the canvas — Spaces,
Numbers, The Day, FAQ — and the request form closes it. The 3D journey
is the backdrop; the sections are the rooms you read in.

## 4. Design system

- **Type:** Instrument Serif (display, huge, tight) + Instrument Sans
  (body) + IBM Plex Mono (labels, times, specs). Scale contrast is the
  hierarchy: 12vw headlines against 0.66rem mono kickers.
- **Colour:** four, hard limit. Amber is reserved for the light and the
  call to action.
- **Motion:** one easing curve (`cubic-bezier(0.16,1,0.3,1)`) everywhere,
  back-out for assembly, plateaued beats so each scene gets a hold.
- **Copy voice:** dry, specific, Nordic. Numbers instead of adjectives.
  "800 standing." not "an unforgettable capacity."
- **Grade:** per-scene split-tone (cold shadows, warm highlights), film
  grain, halation on the bright band only, vignette for negative space.

## 5. Conversion

One-line value proposition: **"One room. One light. Ask for the hour."**
Primary CTA in the top bar within 5 seconds and again at the finale.
The form is three fieldsets on one page — occasion, month, where to send
the light — and it answers back with a computed prediction: the hour the
line crosses the middle of the floor in the chosen month, how wide it
will be, and which side it comes off. Proof (ledger, voices, building
specs) appears as scenes inside the world, never as a card grid.

## 6. Accessibility

WCAG 2.2 AA. Semantic landmarks and real headings; all content exists in
the DOM, not only in the canvas. Skip links, a scene menu (M), keyboard
shortcuts (1–8), screen-reader announcements on scene change, visible
focus, 44px targets, 4.5:1 text contrast over the scene (scrims behind
captions, text shadow, and the light-mask only ever *warms* the type —
it can never erase it). A designed reduced-motion mode: calm camera, no
warp, no parallax, no flashing. A manual motion toggle. An audio
transcript. A full static version when WebGL is unavailable.

## 7. Performance

One persistent canvas, no page reloads. DPR capped at 2. GPU-tier
detection with adaptive quality (resolution, MSAA samples, halation,
mote count) and automatic step-down if the frame rate drops. Instancing
for chairs, rocks, grass, pendants and crowd. The render loop pauses
when the tab is hidden. First meaningful visual is the preloader, which
is instant; the world builds behind it.
