#!/usr/bin/env node
// Isolated scenarios. Unlike the full campaign, these deliberately start at the
// object or fight under test, so all routes can be checked at multiple speeds.
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('./browser');
const play = require('./campaign');

async function scenarios() {
  const D = CLAX_DEBUG, { G, P, STEP } = D;
  const check = (ok, msg) => { if (!ok) throw Error(msg + ' ' + JSON.stringify(D.snapshot())); };
  const tick = () => D.tick(STEP);
  const stage = async i => {
    D.start(i);
    D.silence();
    await CLAX_POSES;
    return G.level;
  };
  D.pauseSimulation();
  // Hold Snap while passing an overhead ring, then deliberately latch during cooldown.
  let level = await stage(0);
  const hook = level.hooks[0];
  D.teleport(hook.x, hook.y + 218);
  D.setHeld(['snap']);
  tick();
  check(!G.player.swing && G.player.attackCool > 0, 'held snap grabbed a ring');
  D.setHeld([]);
  tick();
  D.press('snap');
  tick();
  check(G.player.swing?.hook === hook, 'fresh snap missed the ring');
  D.press('jump');
  tick();
  check(!G.player.swing, 'failed to release the ring');

  const jump = (await stage(0)).whales[0];
  D.teleport(jump.x, jump.y - 120);
  for (let i = 0; i < 60 && jump.state === 'wait'; i++) tick();
  check(G.player.vy < -1000 && jump.state === 'squish', 'sneeze jump');
  const launch = (await stage(0)).whales[0];
  D.teleport(launch.x - 114, launch.y);
  D.press('snap');
  D.advance(.52);
  check(launch.state === 'rocket' && launch.x > launch.homeX + 95, 'sneeze rocket');

  level = await stage(0);
  const p = G.player;
  // Put two bundles in reach and let the real pickup code award the letters.
  for (let i = 0; i < 82; i++) level.pickups.push({ kind:'tag', x:p.x, y:p.y - 60 });
  tick();
  check(G.mail === 2 && G.tags === 82, 'mail earned');
  D.damagePlayer(1, p.x + 20);
  D.advance(1.5);
  check(G.mail === 1 && G.denied === 1 && p.hp === 6, 'rejection of first hit');
  D.teleport(p.x, level.height + 300);
  tick();
  check(G.mail === 0 && G.denied === 2 && p.hp === 6 && p.y === G.safe.y, 'rejection of fall');
  D.advance(1.8);
  D.damagePlayer(1, p.x + 20);
  check(p.hp === 5, 'damage after both letters spent');

  level = await stage(0);
  const b = level.boss;
  D.teleport(b.x - 475, b.floor);
  tick();
  D.shoot(b, G.player.x + 90, G.player.y - 62, -240, 0);
  D.press('snap');
  D.advance(.85);
  check(G.parries === 1 && b.hp === b.maxHp - 4, 'shot returned to sender');
  D.shoot(b, G.player.x + 90, G.player.y - 18, -240, 0, 'floor');
  D.press('snap');
  D.advance(.5);
  check(G.parries === 1 && G.player.hp === 5, 'floor wave must be dodged');
  for (let i = 0; i < 600 && b.attackPhase !== 'recover'; i++) tick();
  const hp = b.hp;
  D.damageEnemy(b, 2, G.player.x);
  check(b.attackPhase === 'recover' && b.hp === hp - 4, 'recovery damage');

  // Adjust steering every 50 ms, independently at all three horizontal speeds.
  let rings = 0;
  for (const i of [1, 3, 4, 5]) for (const speed of ['left', '', 'right']) {
    level = await stage(i);
    const q = level.whales.find(w => w.route);
    D.teleport(q.x, q.y - 120);
    for (let f = 0; f < 60 && !G.player.ride; f++) tick();
    for (let f = 0; f < 1200 && G.player.ride; f++) {
      if (f % 6 === 0) {
        const next = q.route.find(pt => pt.bonus != null && !pt.collected && pt.x > q.x - 29);
        const dy = next ? next.bonus * P.TS - q.offset : 0;
        D.setHeld([speed, dy < -8 ? 'jump' : dy > 8 ? 'down' : ''].filter(Boolean));
      }
      tick();
      const { x, y } = G.player;
      check(!P.boxSolid(level, x - 23, y - 110, x + 23, y - 4), 'ride intersects terrain');
    }
    check(!G.player.ride && q.perfect && G.rings === q.route.length - 2, 'perfect ride at ' + speed);
    check(G.toast.s.includes('PERFECT'), 'missing ride bonus');
    D.advance(.6);
    check(G.player.hp === 6 && !G.deaths, 'dangerous dismount');
    rings += G.rings;
  }
  check(rings === 18 * 3, 'incomplete ring coverage');
  const ferry = (await stage(1)).whales.find(w => w.route);
  D.teleport(ferry.x - 110, ferry.y);
  D.press('snap');
  D.advance(.32);
  check(G.player.ride === ferry, 'boarding with snap');
  D.press('dash');
  tick();
  check(!G.player.ride && G.player.vy < 0 && !ferry.perfect, 'early exit');
}

async function run() {
  const browser = await launch();
  try {
    const pg = await browser.newPage(), errors = [];
    pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(gameUrl());
    await pg.waitForFunction('window.CLAX_READY');
    await pg.evaluate(scenarios);
    console.log('PASS: rings, Hiccup, letters, return fire, boss recovery and 12 perfect rides.');
    for (let i = 0; i < 6; i++) {
      await pg.evaluate(i => { CLAX_DEBUG.start(i); CLAX_DEBUG.silence(); }, i);
      const result = await pg.evaluate(play, null);
      assert.equal(result.assists, 0);
    }
    assert.doesNotMatch(await pg.evaluate(() => JSON.stringify(CLAX_DEBUG.G.dialogue.lines)), /walk the whale/);
    assert.deepEqual(errors, []);
    console.log('PASS: all six arenas without rescue assists or extra health, standard ending.');
  } finally {
    await browser.close();
  }
}
run().catch(err => { console.error(err); process.exitCode = 1; });
