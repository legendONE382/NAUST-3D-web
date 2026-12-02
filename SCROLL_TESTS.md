# Scrolling Fix And Verification

This pass preserves the venue, lighting, music, scene order and interactions.
It replaces conflicting animation loops rather than adding a wheel interceptor.

## Implemented

- One ordered animation clock: input, cached layout reads, section updates, UI,
  WebGL. The clock suspends when the tab is hidden.
- Independent takeover drafts with a single visible owner. An outgoing section
  cannot reset the incoming section, including during rapid reverse scrolling.
- Short, frame-rate-independent animation following, with a bounded 96px lag.
  The browser remains responsible for scrolling, momentum and keyboard behavior.
- No `scrollTo` on resize. This removes the bug that clamped any position far
  down the page back to the end of the opening track.
- One stable viewport basis for all pinned sections, with keyboard protection
  on touch devices. Normal desktop resizes and rotation refresh measurements.
- Transform-only cinema bars, cached DOM bounds, and change-only text writes.
- Material-lighting work is lazy, visibility-gated, capped and adapted to CPU cost.
- GPU pixel budgets, persistent adaptive quality, cached shadow maps, an idle
  render cap and an inexpensive low-power post-processing path. The 3D venue
  remains available on mobile rather than being replaced by a static hero.
- Tap/drag distinction: vertical touch swipes no longer steer the camera or
  trigger repeated audio nodes. The time slider no longer captures all pointers.
- Portrait room-camera framing no longer scales the camera into walls. Exterior
  room transitions are routed through the south doorway.

## Automated Checks

Run `node scripts/test-scroll.mjs` for math checks across 15, 30, 60, 90, 120 and
144 Hz, low-frame-rate catch-up, bounded lag, reverse movement, reduced motion
and elastic overscroll.

`scripts/test-scroll-browser.mjs` exercises the HTTP-served production build,
with its normal animation path (no `?qa=1` override):

- forward and reverse handoffs between Compose, Spaces, Materials and Acoustics;
- rapid alternating positions, finite camera state and correct section ownership;
- no application `scrollTo` calls caused by resizing deep in the page;
- keyboard operation of the hour slider;
- actual wheel input with small trackpad-like deltas and reversal;
- actual Chromium touchscreen swipe injection;
- virtual-keyboard viewport contraction without resizing the story track;
- hidden-canvas rendering pause;
- horizontal overflow and header controls fitting within narrow screens;
- JavaScript and shader errors.

## Tested Scope

| Engine / profile | Result |
| --- | --- |
| Chromium 145, desktop 1280 x 800 | Passed, WebGL enabled |
| Chromium, phone 390 x 844 | Passed, including touchscreen swipe |
| Chromium, tablet 834 x 1112 | Passed, WebGL enabled |
| Chromium, compact phone 320 x 568 | Passed, WebGL enabled |
| Chromium, landscape phone 844 x 390 | Passed, WebGL enabled |
| Chromium, reduced motion | Passed |
| Playwright WebKit 26, desktop | Passed on isolated rerun, WebGL enabled |
| Playwright WebKit 26, phone emulation | Passed layout, handoff, keyboard and resize checks |
| Firefox 146 | Native scrolling and fallback passed; WebGL unavailable here |

The combined run recorded one WebKit process crash under software rendering;
the isolated desktop/phone rerun passed without JavaScript or shader errors.
The mobile WebKit driver cannot inject wheel events, so no mobile WebKit wheel
or native-touch claim is made. Chromium is the engine used for real touch-event
injection. WebKit here is a Linux test build, not Safari on an Apple device.

Screenshots and JSON reports are generated in `test-results/` (git-ignored).
Playwright and Linux browser support libraries are kept in a separate QA folder,
not in the application's dependencies.

## Limits

Physical iPhones, Android phones, Mac trackpads, branded Safari and Edge were
not available. The sandbox uses software GPU drivers; these checks verify
behavior and regression safety, not a universal 60 fps guarantee. Actual GPU
frame rates still need measurement on representative hardware.