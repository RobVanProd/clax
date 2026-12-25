#!/usr/bin/env node
/* Play one stage's route and print where Clax is after every command of its second act. For authoring and debugging;
   tools/campaign.js is the real check. Exit code 1 if he dies, gets stuck or misses a rescue.
   Usage: node tools/stage.js 3 [--all] [--shots=dir] [--every=240] [--route="r>200 rj:40"] [--boss]
     --all    trace the first act as well          --shots  save a picture every --every ticks of the second act
     --route  try a different second act            --boss   carry on into the fight, as the campaign does */
const { launch, gameUrl } = require('./browser'), routes = require('./routes'), play = require('./campaign');
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3), flag = k => process.argv.includes('--' + k);
const n = +process.argv[2] - 1, second = arg('route') || routes.second[n], whole = routes[n].slice(0, -routes.second[n].length) + second;
(async () => {
  const browser = await launch();
  try {
    const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }); pg.on('pageerror', e => { console.error(e); process.exitCode = 1; });
    await pg.goto(gameUrl()); await pg.waitForFunction('window.CLAX_READY');
    await pg.evaluate(async n => { const D = CLAX_DEBUG; D.pauseSimulation(); D.start(n); D.silence(); await CLAX_POSES; }, n);
    if (flag('boss')) { console.log(await pg.evaluate(play, whole)); return; }
    const cmds = whole.trim().split(/\s+/), skip = flag('all') ? 0 : cmds.length - second.trim().split(/\s+/).length;
    let prev = [], shot = 0, next = 0;
    for (const [i, cmd] of cmds.entries()) {
      const every = arg('shots') && i >= skip ? +(arg('every') || 240) : 0;
      for (let from = 0, open = true; open;) {
        const r = await pg.evaluate(([cmd, prev, from, every, next]) => {
          const D = CLAX_DEBUG, { G, STEP } = D, keys = { r: 'right', l: 'left', j: 'jump', s: 'snap', a: 'dash', b: 'burst', d: 'down', u: 'up' };
          const [, buttons, op, value] = cmd.match(/^([rljsabdu]*)([:<>^])([\d.]+)$/), held = [...buttons].map(b => keys[b]), end = value * 64, p = () => G.player;
          const more = n => op === ':' ? n < +value : op === '>' ? p().x < end : op === '<' ? p().x > end : p().y > end;
          let n = from, stop = '';
          for (; more(n); n++) {
            if (n > 1200) { stop = 'STUCK'; break; } if (G.deaths) { stop = 'DIED'; break; } if (G.mode !== 'play') { stop = 'LEFT PLAY'; break; }
            D.setHeld(held); for (const k of held) if (!prev.includes(k)) D.press(k); D.tick(STEP); prev = held;
            if (every && G.elapsed * 120 >= next) { n++; stop = 'shot'; break; }
          }
          if (stop === 'shot') D.draw();
          return { stop, n, prev, t: G.elapsed, c: p().x / 64, r: p().y / 64, vx: Math.round(p().vx), vy: Math.round(p().vy), hp: p().hp, ground: p().grounded, tags: G.tags, saved: G.rescued,
            state: p().ride ? 'ride' : p().tube ? 'tube' : p().swing ? 'swing' : p().wall ? 'wall' : '', chase: G.level.chases.map(q => q.state[0] + (q.hits || '')).join(''), breaths: G.level.pickups.filter(i => i.kind === 'breath' && i.taken).length };
        }, [cmd, prev, from, every, next]);
        prev = r.prev; from = r.n; open = r.stop === 'shot';
        if (open) { await pg.screenshot({ path: `${arg('shots')}/s${n + 1}_${String(shot++).padStart(3, '0')}_c${r.c.toFixed(0)}.jpg`, type: 'jpeg', quality: 80 }); next = r.t * 120 + every; }
        else {
          if (i >= skip || r.stop) console.log(`${cmd.padEnd(9)} t${r.t.toFixed(2).padStart(6)}  c${r.c.toFixed(1).padStart(6)} r${r.r.toFixed(1).padStart(5)}  v ${String(r.vx).padStart(4)},${String(r.vy).padStart(5)}  hp ${r.hp}  ${r.ground ? 'ground' : '      '} ${r.state.padEnd(5)} tags ${r.tags} saved ${r.saved} breaths ${r.breaths} chase ${r.chase} ${r.stop}`);
          if (r.stop) { process.exitCode = 1; return; }
        }
      }
    }
    if (await pg.evaluate(() => !CLAX_DEBUG.G.level.boss.active || CLAX_DEBUG.G.rescued !== 3)) { console.log('Missed a rescue or the arena.'); process.exitCode = 1; }
  } finally { await browser.close(); }
})();
