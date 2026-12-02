import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// Install Playwright separately for QA; it is not a runtime dependency.
const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium, firefox, webkit } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const baseURL = process.env.TEST_URL || 'http://127.0.0.1:4173/';
const requested = (process.env.TEST_ENGINES || 'chromium,firefox,webkit').split(',');
const results = [];
await fs.mkdir('test-results', { recursive: true });

async function locationOf(page, id, fraction = 0.5) {
  return page.evaluate(({ id, fraction }) => {
    const el = document.getElementById(id);
    const frame = el.querySelector('.scene-frame');
    return el.getBoundingClientRect().top + window.scrollY + (el.offsetHeight - (frame?.offsetHeight || innerHeight)) * fraction;
  }, { id, fraction });
}

for (const engine of requested) {
  const type = { chromium, firefox, webkit }[engine];
  let browser;
  try {
    browser = await type.launch({
      headless: true,
      args: engine === 'chromium' ? ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] : [],
      firefoxUserPrefs: { 'webgl.force-enabled': true, 'gfx.webrender.software': true },
    });
  } catch (error) {
    results.push({ engine, status: 'unavailable', reason: error.message.slice(0, 800) });
    continue;
  }
  const profiles = engine === 'chromium' ? [
    { name: 'desktop', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
    { name: 'phone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    { name: 'tablet', viewport: { width: 834, height: 1112 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    { name: 'reduced', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' },
    { name: 'compact-phone', viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    { name: 'landscape-phone', viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ] : engine === 'webkit' ? [
    { name: 'desktop', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
    { name: 'phone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ] : [{ name: 'desktop', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }];

  for (const profile of profiles) {
    const { name, ...contextOptions } = profile;
    const context = await browser.newContext(contextOptions);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /Shader Error|not compiled|INVALID_OPERATION/.test(m.text())) errors.push(m.text().slice(0, 400));
    });
    const result = { engine, profile: name, status: 'running', errors };
    try {
      await page.goto(baseURL, { waitUntil: 'load', timeout: 90000 });
      const enter = page.getByRole('button', { name: 'Enter quietly', exact: true });
      if (await enter.count()) {
        await enter.waitFor({ timeout: 60000 });
        await enter.click({ timeout: 60000 });
      }
      await page.waitForFunction(() => document.body.style.overflow !== 'hidden', { timeout: 60000 });
      result.webgl = await page.locator('canvas[aria-hidden="true"]').count() > 0;

      if (result.webgl) {
        // Wait on real state, never sleeps plus a QA-only instant-scroll flag.
        for (const id of ['compose', 'spaces', 'acoustics', 'materials', 'acoustics', 'spaces', 'compose']) {
          const y = await locationOf(page, id);
          await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
          await page.waitForFunction(({ id, y }) => {
            const m = window.__naustMotion;
            return Math.abs(m.smoothY - y) < 2 && (id === 'materials' ? m.takeoverId === null : m.takeoverId === id);
          }, { id, y }, { timeout: 45000 });
        }
        result.reverseHandoffs = 'passed';

        // Fast alternating scroll positions must not leave a stale owner or a NaN camera.
        const early = await locationOf(page, 'compose', 0.15);
        const late = await locationOf(page, 'acoustics', 0.85);
        for (const top of [early, late, 0, late, early, late]) {
          await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), top);
        }
        await page.waitForFunction(() => window.__naustMotion.takeoverId === 'acoustics', { timeout: 45000 });
        const finite = await page.evaluate(() => {
          const m = window.__naustMotion;
          return [m.scrollY, m.smoothY, m.vel, m.lit, ...(m.composer.cam?.p || [])].every(Number.isFinite);
        });
        assert.equal(finite, true);
        result.fastReversal = 'passed';

        // No programmatic re-anchoring to the story after a resize deep in the page.
        await page.evaluate(() => {
          window.__resizeScrollCalls = 0;
          const original = window.scrollTo.bind(window);
          window.scrollTo = (...args) => { window.__resizeScrollCalls++; return original(...args); };
        });
        await page.setViewportSize({ width: profile.viewport.width + 30, height: profile.viewport.height - 40 });
        await page.waitForFunction((width) => window.__naustMotion.viewportWidth > width - 25, profile.viewport.width + 30, { timeout: 20000 });
        assert.equal(await page.evaluate(() => window.__resizeScrollCalls), 0);
        result.resizeNoForcedScroll = 'passed';

        // Keyboard can operate the hour rail without changing the page's scroll position.
        const composeY = await locationOf(page, 'compose');
        await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), composeY);
        await page.waitForFunction(() => window.__naustMotion.takeoverId === 'compose', { timeout: 45000 });
        await page.locator('#compose-hour').focus();
        const before = Number(await page.locator('#compose-hour').inputValue());
        await page.keyboard.press('ArrowRight');
        assert.ok(Number(await page.locator('#compose-hour').inputValue()) > before);
        if (name === 'phone') {
          const dimensions = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, track: document.getElementById('naust-track').offsetHeight }));
          // Simulate the visual viewport contracting with a form control focused.
          await page.setViewportSize({ width: dimensions.width, height: dimensions.height - 200 });
          await page.waitForTimeout(250);
          assert.equal(await page.locator('#naust-track').evaluate((el) => el.offsetHeight), dimensions.track);
          await page.setViewportSize({ width: dimensions.width, height: dimensions.height });
          result.keyboardViewportStable = 'passed';
        }
        await page.locator('#compose-hour').blur();
        result.keyboardRange = 'passed';

        // Genuine wheel input, including small trackpad-like deltas and reversal.
        const y = await locationOf(page, 'materials');
        await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
        await page.waitForFunction((y) => Math.abs(window.__naustMotion.smoothY - y) < 2, y, { timeout: 45000 });
        if (engine === 'webkit' && contextOptions.isMobile) {
          result.nativeWheel = 'not applicable: Playwright mobile WebKit does not support wheel injection';
        } else {
          await page.mouse.move(24, profile.viewport.height * 0.5);
          for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 24);
          await page.waitForFunction((y) => window.scrollY > y + 50, y, { timeout: 15000 });
          const down = await page.evaluate(() => window.scrollY);
          await page.mouse.wheel(0, -250);
          await page.waitForFunction((y) => window.scrollY < y - 50, down, { timeout: 15000 });
          result.nativeWheel = 'passed';
        }

        if (name === 'phone' && engine === 'chromium') {
          // Send a real touchscreen swipe through the acoustic view, not synthetic DOM events.
          const acousticY = await locationOf(page, 'acoustics');
          await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), acousticY);
          await page.waitForFunction(() => window.__naustMotion.takeoverId === 'acoustics', { timeout: 45000 });
          const session = await context.newCDPSession(page);
          const startY = await page.evaluate(() => window.scrollY);
          await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 540 }] });
          for (let i = 1; i <= 8; i++) {
            await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 180, y: 540 - i * 35 }] });
          }
          await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await page.waitForFunction((y) => window.scrollY > y + 80, startY, { timeout: 15000 });
          result.nativeTouch = 'passed';
          await session.detach();
        }

        // Reading plain sections must stop the hidden WebGL world.
        await page.locator('#faq').scrollIntoViewIfNeeded();
        await page.waitForFunction(() => window.__naustMotion.takeoverId === null && window.__naustMotion.progress === 1);
        await page.waitForTimeout(500);
        const renders = await page.locator('canvas[aria-hidden="true"]').getAttribute('data-render-count');
        await page.waitForTimeout(600);
        assert.equal(await page.locator('canvas[aria-hidden="true"]').getAttribute('data-render-count'), renders);
        result.offscreenRenderPaused = 'passed';
      } else {
        result.scope = 'No-WebGL fallback; immersive GPU path unavailable in this engine/environment';
        await page.mouse.wheel(0, 600);
        await page.waitForFunction(() => window.scrollY > 100);
        result.nativeWheel = 'passed';
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      const clippedNavigation = await page.locator('header button').evaluateAll((buttons) => buttons.filter((button) => {
        const r = button.getBoundingClientRect();
        return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1);
      }).map((button) => button.textContent));
      assert.deepEqual(clippedNavigation, [], 'navigation fits even narrow phones');
      result.overflow = 'none';
      assert.deepEqual(errors, []);
      result.status = 'passed';
      if (result.webgl) {
        const y = await locationOf(page, 'spaces', 0.2);
        await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
        await page.waitForFunction(() => window.__naustMotion.takeoverId === 'spaces', { timeout: 45000 });
        await page.waitForFunction(() => Math.abs(window.__naustMotion.smoothY - window.scrollY) < 0.5);
      }
      await page.screenshot({ path: `test-results/${engine}-${name}.png` });
    } catch (error) {
      result.status = 'failed';
      result.reason = error.message;
    }
    results.push(result);
    console.log(JSON.stringify(result));
    await context.close();
  }
  await browser.close();
}
await fs.writeFile(`test-results/scroll-${requested.join('-')}.json`, JSON.stringify(results, null, 2));
if (results.some((r) => r.status === 'failed')) process.exitCode = 1;