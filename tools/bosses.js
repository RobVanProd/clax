#!/usr/bin/env node
/* The six boss fights, act by act: the room sleeps through act one, wakes once at half a hull, does its work,
   goes back to sleep when Clax is sent back to the door, and leaves nothing behind when the boss is finished.
   Usage: node tools/bosses.js [--calm] */
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('./browser');
const calm = process.argv.includes('--calm');

function fight(i) {
  const D = CLAX_DEBUG, { G, P, STEP } = D, TS = P.TS;
  const check = (ok, note) => { if (!ok) throw Error(G.level.boss.name + ' — ' + note + ' ' + JSON.stringify({ ...D.snapshot(), act: b.act, phase: b.attackPhase, move: b.move, hull: b.hp })); };
  let b, L, ticks = 0;
  const step = (keys = []) => { D.setHeld(keys); D.tick(STEP); if (++ticks % 40 === 0) D.draw(); };
  const run = (seconds, each, keys) => { for (let n = seconds / STEP; n > 0; n--) { each?.(); step(keys); } };
  const safe = () => { G.player.invincible = 2; G.player.hp = 6; };
  const has = (list, items) => items.filter(q => list.includes(q)).length;
  // Everything the room can do to Clax, as he would find it.
  const asleep = when => {
    const { rig } = b;
    check(!has(L.flows, rig.currents) && !has(L.movers, rig.decks) && !has(L.dark, rig.dark), when + ': a machine is still switched on');
    check(rig.belts.every(q => q.vx === 0), when + ': a belt is still running');
    check(rig.stamps.every(q => !q.hot && !q.warn && q.down === 0), when + ': a stamp is still moving');
    check(!b.lit && !b.surge && !b.breath && (b.attackPhase === 'attack' || !b.queue?.length), when + ': the boss still has a hand on the lever');
  };
  const enter = () => { D.teleport(b.gate + 230, b.floor); run(2.4, safe); check(b.active, 'did not wake'); };
  const begin = () => { D.start(i); D.silence(); L = G.level; b = L.boss; L.enemies.length = 0; };
  const all = b0 => [...b0.rig.belts, ...b0.rig.currents, ...b0.rig.stamps, ...b0.rig.decks, ...b0.rig.dark].length;

  // The parts: on the floor, inside the arena, and enough of them.
  begin(); check(all(b), 'no machines in the arena');
  const wall = L.width - TS;
  for (const q of b.rig.belts) check(q.y + q.h > b.floor - 2 && q.y < b.floor + TS && q.x >= b.gate && q.x + q.w <= wall, 'belt out of place');
  for (const q of b.rig.stamps) check(Math.abs(q.y - b.floor) < 2 && q.x - q.w / 2 > b.gate && q.x + q.w / 2 < wall, 'stamp out of place');
  for (const q of b.rig.decks) check(q.x > b.gate && q.x + q.w < wall && b.floor - q.y > 110, 'deck out of place');

  // Act one: his own patterns, and a room that minds its own business.
  enter(); const one = new Set();
  run(9, () => { safe(); b.hp = b.maxHp; asleep('act one'); if (b.attackPhase === 'attack') one.add(b.move); });
  check(one.size >= 2 && b.act !== 2 && !b.shifts, 'act one repeats a single trick');

  // Half a hull. No blow, however large, skips the second act.
  if (b.kind === 'refund') {
    b.hp = b.maxHp * .7; b.vacuumed = false;
    for (let n = 0; n < 40 / STEP && !b.vacuum; n++) { safe(); if (n % 30 === 0) D.damageEnemy(b, 4, G.player.x, true); step(); }
    check(b.vacuum && b.act !== 2 && !b.shifts, 'the whale comes before the second act');
    for (let n = 0; n < 30 / STEP && !b.unplugged; n++) {
      safe(); const p = G.player, q = b.whale, dx = q.x - p.x; p.pressure = 100;
      step([...(Math.abs(dx) > 110 || p.facing !== Math.sign(dx) ? [dx > 0 ? 'right' : 'left'] : [])]);
      if (Math.abs(dx) < 125 && n % 40 === 0) D.press('snap');
    }
    check(b.unplugged, 'nobody pulled the plug');
    check(b.shifts || b.hp <= b.maxHp * .55, 'the plug should bring him near half');
  }
  D.damageEnemy(b, 999, G.player.x, true);
  check(!b.dead, 'one blow skipped the second act');
  for (let n = 0; n < 4 / STEP && b.act !== 2; n++) { safe(); step(); }
  check(b.act === 2 && b.shifts === 1 && b.hp >= b.maxHp * .4 && b.hp <= b.maxHp * .5, 'no second act at half a hull');
  check(b.attackPhase === 'shift' && !G.bullets.length && G.player.invincible > 1, 'the change must be a rest');
  const half = b.hp; D.damageEnemy(b, 999, G.player.x, true); check(b.hp === half, 'hurt while pulling the lever');

  // Act two: every machine works, every new move is announced, and he uses all of it.
  const list = new Set(), saw = { belts: new Set(), stamps: new Set(), decks: new Set(), currents: new Set(), night: 0 };
  let told = 0, last = '', tell = 9, drift = 0, was = G.player.x;
  const watch = () => {
    b.hp = Math.max(b.hp, b.maxHp * .4); G.player.pressure = 0;
    const { rig } = b, p = G.player;
    for (const q of rig.belts) if (Math.abs(q.vx) > TS) saw.belts.add(rig.belts.indexOf(q) + (q.vx > 0 ? '>' : '<'));
    for (const q of rig.stamps) if (q.hot) saw.stamps.add(q);
    for (const q of rig.decks) saw.decks.add(rig.decks.indexOf(q) + (q.absent ? '-' : '+'));
    if (rig.currents.length && Math.abs(b.breath) > .3) saw.currents.add(Math.sign(b.breath));
    saw.night = Math.max(saw.night, G.night);
    if (!p.hurt) drift += Math.abs(p.x - was); was = p.x;
    if (b.attackPhase === 'windup') told += STEP;
    if (b.attackPhase === 'attack' && last === 'windup') { list.add(b.move); tell = Math.min(tell, told); }
    if (b.attackPhase !== 'windup') told = 0;
    last = b.attackPhase;
  };
  for (let n = 0; n < 34 / STEP && (list.size < 3 || n < 15 / STEP || (b.kind === 'archivist' || b.kind === 'refund') && list.size < 4); n++) { safe(); watch(); step(); }
  const { rig } = b;
  check(b.shifts === 1, 'the second act opened ' + b.shifts + ' times');
  check(list.size >= 3 && [...list].some(m => !one.has(m)), 'nothing new in the second act: ' + [...list]);
  check(tell >= .5, 'a warning of only ' + tell.toFixed(2) + ' s');
  check(!rig.belts.length || rig.belts.every((q, n) => saw.belts.has(n + '>') && saw.belts.has(n + '<')), 'belts must run both ways: ' + [...saw.belts]);
  check(saw.stamps.size === rig.stamps.length, 'only ' + saw.stamps.size + ' stamps fell');
  check(!rig.currents.length || saw.currents.size === (b.kind === 'refund' ? 1 : 2), 'currents never turned');
  check(saw.decks.size === rig.decks.length * 2, 'decks must come and go');
  check(!rig.dark.length || saw.night > .5, 'the lights stayed on');
  if (rig.belts.length || rig.currents.length) check(drift > 150, 'the room never moved Clax: ' + drift);

  // Sent back to the door in the middle of it, with everything running.
  while (b.attackPhase !== 'attack') { safe(); step(); }
  const left = b.hp, tries = b.shifts; G.player.invincible = 0; G.player.dashTime = 0; D.die();
  for (let n = 0; n < 3 / STEP && G.deathTimer > 0; n++) step();
  step(); asleep('after a relocation'); check(b.act === 1 && b.hp === left && !G.bullets.length && G.night < .5, 'the retry is not clean');
  run(1.2, () => asleep('back at the door')); check(G.night === 0, 'still dark at the door');
  // Second try: same dents, same act, no speech.
  for (let n = 0; n < 6 / STEP && !b.lit; n++) { safe(); step(); }
  check(b.active && b.act === 2 && b.lit && b.shifts === tries && b.hp === left, 'the second act did not come back');
  run(3, safe);

  // The finish, in the middle of an attack, while the room is busy.
  while (b.attackPhase !== 'attack') { safe(); step(); }
  run(.3, safe); G.player.hp = 6; b.hp = 1; D.damageEnemy(b, 9, G.player.x, true);
  check(b.dead && b.fall, 'would not lie down');
  asleep('at the finish'); check(!G.bullets.length, 'shots outlive him');
  const p = G.player; let busy = 0;
  for (let n = 0; n < 3.6 / STEP; n++) { step(); busy = Math.max(busy, G.effects.length); check(p.hp === 6 && !G.bullets.length, 'hurt by a finished fight'); }
  check(b.fall.pose === 'defeat' && Math.abs(b.fall.y - b.floor) < 3 && Math.abs(b.fall.rot) < .01, 'he never settled');
  check(b.fall.x > b.gate + 120 && L.exit.x - b.fall.x > 300 && Math.abs(b.fall.x - p.x) < 640, 'he landed in the way');
  check(busy > (matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 8), 'a quiet finish');
  // The whole floor is safe, from the gate to the hatch.
  D.teleport(b.gate + 60, b.floor); p.invincible = 0;
  for (let n = 0; n < 14 / STEP && G.mode === 'play' && Math.abs(L.exit.x - p.x) > 40; n++) { step(['right', ...(p.vx < 20 && n > 60 && n % 90 < 20 ? ['jump'] : [])]); asleep('walking out'); check(p.hp === 6, 'something bit him on the way out'); }
  check(G.mode === 'dialogue' || Math.abs(L.exit.x - p.x) <= 40, 'no way out');

  // And a fresh game gets a fresh boss.
  begin(); check(b.act !== 2 && !b.shifts && b.hp === b.maxHp && !b.dead, 'replay keeps old wounds'); enter(); run(1, () => { safe(); asleep('replay'); });
  return { boss: b.name, one: [...one].join(' '), two: [...list].join(' '), warning: +tell.toFixed(2), machines: all(b), drift: Math.round(drift), debris: busy };
}

(async () => {
  const browser = await launch();
  try {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 }, reducedMotion: calm ? 'reduce' : 'no-preference' });
    const pg = await context.newPage(), errors = [], results = [];
    pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(gameUrl()); await pg.waitForFunction('window.CLAX_READY');
    await pg.evaluate(() => { CLAX_DEBUG.pauseSimulation(); CLAX_DEBUG.silence(); });
    for (let i = 0; i < 6; i++) results.push(await pg.evaluate(fight, i));
    console.table(results);
    assert.deepEqual(errors, []);
    console.log('PASS: six second acts open once, work, reset, reopen, and leave a safe room behind.' + (calm ? ' (reduced motion)' : ''));
  } finally { await browser.close(); }
})().catch(e => { console.error(e.message || e); process.exit(1); });
