#!/usr/bin/env node
/* A complete run on normal difficulty. Start at the title, play each stage
   with simulated button presses, and visit the log after a fresh page load.
   Replay notation: rj:40 holds right + jump for 40 ticks, l<50 goes left to
   column 50, r>10 goes right to column 10, ^28 waits until at or above row 28.
   No teleporting, damage overrides, or direct changes to the world. */
const assert = require('node:assert/strict');
const { launch, gameUrl } = require('./browser');
const routes = require('./routes');

// Runs inside the browser with the game's own physics clock.
// A null route starts a standalone boss check at the gate with no rescues.
function play(route) {
  const D = window.CLAX_DEBUG, { G, P, STEP } = D, { level } = G;
  const boss = level.boss;
  const keys = { r:'right', l:'left', j:'jump', s:'snap', a:'dash', b:'burst', d:'down', u:'up' };
  let prev = [], ticks = 0, sawIntake = false;
  function check(ok, note) {
    if (!ok) throw Error(level.name + ' at tick ' + ticks + ' — ' + note + ' ' + JSON.stringify(D.snapshot()));
  }
  function step(pressed) {
    D.setHeld(pressed);
    for (const key of pressed) if (!prev.includes(key)) D.press(key);
    D.tick(STEP);
    prev = pressed;
    if (boss.vacuum) sawIntake = true;
    if (++ticks % 72 === 0) D.draw();
    check(Number.isFinite(G.player.x + G.player.y) && !G.deaths, 'bad position or death');
  }
  check(G.mode === 'play' && G.player.hp === 6, 'expected normal difficulty');
  if (!route) {
    D.teleport(boss.gate + 110, boss.floor);
    step([]);
  }
  const path = route?.postcard || route;
  for (const cmd of path ? path.split(/\s+/) : []) {
    const [, buttons, op, value] = cmd.match(/^([rljsabdu]*)([:<>^])([\d.]+)$/);
    const held = [...buttons].map(b => keys[b]), end = Number(value) * P.TS;
    const more = n => op === ':' ? n < +value : op === '>' ? G.player.x < end :
      op === '<' ? G.player.x > end : G.player.y > end;
    for (let n = 0; more(n); n++) {
      check(n < 1200 && G.mode === 'play', 'stuck on ' + cmd);
      step(held);
    }
  }
  if (route?.postcard) {
    check(level.pickups.some(p => p.kind === 'postcard' && p.taken), 'missed postcard');
    check(G.mode === 'play' && G.player.hp > 0, 'failed to get back');
    return { stage: level.art, elapsed: G.elapsed, score:G.score, hp:G.player.hp };
  }
  check(boss.active && G.rescued === (route ? level.npcs.length : 0), 'missed a rescue or arena');
  // Follow the target, face it, shoot, and spend Burst in range. Hiccup
  // becomes the target while the last boss is inhaling.
  const entered = ticks;
  while (G.mode === 'play' && ticks - entered < 4800) {
    const p = G.player, target = boss.dead ? level.exit : boss.whale || boss;
    const dx = target.x - p.x, distance = Math.abs(dx), toward = dx > 0 ? 'right' : 'left';
    const input = [];
    if (boss.dead) {
      if (distance > 22) input.push(toward);
      else if (p.grounded && p.y < target.y - 80) input.push('down','jump');
    } else if (!route && boss.leap && Math.abs(p.x - boss.targetX) < 120) {
      // Use the Archivist's ground marker to dash out of the landing zone.
      input.push(boss.targetX < (boss.minX + boss.maxX) / 2 ? 'right' : 'left', 'dash');
    } else {
      if (distance > (boss.vacuum ? 128 : 210) || p.facing !== Math.sign(dx)) input.push(toward);
      if (!boss.vacuum && distance < 275 && p.over >= 50 && !prev.includes('burst')) input.push('burst');
      if (distance < 310 && p.pressure >= 10) input.push('snap');
      if (!boss.vacuum && boss.y < p.y - 130 && p.grounded && distance < 290) input.push('jump');
    }
    step(input);
  }
  check(boss.dead && G.mode === 'dialogue' && G.finishPending, 'failed to finish');
  check(boss.attackCycle > 0 && (route ? G.assists > 0 : G.assists === 0), 'no attacks or rescue assist');
  if (boss.kind !== 'refund') check(boss.stuntUsed, 'missing mid-fight move');
  if (boss.kind === 'refund') check(sawIntake && boss.unplugged, 'missed the finale');
  return { stage:level.art, rescued:G.rescued, tags:G.tags, rides:G.rideCount, rings:G.rings,
    denied:G.denied, returns:G.parries, assists:G.assists, deaths:G.deaths, score:G.score };
}

async function run() {
  const browser = await launch();
  try {
    const pg = await browser.newPage({ viewport:{ width:1280, height:720 } });
    const errors = [], results = [];
    pg.on('pageerror', e => errors.push(e.message));
    pg.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    await pg.goto(gameUrl());
    await pg.waitForFunction('window.CLAX_READY');
    await pg.evaluate(async () => {
      CLAX_DEBUG.pauseSimulation();
      if (!(await window.CLAX_PAINT).every(Boolean)) throw Error('Missing shared artwork');
    });
    for (let i = 0; i < routes.length; i++) {
      await pg.click(i ? '#next-stage' : '#start');
      await pg.evaluate(async i => {
        const D = CLAX_DEBUG;
        D.silence();
        if (D.G.level.index !== i || D.G.mode !== 'dialogue') throw Error('Bad stage transition');
        if (!(await window.CLAX_POSES).every(Boolean)) throw Error('Missing art for ' + D.G.level.art);
        D.skipDialogue();
      }, i);
      results.push(await pg.evaluate(play, routes[i]));
      if (i === routes.length - 1) {
        const script = await pg.evaluate(() => CLAX_DEBUG.G.dialogue.lines);
        assert.match(JSON.stringify(script), /walk the whale/);
        await pg.waitForFunction('!!CLAX_DEBUG.images.story_ending');
      }
      await pg.click('#dialogue-skip');
      assert.equal(await pg.textContent('#result-rank'), 'S');
    }
    console.table(results);
    assert.equal(results.reduce((n, r) => n + r.rides, 0), 7);
    for (const k of ['rings','denied','returns']) assert(results.some(r => r[k]), 'never triggered ' + k);
    await pg.click('#next-stage');
    await pg.reload();
    await pg.waitForFunction('window.CLAX_READY');
    assert.equal(await pg.textContent('#log-count'), '18/18');
    await pg.waitForSelector('#title-screen.homecoming');
    const scores = await pg.evaluate(() => JSON.parse(localStorage.getItem('clax_unsinkable_v1')).best);
    assert.deepEqual(scores, results.map(r => r.score));
    await pg.click('#open-log');
    await pg.click('#watch-ending');
    for (const panel of ['carnival', 'breath', 'ending', 'homecoming']) {
      for (let n = 0; n < 16; n++) {
        if (await pg.evaluate(() => CLAX_DEBUG.G.dialogue.panel) === panel) break;
        await pg.click('#dialogue-next');
      }
      await pg.waitForFunction(id => document.querySelector('.comic').style.backgroundImage
        .includes('/' + id + '.webp'), panel);
    }
    assert.match(await pg.evaluate(() => JSON.stringify(CLAX_DEBUG.G.dialogue.lines)), /walk the whale/);
    await pg.click('#dialogue-skip');
    assert(await pg.isVisible('#log-screen'));
    assert.deepEqual(errors, []);
    console.log('PASS: six exits, 18 rescues, seven rides, full ending, save and replay.');
  } finally {
    await browser.close();
  }
}
module.exports = play;
if (require.main === module) run().catch(err => { console.error(err); process.exitCode = 1; });
