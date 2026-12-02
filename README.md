# NAUST — an event house on the Hardangerfjord

A single-page, scroll-driven experience for a fictional event venue. The page
scroll is one day, 05:12 to 03:12. A 3D hall is rendered once in a persistent
canvas and driven by that scroll; the rest of the site (studios, specifications,
archive, request form) scrolls in front of it as ordinary, accessible HTML.

Built with React 19, Vite 7, TypeScript, Tailwind CSS 4, and Three.js. No image
or audio files are required: textures are generated at runtime and the score is
synthesised with the Web Audio API.

## Requirements

- Node.js 20.19+ or 22+ (Vite 7 requirement)
- npm 10+
- A browser with WebGL 2 for the full experience. Without WebGL the site serves
  a complete static version of the same content.

## Install and run

```bash
npm ci            # installs exactly the versions in package-lock.json
npm run dev       # http://localhost:5173
```

## Build and verify

```bash
npm run typecheck   # TypeScript, no emit
npm run build       # produces dist/index.html (single self-contained file)
npm run preview     # serves the production build locally
```

`dist/index.html` is fully self-contained (JavaScript and CSS are inlined), so
the build output can be hosted on any static host without a server.

## Deploy to Vercel

The repository includes `vercel.json`, so no dashboard configuration is needed.

1. Import the Git repository in Vercel (Add New → Project).
2. Vercel detects Vite. The configuration pins:
   - Install command: `npm ci`
   - Build command: `npm run build`
   - Output directory: `dist`
3. No environment variables are required. If you later add any, create them in
   the Vercel project settings, never in the repository. Copy `.env.example`
   to `.env.local` for local-only values; `.env*` files are git-ignored.

Or deploy from the command line after `npx vercel login`:

```bash
npx vercel --prod
```

## How the scroll works

- **Native scrolling is the foundation.** The site never intercepts wheel,
  touch or keyboard input. It reads `window.scrollY` and damps it for the 3D
  scene only.
- **One frame clock.** Viewport and section measurements run before animation
  state, then UI transforms, then WebGL. Adjacent scenes have isolated state;
  only the most-visible active scene controls the camera.
- **Stable scene sizes.** All pinned sections use the same viewport measurement,
  based on `svh` on touch devices. Focusing a control and opening the on-screen
  keyboard does not resize the whole page.
- **No forced resize jumps.** Resizing no longer calls `scrollTo` or clamps the
  reading position back to the end of the opening story. Native anchoring is retained.
- **Bounded, time-based scrubbing.** Animation follows the native position with
  a short, frame-rate-independent response and at most 96px of lag. Reduced motion
  follows it immediately. The page itself is never translated or wheel-intercepted.
- **Continuous fades.** Overlays dissolve over the last part of the track
  instead of switching off at a threshold.
- **Rendering stops when hidden.** Once the solid content covers the canvas,
  the 3D world stops rendering until the user scrolls back.
- **Adaptive rendering stays adaptive.** Successive slow-frame windows reduce
  resolution and effects rather than disabling adaptation after the first downgrade.
  Shadows are cached between light/layout changes; the lowest tier skips bloom.
- **Touch scrolling is separate from interaction.** A vertical swipe does not
  move the camera or trigger repeated acoustic strikes. The hour slider uses
  the native range control without pointer capture.

## The journey

Every major section is a **pinned takeover**: it holds the viewport, drives the real 3D
hall (camera, sun, lanterns, furniture, crowd) through `motion.composer`, and draws
cinema letterbox bars. Scroll scrubs everything; nothing is time-based, so it is fully
reversible and works with wheel, trackpad, touch and keyboard.

1. **The day** — the 3D track (05:12 → 03:12).
2. **Manifesto** — scroll-scrubbed typographic reveal.
3. **Compose your hour** — doors part along the ridge seam; hour, month and room
   controls re-light the real hall.
4. **The rooms** — a dolly through the nine portal frames. Each of the four rooms
   arrives in its own hour, from morning nave to the night-time quay.
5. **Material lab** — a grazing lamp passes over five procedural surfaces.
6. **Specifications** — scroll-driven count-up.
7. **The roof is the instrument** — the camera rises into the vault. Tap or drag to
   strike the room: a pulse of light runs the length of the glulam frames, stage to
   water door, and fades with the decay. Choose a source to change the note.
8. The day ledger, gatherings, FAQ, request.

### The score

Synthesised live (no audio files): a string pad on each scene's chord, a sparse felt
motif, a sub tuned to the root, and a water/room-tone bed — through two convolvers and
a bus compressor. Takeovers fire a riser-and-impact swell; each new room plays a note;
the acoustic vault is playable. Opt-in at the preloader.

### Cinema finishing

Letterbox bars, an anamorphic streak on the brightest highlights and a tighter vignette
all rise together during a takeover (one `uCinema` uniform in the post shader).

### Scrolling regression tests

```bash
node scripts/test-scroll.mjs
npm run typecheck
npm run build
npm run preview -- --port 4173
```

With Playwright installed in a separate QA environment, run
`scripts/test-scroll-browser.mjs`. Set `PLAYWRIGHT_MODULE` to that installation's
`playwright/index.mjs` path and optionally set `TEST_ENGINES=chromium,firefox,webkit`
and `TEST_URL`. Browser tests use the served production build with normal damping,
not a special instant-animation query parameter. Reports/screenshots go in
`test-results/` (git-ignored). See `SCROLL_TESTS.md` for the tested scope.

## Controls

| Input | What it does |
|---|---|
| Scroll | Moves through the day, 05:12 to 03:12. |
| Pointer | Aims the light; the camera leans with it. |
| Click or tap the hall | Plays a chord and a flare of light. |
| `M` or `1`–`8` | Opens the scene menu or jumps to a scene. |
| `G` | Opens the lighting rig panel. |
| Motion toggle (header) | Switches between full and reduced motion. |

## Accessibility

- Semantic landmarks, one `h1`, and real headings in every section.
- Skip links (hidden until focused), keyboard shortcuts, and a scene menu.
- Visible focus rings on every interactive element.
- Reduced-motion mode (`prefers-reduced-motion` or the header toggle) removes
  camera drift, parallax, warp and chromatic effects.
- Every text overlay sits on a scrim or text shadow to keep contrast readable.
- The 3D scene is decorative (`aria-hidden`); all information is in the DOM.
- Audio is opt-in at the preloader and has a transcript in the footer.

## Project layout

```
index.html               document, metadata, JSON-LD, noscript content
vercel.json              Vercel build and security headers
src/
  App.tsx                composition and service lifecycle
  content.ts             all copy and facts
  index.css              design tokens and global styles
  lib/                   scroll input, store, generative audio
  world/                 3D scene: hall, materials, shaders, timeline, renderer
  components/            overlays, studios, sections, preloader, finale
```

## Documentation

- `CREATIVE_BRIEF.md` — concept, world, storyboard, design system
- `ASSETS_NEEDED.md` — assets a human artist or ops team should supply
- `SCORECARD.md` — honest assessment and known limitations
