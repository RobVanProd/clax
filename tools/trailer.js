#!/usr/bin/env node
// With CLAX_URL pointing at an HTTP server that serves the repo root.
const assert = require('node:assert/strict');
const { launch } = require('./browser');

const root = new URL('./', process.env.CLAX_URL || 'http://localhost:8000/');
const trailer = new URL('trailer/', root);

async function check(browser, { width, height, portrait = false, saveData = false }) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: portrait, isMobile: portrait });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(saveData => {
      Object.defineProperty(navigator, 'connection', { value: { saveData, effectiveType: '4g' } });
    }, saveData);
    await page.goto(trailer.href);
    const video = page.locator('video');
    const link = page.locator('#end-card');
    const replay = page.locator('#replay');
    assert.equal(await page.locator('.play-game').evaluate(el => el.href), root.href);
    assert.equal(await link.evaluate(el => el.href), root.href);
    assert(await link.isHidden());
    assert(await video.evaluate(v => v.paused && v.preload === 'none'));
    await page.click('#get');
    assert.equal(await page.locator('dialog a[download]:visible').count(), 2);
    await page.keyboard.press('Escape');

    if (portrait) await page.tap('#watch');
    else await page.click('#watch');
    await page.waitForFunction(() => document.querySelector('video').currentTime > .1);
    const { src, duration, tall, mp4 } = await video.evaluate(v => ({
      src: v.currentSrc,
      duration: v.duration,
      tall: v.videoHeight > v.videoWidth,
      mp4: v.canPlayType('video/mp4; codecs="avc1.64002A, mp4a.40.2"'),
    }));
    assert(Math.abs(duration - 40) < .05);
    assert.equal(tall, portrait);
    assert(src.endsWith((saveData || !mp4) ? '.webm' : '.mp4'));
    await video.evaluate(v => {
      v.pause();
      v.textTracks[0].mode = 'showing';
      v.currentTime = 12;
    });
    await page.waitForFunction(() => document.querySelector('video').textTracks[0].cues?.length > 0);

    if (portrait) {
      await page.setViewportSize({ width: height, height: width });
      await page.waitForFunction(() => {
        const v = document.querySelector('video');
        return v.videoWidth > v.videoHeight && !v.seeking && Math.abs(v.currentTime - 12) < .1;
      });
      assert(await video.evaluate(v => v.paused));
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => {
        const v = document.querySelector('video');
        return v.videoWidth < v.videoHeight && !v.seeking && Math.abs(v.currentTime - 12) < .1;
      });
    }

    await video.evaluate(v => { v.currentTime = 39.7; return v.play(); });
    await replay.waitFor();
    assert(await link.isVisible());
    await replay.click();
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return !v.paused && v.currentTime > 0 && v.currentTime < 3;
    });
    assert(await link.isHidden());

    // Tap the center of the button painted into the video, independently of the DOM link.
    await video.evaluate(v => { v.currentTime = 37; });
    await link.waitFor();
    const rect = await video.boundingBox();
    const x = rect.x + rect.width * (portrait ? .5 : 522 / 1920);
    const y = rect.y + rect.height * (portrait ? 1047 / 1920 : 622 / 1080);
    if (portrait) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await page.waitForURL(root.href);
    await page.waitForSelector('#start');
    await page.click('.trailer-link');
    await page.waitForURL(trailer.href);
    await page.waitForSelector('#watch');
    assert.deepEqual(errors, []);
    console.log('PASS', src, 'captions, playback, replay and game links.');
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await launch();
  try {
    await check(browser, { width: 1280, height: 800 });
    await check(browser, { width: 390, height: 844, portrait: true, saveData: true });
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
