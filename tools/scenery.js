#!/usr/bin/env node
/* Rapidly leave and re-enter districts with outstanding downloads. Exercise
   the optional instruments in normal play and with reduced motion. */
const { launch, gameUrl } = require('./browser');
const assert = require('node:assert/strict');

async function testScenery() {
  const D = CLAX_DEBUG, {G, images, STEP} = D;
  D.pauseSimulation();
  await CLAX_PAINT;
  const loads = [];
  for (const i of [0,5,2,4,3,1,5,0]) {
    D.start(i);
    loads.push(CLAX_POSES);
  }
  await Promise.all(loads);
  const check = (ok, message) => {
    if (!ok) throw Error(G.level.name + ' — ' + message);
  };
  const present = id => images[id] && images[id].naturalWidth > 0;
  const sounds = new Set();
  for (let i=0; i<6; i++) {
    if (i) D.start(i);
    check((await CLAX_POSES).every(Boolean), 'missing district art');
    const L = G.level, h = L.whistle;
    const panoramas = Object.keys(images).filter(id => id.startsWith('vista_'));
    check(panoramas.length===7 && present('vista_'+L.art+'_deep') && present('vista_'+L.art+'_far') && present('vista_'+L.art+'_below'), 'stale panorama '+panoramas);
    check(present('arena_'+L.art) && Object.keys(images).filter(id => id.startsWith('arena_')).length===1,
      'stale arena');
    check(present('paint_'+L.art+'_gag') && present('paint_'+L.art+'_whistle'), 'missing prop');
    sounds.add(h.noise);
    D.teleport(h.x-158,h.y);
    G.player.facing = 1;
    D.tick(STEP);
    D.draw();
    const score = G.score;
    D.press('snap');
    D.advance(.13);
    check(h.last>0 && G.score-score===410 && G.waves[0]?.life>0, 'snap did not pass through the whistle');
    const first = h.last;
    for (let j=0;j<6;j++) { D.advance(.29); D.draw(); }
    const before = G.score;
    G.player.over = 50;
    D.burst();
    check(h.last>first && G.score-before<410, 'whistle repeated its reward');
  }
  return [...sounds];
}

async function run() {
  const browser = await launch();
  try {
    const errors = [];
    for (const reducedMotion of ['no-preference','reduce']) {
      const pg = await browser.newPage({reducedMotion});
      pg.on('pageerror', e=>errors.push(e.message));
      await pg.goto(gameUrl());
      await pg.waitForFunction('window.CLAX_READY');
      const noises = await pg.evaluate(testScenery);
      assert.equal(noises.length,6);
      await pg.close();
      console.log('PASS: district changes, art release, six whistles and single bonuses',reducedMotion,noises);
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
