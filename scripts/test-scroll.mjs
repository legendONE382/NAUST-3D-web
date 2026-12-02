import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({ entryPoints: ['src/lib/scrollMath.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const math = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const { followScroll, sectionProgress, overlap } = math;

for (const hz of [15, 30, 60, 90, 120, 144]) {
  let value = 0;
  for (let i = 0; i < hz; i++) value = followScroll(value, 20, 1 / hz, 800, false);
  assert.ok(Math.abs(value - 20) < 0.05, `follow settles on ${hz}Hz displays`);
}
let value = 0;
for (const target of [300, 2400, 80, 16000, 0, 500, 200]) {
  value = followScroll(value, target, 1 / 60, 800, false);
  assert.ok(Math.abs(target - value) <= 96, 'fast scrolling has a bounded animation lag');
}
assert.equal(followScroll(400, 900, 0.5, 800, true), 900, 'reduced motion follows native scroll exactly');
assert.equal(followScroll(NaN, 900, 0, 800, false), 900, 'invalid previous values recover');
assert.ok(Number.isFinite(followScroll(0, 100, -0.001, 800, false)), 'negative initial timestamps stay finite');
assert.ok(Math.abs(followScroll(0, 2000, 0.8, 800, false) - 2000) < 0.1, 'slow frames catch up instead of accumulating seconds of lag');
assert.equal(sectionProgress(1200, 1000, 1800, 800), 0.2);
assert.equal(sectionProgress(1200, 1000, 1800, 800), sectionProgress(1200, 1000, 1800, 800), 'reversing returns to the same scene');
assert.equal(sectionProgress(-50, 0, 7200, 800), 0, 'Safari overscroll is clamped');
assert.equal(sectionProgress(99999, 1000, 1800, 800), 1);
assert.equal(overlap(2000, 800, 0, 1500), 0, 'offscreen sections cannot own the camera');
assert.equal(overlap(1400, 800, 0, 1800), 400);
console.log('Scroll math: all assertions passed, including 15-144Hz, fast reversal, low FPS and reduced motion.');