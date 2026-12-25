#!/usr/bin/env node
/* Things a player should never have done to them, each found once by playing badly on purpose: sinking through a slope,
   being shot at a checkpoint while reading the hint, flying over a checkpoint without waking it, losing two hull for one missed
   jump in a chase, being paid for hiding from the flood, and having a lesson wiped by good news.
   Usage: node tools/fair.js */
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('./browser');

// Dash uphill and jump at every slope in the game, early and late, tapped and held. Physics alone, so it can try thousands.
function slopes(i) {
  const { P, DB, STEP } = CLAX_DEBUG, TS = P.TS, L = DB.make(i), bad = []; let n = 0; P.stepMovers(L, 0, STEP);
  for (let c = 0; c < L.cols; c++) for (let r = 0; r < L.rows; r++) {
    const s = P.SLOPE[L.grid[r][c]]; if (!s) continue; const up = s[1] > s[0] ? 1 : -1; let sunk = 0;
    for (const f of [.2, .5, .8]) for (const wait of [4, 8, 12, 16, 20, 26, 34]) for (const hold of [3, 10, 24]) {
      const x = (c + f) * TS, p = Object.assign(P.makePlayer(x, P.slopeY(c, r, L.grid[r][c], x)), { dashCool: 0 }); n++;
      for (let t = 0; t < 90; t++) {
        if (t === 2) Object.assign(p, { dashTime: P.K.dashTime, dashDir: up, vx: up * P.K.dash, vy: 0, facing: up }); if (t === 2 + wait) p.jumpBuffer = .15;
        P.stepPlayer(p, { x: up, down: false, jumpHeld: t >= 2 + wait && t < 2 + wait + hold }, L, STEP);
        if ([20, 40, 70].every(h => P.pointSolid(L, p.x, p.y - h))) { sunk++; break; }
      }
    }
    if (sunk) bad.push(`${L.art}: sinks into the slope at c${c} r${r} in ${sunk} of 63 dashes`);
  }
  return { n, bad };
}

// Come to every checkpoint of a second act twice: from high above, and to rest at after a death.
function checkpoints([i, from]) {
  const D = CLAX_DEBUG, { G, P, STEP } = D, TS = P.TS, bad = []; let n = 0; D.start(i); D.silence();
  for (let k = 0; k < G.level.checkpoints.length; k++) {
    D.start(i); const L = G.level, cp = L.checkpoints[k], p = G.player, at = `${L.art} c${(cp.x / TS).toFixed(0)}`; if (cp.x < from * TS) continue; n++;
    let high = cp.y - 120; while (high > cp.y - 1500 && high > 240 && !P.boxSolid(L, cp.x - 30, high - 170, cp.x + 30, high)) high -= 32; high += 40;
    if (P.groundBelow(L, cp.x, high, cp.y - high + 8) === cp.y) { D.teleport(cp.x, high); p.invincible = 1; D.tick(STEP); if (!cp.active) bad.push(`${at}: not woken from ${Math.round(cp.y - high)} px above`); }
    D.teleport(cp.x, cp.y); p.invincible = 1; D.tick(STEP); D.die(); D.setHeld([]); for (let t = 0; t < 108; t++) D.tick(STEP);
    let hits = 0; const deaths = G.deaths; for (let t = 0; t < 2400; t++) { const h = G.player.hp; D.tick(STEP); if (G.player.hp < h) hits++; }
    if (hits > 2 || G.deaths > deaths) bad.push(`${at}: resting there for twenty seconds costs ${hits} hull and ${G.deaths - deaths} lives`);
  }
  return { n, bad };
}

function chases(i) {
  const D = CLAX_DEBUG, { G, P, STEP } = D, TS = P.TS, bad = []; let n = 0; D.start(i); D.silence();
  for (let k = 0; k < G.level.chases.length; k++) {
    const q0 = G.level.chases[k];
    if (q0.kind === 'flood') {
      // Wake it, step back out of the door, wait. No bonus, no free lift.
      D.start(i); const L = G.level, q = L.chases[k], p = G.player, floor = P.groundBelow(L, q.wake + 70, q.y0 - 300, 400); L.enemies.length = 0; n++;
      D.teleport(q.wake + 70, floor); D.tick(STEP); if (q.state !== 'run') bad.push('the lock does not start'); const score = G.score;
      D.teleport(q.x0 - 60, floor); D.setHeld([]); for (let t = 0; t < 2880; t++) D.tick(STEP);
      if (q.state === 'done' || G.score !== score) bad.push(`waiting outside the lock for a while pays ${G.score - score}`); continue;
    }
    // Miss the jump at each pit in the chase, and at each deck over one, with the crowd close behind. One hull, not two.
    const pits = G.level.pits.filter(z => z.x > q0.x0 && z.x + z.w < q0.x1);
    for (const pit of pits) for (let x = pit.x - 4.5 * TS; x < pit.x + pit.w; x += TS * 1.5) for (const behind of [220, 300, 380]) {
      D.start(i); const L = G.level, q = L.chases[k]; if (x > pit.x - 3 * TS && x < pit.x) continue;
      let y = null; for (let g = pit.y - 11 * TS; (g = P.groundBelow(L, x, g + 4, pit.y - g - 8)) !== null;) if (!P.boxSolid(L, x - 20, g - 115, x + 20, g - 4)) y = g;
      if (y === null) continue; L.enemies.length = 0; D.teleport(x, y); D.setHeld(['right']); for (let t = 0; t < 6; t++) D.tick(STEP); if (q.state !== 'run') continue; n++;
      Object.assign(q, { front: G.player.x - behind, rest: 0 }); G.player.hp = 6; G.player.invincible = 0;
      for (let t = 0; t < 1000 && q.state === 'run'; t++) {
        const was = G.player.y, h = G.player.hp; D.tick(STEP);
        if (G.player.hp < h && G.player.y < was - 60) { if (G.player.hp < 5) bad.push(`${L.art} chase: one miss from c${(x / TS).toFixed(0)} with the crowd ${behind} px behind costs ${6 - G.player.hp} hull`); break; }
      }
    }
  }
  return { n, bad };
}

// The lesson stays when a checkpoint lights up in the middle of it.
function lessons(i) {
  const D = CLAX_DEBUG, { G, STEP } = D, bad = []; let n = 0; D.start(i); D.silence();
  for (let k = 0; k < G.level.checkpoints.length; k++) {
    D.start(i); const L = G.level, cp = L.checkpoints[k], z = L.hints.find(z => z.text && z.x < cp.x && cp.x - z.x < 420 && cp.y > z.y0 && cp.y < z.y1); if (!z) continue; n++;
    L.enemies.length = 0; D.teleport(z.x + 4, cp.y); D.tick(STEP); const text = G.toast?.s; if (!z.seen) continue; D.teleport(cp.x, cp.y); D.tick(STEP);
    if (!cp.active || G.toast.s !== text) bad.push(`${L.art}: the checkpoint wipes “${text}”`);
  }
  return { n, bad };
}

(async () => {
  const browser = await launch();
  try {
    const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(gameUrl() + (gameUrl().includes('?') ? '&' : '?') + 'test=1'); await pg.waitForFunction('window.CLAX_READY'); await pg.evaluate(() => CLAX_DEBUG.pauseSimulation());
    const bad = [], count = {}, add = (name, r) => { count[name] = (count[name] || 0) + r.n; bad.push(...r.bad); };
    for (const [i, from] of [217, 202, 166, 138, 153, 184].entries()) {
      add('slope jumps', await pg.evaluate(slopes, i)); add('checkpoints', await pg.evaluate(checkpoints, [i, from])); add('chase misses', await pg.evaluate(chases, i)); add('lessons', await pg.evaluate(lessons, i));
    }
    console.log(count); for (const b of bad) console.log('  ' + b); assert.deepEqual(errors, []); assert.equal(bad.length, 0, bad.length + ' unfair things');
    for (const [name, n] of Object.entries(count)) assert(n > 0, 'nothing tried: ' + name);
    console.log('PASS: slopes hold, checkpoints are safe and wake from above, one miss costs one hull, lessons stay up.');
  } finally { await browser.close(); }
})().catch(e => { console.error(String(e.message || e).slice(0, 400)); process.exitCode = 1; });
