#!/usr/bin/env node
/* The second-act machinery, one piece at a time, in a bare test room: belts, currents, beat decks, stamps,
   post tubes, chases, floods, darkness and loose breaths. Then every real tube, chase and breath in the game.
   Usage: node tools/machines.js [--shots=dir] */
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('./browser');
const shots = (process.argv.find(a => a.startsWith('--shots=')) || '').slice(8);

// A long flat floor at row 30 with one of everything. Uses the same builder as the stages.
function room() {
  const D = CLAX_DEBUG, { DB } = D;
  DB.stages[0].original ||= DB.stages[0].fn;
  DB.stages[0].fn = () => {
    const B = DB.builder(0, 300, 42);
    B.cuts(10, 48, 106, 154, 217, 272);
    B.T(0, 30, 'F37 F3 F28 F31 G4 F92 G10 F95'); B.start(4, 28);
    B.belt(12, 30, 10, 5); B.belt(24, 30, 6, -5);
    B.flow(42, 22, 8, 8, { vx: 4 }); B.flow(54, 18, 3, 12, { vy: -9 });
    B.flow(60, 22, 10, 8, { vx: 5, period: 4 });
    B.beat(99, 30, 2, 0); B.beat(101, 30, 2, 1);
    B.press(112, 30, { period: 3 });
    B.tube([[120, 28.5], [126, 24], [132, 27], [138, 20]], { vx: 6, vy: -8 });
    B.chase(150, 180, { art: ['mail', 'mail_flap'], lead: 'mail_bite', name: 'RUN!', end: 'PHEW!' });
    B.flood(195, 205, 34, 20, { wake: 196 }); B.pit(195, 205, 36);
    B.deck(197, 29, 6); B.deck(199, 26, 4); B.deck(197, 23, 4); B.deck(201, 20, 4);
    B.dark(212, 232, .85); B.breath(222, 28, 'TEST', 'Mind the gap.'); B.cp(148, 28);
    B.whistle(8, 28, 'KLAK!');
    B.arena(272, 298, 30, 297);
    return B.done();
  };
  return true;
}

async function machines() {
  const D = CLAX_DEBUG, { G, P, STEP } = D, TS = P.TS;
  D.pauseSimulation(); D.start(0); D.silence(); await CLAX_POSES;
  const check = (ok, note) => { if (!ok) throw Error(note + ' ' + JSON.stringify(D.snapshot())); };
  const run = (n, keys = []) => { D.setHeld(keys); for (let i = 0; i < n; i++) D.tick(STEP); };
  const put = (c, r = 30) => { D.teleport((c + .5) * TS, r * TS); G.player.hp = 6; G.player.invincible = 0; G.player.push = 0; G.player.pressure = 100; run(2); };
  const seen = {}, L = G.level;
  L.whales.length = 0; L.enemies.length = 0;

  put(13); let x = G.player.x; run(60); check(G.player.x - x > 100 && G.player.grounded, 'belt did not carry'); seen.belt = Math.round(G.player.x - x);
  put(28); x = G.player.x; run(60); check(x - G.player.x > 100, 'reverse belt');
  put(26); x = G.player.x; run(60, ['right']); const against = G.player.x - x; put(33); x = G.player.x; run(60, ['right']); check(against > 0 && against < G.player.x - x - 60, 'belt must slow, not stop, a runner');
  put(43); x = G.player.x; run(60); check(G.player.x - x > 80, 'steady current');
  put(55); run(110); check(G.player.y < 26 * TS, 'lift current ' + G.player.y / TS);
  put(64); let far = 0, back = 0; x = G.player.x; for (let i = 0; i < 540; i++) { run(1); far = Math.max(far, G.player.x - x); back = Math.min(back, G.player.x - x); }
  check(far > 60 || back < -60, 'breathing current'); seen.breathes = [Math.round(back), Math.round(far)];

  const [a, b] = L.movers.filter(q => q.kind === 'beat'); let both = 0, none = 0, swaps = 0, was = a.absent;
  for (let i = 0; i < 1200; i++) { run(1); both += !a.absent && !b.absent; none += a.absent && b.absent; if (a.absent !== was) { swaps++; was = a.absent; } }
  check(both > 0 && none === 0 && swaps >= 5, 'beat decks must overlap and never both vanish'); seen.beatOverlap = both;
  while (a.absent || a.left < 1) run(1);
  D.teleport(a.x + a.w / 2, a.y - 4); run(16); check(G.player.support === a, 'stand on a beat deck');
  while (!a.absent) run(1); run(8); check(!G.player.support && G.player.y > a.y, 'deck lets go');

  const q = L.presses[0]; put(112); G.player.invincible = 0; let hurt = 0;
  for (let i = 0; i < 400 && !hurt; i++) { const hp = G.player.hp; run(1); if (G.player.hp < hp) hurt = q.down; }
  check(hurt > .3, 'stamp hits'); put(117); while (!(q.down === 0 && !q.warn)) run(1);
  D.teleport((109) * TS, 30 * TS); G.player.hp = 6; run(2); while (!(q.down === 0 && !q.warn)) run(1); run(95, ['right']); check(G.player.hp === 6 && G.player.x > 113 * TS, 'time to run under a stamp');

  put(119); run(30, ['right']); check(G.player.tube, 'tube mouth'); D.press('dash'); D.press('snap'); run(3); check(G.player.tube && G.player.dashTime <= 0, 'tube ignores buttons');
  let n = 0; while (G.player.tube && n++ < 600) run(1); check(n < 200 && G.player.x > 137 * TS && G.player.vx > 300, 'tube exit'); seen.tubeTicks = n; run(180); check(G.player.grounded && G.player.hp === 6, 'tube landing');

  const c = L.chases[0]; put(149); run(10, ['right']); run(40, ['right']); check(c.state === 'run', 'chase starts');
  run(660, ['right']); check(c.state === 'done' && c.hits === 0, 'a runner escapes ' + JSON.stringify([c.state, c.hits])); check(G.player.hp === 6, 'escape costs nothing');
  G.checkpoint = { x: 148.5 * TS, y: 30 * TS }; D.die(); run(120); check(c.state === 'idle', 'chase resets on respawn');
  put(152); for (let i = 0; i < 1400 && !c.hits; i++) run(1); check(c.hits === 1 && G.player.hp === 5 && G.player.x - c.front > 300, 'standing still is a mistake'); run(5);
  check(G.player.hp === 5, 'one bite at a time');

  const f = L.chases[1]; D.teleport(199 * TS, 29 * TS); G.player.hp = 6; G.player.invincible = 0; run(30); check(f.state === 'run', 'flood starts');
  for (let i = 0; i < 2400 && !f.hits; i++) run(1); check(f.hits === 1 && G.player.vy < -400, 'flood throws Clax clear');
  D.teleport(203 * TS, 20 * TS); G.player.hp = 6; for (let i = 0; i < 4000 && f.state === 'run'; i++) run(1); check(f.state === 'done' && f.level === f.y1, 'flood tops out');

  put(214); run(200); check(G.night > .8, 'darkness'); const before = G.score; put(222); run(4);
  check(L.pickups.find(i => i.kind === 'breath').taken && G.speech.breath && G.score > before, 'breath caught'); put(240); run(200); check(G.night < .01, 'daylight');
  put(272); D.teleport(L.boss.gate + 110, 30 * TS); run(10); check(L.boss.active && L.boss.intro > 1.5, 'boss card'); run(240); check(L.boss.intro <= 0, 'card leaves');
  return seen;
}

// Every authored instance in the shipping stages.
async function authored(i) {
  const D = CLAX_DEBUG, { G, P, STEP } = D, TS = P.TS; D.pauseSimulation(); D.start(i); D.silence(); await CLAX_POSES;
  const L = G.level, bad = [], run = (n, keys = []) => { D.setHeld(keys); for (let k = 0; k < n; k++) D.tick(STEP); };
  L.enemies.length = 0;
  for (const [k, q] of L.tubes.entries()) {
    D.teleport(q.pts[0].x, q.pts[0].y + 55); Object.assign(G.player, { tubeCool: 0, hp: 6, invincible: 0 }); run(1);
    if (!G.player.tube) { bad.push('tube ' + k + ' mouth'); continue; }
    let n = 0; while (G.player.tube && n++ < 1200) run(1);
    if (P.boxSolid(L, G.player.x - 24, G.player.y - 105, G.player.x + 24, G.player.y - 8)) bad.push('tube ' + k + ' opens into a wall');
    for (n = 0; n < 420 && !G.player.grounded && !G.player.tube; n++) run(1);
    if (G.player.hp < 6 || !G.player.grounded && !G.player.tube) bad.push('tube ' + k + ' drops Clax');
  }
  for (const [k, q] of L.chases.entries()) if (!L.checkpoints.some(c => c.x <= (q.kind === 'flood' ? q.wake : q.x0) + 64 && c.x > (q.kind === 'flood' ? q.wake : q.x0) - 40 * TS)) bad.push('chase ' + k + ' has no checkpoint before it');
  let n = 0;
  for (const it of L.pickups) if (it.kind === 'breath') { if (P.pointSolid(L, it.x, it.y)) bad.push('breath in a wall'); D.teleport(it.x, it.y + 60); run(1); if (!it.taken) bad.push('breath ' + n + ' not caught'); n++; }
  return { stage: L.art, tubes: L.tubes.length, chases: L.chases.length, belts: L.flows.filter(q => q.belt).length, currents: L.flows.filter(q => !q.belt).length, beats: L.movers.filter(q => q.kind === 'beat').length, stamps: L.presses.length, breaths: n, bad };
}

(async () => {
  const browser = await launch();
  try {
    const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
    pg.on('pageerror', e => errors.push(e.message)); await pg.goto(gameUrl()); await pg.waitForFunction('window.CLAX_READY');
    const rows = []; for (let i = 0; i < 6; i++) rows.push(await pg.evaluate(authored, i));
    console.table(rows.map(({ bad, ...r }) => ({ ...r, bad: bad.length }))); assert.deepEqual(rows.flatMap(r => r.bad.map(b => r.stage + ': ' + b)), []);
    // The save must remember a breath, and a save from before breaths existed must still load.
    const total = rows.reduce((n, r) => n + r.breaths, 0), saved = await pg.evaluate(() => JSON.parse(localStorage.clax_unsinkable_v1).breaths);
    assert.equal(saved.reduce((n, m) => n + m.toString(2).replace(/0/g, '').length, 0), total);
    // The story promises forty-one, and pays for them with the last painting.
    assert.equal(total, 41);
    const ends = await pg.evaluate(() => [true, false].map(b => CLAX_DEBUG.DB.ending(Array(6).fill(7), b).some(l => l[3] === 'freed')));
    assert.deepEqual(ends, [true, false]);
    await pg.evaluate(() => { const s = JSON.parse(localStorage.clax_unsinkable_v1); delete s.breaths; localStorage.clax_unsinkable_v1 = JSON.stringify(s); }); await pg.reload(); await pg.waitForFunction('window.CLAX_READY');
    await pg.evaluate(room); console.log(await pg.evaluate(machines));
    if (shots) for (const [name, c, r, ticks, keys] of [['belt', 16, 30, 20, []], ['flow', 55, 28, 40, []], ['breathe', 64, 30, 60, []], ['beat', 98, 30, 40, []], ['stamp', 110, 30, 100, []], ['tube', 118, 30, 5, []], ['tubein', 119, 30, 62, ['right']], ['chase', 151, 30, 190, ['right']], ['flood', 199, 29, 420, []], ['dark', 216, 30, 200, []], ['boss', 273, 30, 60, []]]) {
      await pg.evaluate(async ([c, r, ticks, keys]) => { const D = CLAX_DEBUG; D.start(0); await CLAX_POSES; D.G.level.whales.length = 0; D.G.chapterTimer = 0; D.teleport((c + .5) * 64, r * 64); D.advance(ticks / 120 + .02, keys); }, [c, r, ticks, keys]);
      await pg.screenshot({ path: shots + '/m_' + name + '.jpg', type: 'jpeg', quality: 82 });
    }
    assert.deepEqual(errors, []); console.log('PASS: every machine, chase, tube and breath.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
