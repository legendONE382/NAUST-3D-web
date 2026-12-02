# Assets needed

Everything on the site is procedural today — textures are painted on
canvases at boot, geometry is built in code, and the score is
synthesised. The project runs with zero external assets. The following
are the assets a human artist would improve, in priority order, with the
exact spec each one needs and the procedural placeholder that stands in
for it now.

## 1. Hero / OG image — `public/og-naust.jpg`

- **Spec:** 1200 × 630 px, JPEG, sRGB, < 300 KB. A wide three-quarter
  exterior of the hall at dawn, the light band visible on the slipway,
  fjord and mountains behind. No text (the title is added by the
  platform).
- **Why:** the Open Graph / Twitter card. Right now `og:image` points at
  a file that does not exist, so shares render without an image.
- **Placeholder:** none — add the file and it is picked up automatically.

## 2. Favicon — `public/favicon.svg`

- **Spec:** 64 × 64 px SVG, one path. The ridge slit: a triangle (the
  hall profile) with a single vertical amber line through it, on ink.
- **Placeholder:** an inline `data:` SVG in `index.html` already does
  this job. A real file is only needed for Safari's pinned-tab icon.

## 3. Photography — gallery / spaces section

- **Spec:** 6–8 images, 1600 px on the long edge, JPEG, sRGB, shot on a
  35 mm at f/2.8–f/4, Kodak Portra 400 or equivalent, overcast or dawn
  light. Subjects: the ridge slit from inside; the band at noon; the
  table at 19:08; the truss at night; the water door open; the jetty.
- **Why:** the Spaces section is currently typographic. Real photography
  would carry it — but only if it is this building, in this light. Stock
  photography of other venues would actively damage the concept.
- **Placeholder:** the editorial panels in `src/components/Sections.tsx`
  are designed to hold the copy without images.

## 4. Material scans (optional, for close-ups)

- **Spec:** 2K albedo + roughness maps, tileable, for glulam, tarred
  cladding and board-marked concrete, photographed flat and orthographic.
- **Why:** the procedural canvas textures are convincing at distance but
  soft at close range. Scans would sharpen the ceremony and table beats
  where the camera is near the floor.
- **Placeholder:** `src/world/textures.ts` — `glulamTexture`,
  `claddingTexture`, `concreteTexture`.

## 5. Audio — none

- The score is fully generative (`src/lib/audio.ts`). If a human composer
  is engaged, the ask is a 90-second stem set (drone, strings, sub,
  water) at 55–65 Hz root, to be crossfaded per scene — but the
  generative bed already does this and costs nothing to load.

## 6. Fonts — self-hosted

- **Spec:** Instrument Serif (400, italic), Instrument Sans (400/500/600),
  IBM Plex Mono (400/500) as WOFF2, subset to Latin, served from
  `/fonts/`.
- **Why:** the site currently loads from Google Fonts, which is a
  third-party request and a render-blocking dependency. Self-hosting
  removes it and guarantees the type renders identically everywhere.
- **Placeholder:** the Google Fonts `<link>` in `index.html`.
