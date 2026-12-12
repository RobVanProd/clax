#!/usr/bin/env node
// Playwright checks for saved games, input changes and the embedded fallback.
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('./browser');
const key = 'clax_unsinkable_v1';

async function run() {
  const browser = await launch();
  const errors = [];
  try {
    const pg = await browser.newPage({ reducedMotion:'reduce' });
    pg.on('pageerror', e => errors.push(e.message));
    await pg.addInitScript(() => {
      window.pad = { buttons:Array.from({ length:17 }, () => ({ pressed:false })), axes:[0,0] };
      Object.defineProperty(navigator, 'getGamepads', { value:() => [window.pad] });
    });
    const load = async () => {
      await pg.goto(gameUrl());
      await pg.waitForFunction('window.CLAX_READY');
    };
    const saved = () => pg.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
    const mode = () => pg.evaluate(() => CLAX_DEBUG.G.mode);
    const pad = async button => {
      for (const state of [true, false]) {
        await pg.evaluate(([i, v]) => {
          window.pad.buttons[i].pressed = v;
          return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        }, [button, state]);
      }
    };
    await load();
    assert.equal(await pg.isChecked('#setting-shake'), false);
    await pad(13);
    assert.equal(await pg.evaluate(() => document.activeElement.id), 'choose-stage');
    await pad(0);
    await pad(15);
    assert.equal(await pg.evaluate(() => document.activeElement.dataset.stage), '1');
    await pad(1);
    assert.equal(await mode(), 'title');
    await pad(0);
    assert.equal(await mode(), 'dialogue');
    await pad(2);
    assert.equal(await pg.evaluate(() => CLAX_DEBUG.G.dialogue.index), 1);
    await pad(9);
    assert.equal(await mode(), 'play');
    await pad(9);
    assert.equal(await mode(), 'pause');
    await pad(0);
    assert.equal(await mode(), 'play');
    await pg.keyboard.press('m');
    assert((await saved()).settings.mute);
    await pg.keyboard.down('i');
    await pg.keyboard.down('j');
    await pg.waitForFunction('CLAX_DEBUG.G.player.attackUp');
    assert(await pg.evaluate(() => CLAX_DEBUG.G.player.grounded));
    await pg.keyboard.up('j');
    await pg.keyboard.up('i');
    await pg.keyboard.press('Escape');
    await pg.keyboard.press('ArrowDown');
    await pg.keyboard.press('ArrowRight');
    await pg.keyboard.press('Enter');
    assert.equal(await mode(), 'settings');
    await pg.click('#setting-assist');
    await pg.keyboard.press('Escape');
    await pg.click('#restart');
    assert.equal(await pg.evaluate(() => {
      const D = CLAX_DEBUG;
      D.damagePlayer(1, 0);
      return D.G.player.hp;
    }), 9.5);
    console.log('PASS: reduced motion, pad menus and cutscenes, keyboard shortcuts, pause, assist.');

    for (const [v, active, best] of [[1, 2, [25, 0, 50, 0, 0, 100]], [2, 1, [25, 50, 100, 0, 0, 0]]]) {
      await pg.evaluate(({ v, key }) => {
        localStorage.setItem(key, JSON.stringify({ v, active:1, unlocked:2, best:[25, 50, 100],
          settings:{ mute:true, volume:.4 } }));
      }, { v, key });
      await load();
      await pg.click('#continue');
      const data = await saved();
      assert.equal(data.v, 3);
      assert.equal(data.active, active);
      assert.equal(data.unlocked, v === 1 ? 5 : 2);
      assert.deepEqual(data.best, best);
      assert.deepEqual(data.masks, [0, 0, 0, 0, 0, 0]);
      assert.equal(data.settings.volume, .4);
      assert.equal(data.settings.mute, true);
    }
    await pg.evaluate(key => {
      localStorage.setItem(key, JSON.stringify({ v:3, complete:true, masks:[7,7,7,7,7,3] }));
    }, key);
    await load();
    await pg.click('#open-log');
    assert.equal(await pg.textContent('#file-name'), 'TILLY');
    await pg.click('#watch-ending');
    const script = () => pg.evaluate(() => JSON.stringify(CLAX_DEBUG.G.dialogue.lines));
    assert.doesNotMatch(await script(), /walk the whale|I asked for a ham/);
    await pg.click('#dialogue-skip');
    await pg.click('#file-stage');
    await pg.click('#dialogue-skip');
    await pg.evaluate(() => {
      const D = CLAX_DEBUG, tilly = D.G.level.npcs.find(n => n.name === 'TILLY');
      D.pauseSimulation();
      D.teleport(tilly.x, tilly.y);
      D.advance(.1);
    });
    await load();
    await pg.click('#open-log');
    await pg.click('#watch-ending');
    assert.match(await script(), /I asked for a ham/);
    assert.match(await script(), /walk the whale/);
    console.log('PASS: both legacy save formats, 17 + 1 rescues across sessions, log and ending.');

    await pg.route('**/assets/**', route => route.abort());
    await pg.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw Error('No storage'); } });
    });
    await load();
    assert.equal(await pg.isVisible('#continue'), false);
    await pg.click('#start');
    await pg.click('#dialogue-skip');
    assert.equal(await mode(), 'play');
    await pg.evaluate(async () => {
      const D = CLAX_DEBUG;
      D.pauseSimulation();
      if ((await CLAX_PAINT).some(Boolean)) throw Error('Expected blocked assets');
      for (let i = 0; i < 6; i++) {
        D.start(i);
        D.silence();
        await CLAX_POSES;
        D.advance(.85, ['right','snap']);
        const b = D.G.level.boss;
        D.teleport(b.x - 450, b.floor);
        D.advance(2.25);
      }
    });
    assert.deepEqual(errors, []);
    console.log('PASS: six stages and arenas with storage and all external assets unavailable.');
  } finally {
    await browser.close();
  }
}
run().catch(err => { console.error(err); process.exitCode = 1; });
