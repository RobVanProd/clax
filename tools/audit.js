#!/usr/bin/env node
/* Placement audit: every grounded prop/enemy must stand exactly on a walkable surface, nothing may sit inside
   solid terrain, and fliers must have clear water through their whole patrol envelope.  Exit code 1 on any finding.
   Usage: node tools/audit.js [--quiet] */
const { P, DB } = require('./load')(), TS = P.TS, quiet = process.argv.includes('--quiet');
const n = DB.stages ? DB.stages.length : 3; let bad = 0;
for (let i = 0; i < n; i++) {
  const L = DB.make(i), out = [], cr = (x, y) => `c${(x / TS).toFixed(1)} r${(y / TS).toFixed(1)}`;
  const moverTop = (x, y) => L.movers.some(q => x >= q.x - 4 && x <= q.x + q.w + 4 && Math.abs(q.y - y) < 2);
  const onSurface = (x, y) => !!P.probe(L, x, y - 1.5, y + 1.5, true) || moverTop(x, y);
  const gap = (x, y) => { const g = P.groundBelow(L, x, y - 1.5, 4000); return g === null ? 'no ground below' : `floats ${Math.round(g - y)}px above ground`; };
  const grounded = (kind, o, halfW = 0) => {
    if (P.pointSolid(L, o.x, o.y - 6)) return out.push(`${kind} BURIED at ${cr(o.x, o.y)}`);
    if (!onSurface(o.x, o.y)) return out.push(`${kind} FLOATING at ${cr(o.x, o.y)} (${gap(o.x, o.y)})`);
    if (halfW) for (const s of [-1, 1]) if (!onSurface(o.x + s * halfW, o.y) && !P.pointSolid(L, o.x + s * halfW, o.y - 6)) out.push(`${kind} OVERHANGS edge at ${cr(o.x, o.y)}`);
  };
  for (const e of L.enemies) {
    const k = `enemy:${e.type}`;
    if (['fly', 'charge', 'puffer'].includes(e.kind)) {
      const ax = e.kind === 'fly' ? 70 : e.kind === 'puffer' ? 80 : 0, ay = e.kind === 'fly' ? 35 : e.kind === 'puffer' ? 42 : 12;
      if (P.boxSolid(L, e.x - ax - e.w * .3, e.y - ay - e.h * .9, e.x + ax + e.w * .3, e.y + ay - 2)) out.push(`${k} flier envelope INTERSECTS TERRAIN at ${cr(e.x, e.y)}`);
    } else {
      grounded(k, e, e.kind === 'turret' ? e.w * .3 : 0);
      if (P.boxSolid(L, e.x - e.w * .3, e.y - e.h * .8, e.x + e.w * .3, e.y - 40)) out.push(`${k} body IN TERRAIN at ${cr(e.x, e.y)}`);
    }
  }
  // A player can stand on the last 12 px beyond a moving deck. Sweep the
  // entire orbit, with standing room for the suit at both extremes.
  for (const pit of L.pits) {
    if (pit.x < 0 || pit.x+pit.w > L.width || pit.bottom >= L.height) out.push('Pit out of bounds at '+cr(pit.x,pit.y));
    for (let dx=TS/2; dx<pit.w; dx+=TS) {
      if (P.groundBelow(L,pit.x+dx,pit.bottom,L.height)!==null ||
          P.pointSolid(L,pit.x+dx,pit.bottom)) out.push('Pit cuts off terrain at '+cr(pit.x+dx,pit.bottom));
    }
  }
  const margin = P.makePlayer(0,0).w / 2 + 12;
  const blocked = new Set();
  for (let f = 0; f < 1500; f++) {
    P.stepMovers(L, f / 60, 0);
    for (const q of L.movers) {
      if (!blocked.has(q) && L.pits.some(pit => q.x < pit.x+pit.w && q.x+q.w > pit.x && q.y > pit.bottom-3*TS)) {
        blocked.add(q);
        out.push('Not enough recovery space under '+q.kind+' at '+cr(q.x,q.y));
      }
      if (blocked.has(q) || !P.boxSolid(L, q.x-margin, q.y-P.K.standH,
          q.x+q.w+margin, q.y-2)) continue;
      blocked.add(q);
      out.push(`No headroom on ${q.kind} at ${cr(q.x,q.y)}`);
    }
  }
  // Second-act machinery. Belts and stamps need a floor, tubes need a clear way in and out, floods need a way up.
  for (const q of L.flows) if (q.belt) for (let x = q.x + TS / 2; x < q.x + q.w; x += TS) {
    if (!P.probe(L, x, q.y - 1.5, q.y + 1.5, true)) out.push(`belt has no floor at ${cr(x, q.y)}`);
    if (P.boxSolid(L, x - 26, q.y - P.K.standH, x + 26, q.y - 2)) out.push(`No headroom on belt at ${cr(x, q.y)}`);
  }
  for (const q of L.flows) if (q.x < 0 || q.x + q.w > L.width || q.y < 0 || q.y + q.h > L.height) out.push(`current leaves the map at ${cr(q.x, q.y)}`);
  for (const q of L.presses) {
    if (!P.probe(L, q.x, q.y - 1.5, q.y + 1.5, true)) out.push(`stamp has no floor at ${cr(q.x, q.y)}`);
    if (P.boxSolid(L, q.x - q.w * .45, q.y - q.rise - q.w, q.x + q.w * .45, q.y - 6)) out.push(`stamp hits terrain at ${cr(q.x, q.y)}`);
    if (q.period < 2.2) out.push(`stamp leaves no time to pass at ${cr(q.x, q.y)}`);
    for (const o of [...L.checkpoints, ...L.npcs, L.start]) if (Math.abs(o.x - q.x) < q.w * .5 + 60 && Math.abs(o.y - q.y) < 140) out.push(`stamp lands on a safe spot at ${cr(q.x, q.y)}`);
  }
  for (const q of L.tubes) for (const a of [q.pts[0], q.pts.at(-1)]) if (P.boxSolid(L, a.x - 24, a.y - 50, a.x + 24, a.y + 46)) out.push(`tube end in terrain at ${cr(a.x, a.y)}`);
  for (const d of L.deco) if (d.t === 'prop') { grounded(`prop ${d.n}`, d, 60); if (![1, 2, 3].includes(d.n)) out.push(`no painting for prop ${d.n}`); }
  for (const q of L.chases) if (q.x1 >= L.boss.gate || q.x0 >= q.x1 || q.y0 === q.y1) out.push(`chase runs into the arena at ${cr(q.x0, q.y0)}`);
  if (L.cuts.some((c, i) => i && c <= L.cuts[i - 1]) || Math.abs(L.cuts.at(-1) * TS - L.boss.gate) > 6 * TS) out.push('Panorama boundaries out of order');
  if (L.cuts.some((c, i) => i && c - L.cuts[i - 1] < 20)) out.push('A panorama has fewer than 20 columns to scroll by');
  if (L.pickups.filter(it => it.kind === 'postcard').length !== 1) out.push('Expected one hidden postcard');
  P.stepMovers(L, 0, 0);
  for (const q of L.whales) {
    if (P.boxSolid(L, q.x - 41, q.y - 89, q.x + 41, q.y - 10)) out.push(`Hiccup in terrain at ${cr(q.x, q.y)}`);
    if (!q.route) continue;
    // Sample both extremes of steering and the space occupied by Clax above the whale.
    for (const offset of [-134, -67, 0, 67, 134]) {
      const end = q.route.at(-1).x;
      for (let x = q.x; x < end + 10; x += 10) {
        const col = Math.min(end, x);
        const y = DB.rideLimit(L, col, DB.trackY(q, col) + offset);
        if (!Number.isFinite(y) || P.boxSolid(L, col - 32, y - 204, col + 32, y - 5)) {
          out.push(`Ride crosses terrain at ${cr(col, y)}, offset ${offset}`);
          break;
        }
      }
    }
  }
  grounded('whistle', L.whistle, 24);
  if (P.boxSolid(L, L.whistle.x - 37, L.whistle.y - 105, L.whistle.x + 37, L.whistle.y - 5))
    out.push('Whistle intersects terrain at ' + cr(L.whistle.x, L.whistle.y));
  for (const c of L.checkpoints) grounded('checkpoint', c, 20);
  for (const c of L.npcs) grounded(`npc:${c.name}`, c, 20);
  for (const c of L.signs) grounded('sign', c);
  for (const c of L.crates) grounded('crate', c, 18);
  for (const c of L.springs) grounded('spring', c, 24);
  for (const c of L.vents) grounded('vent', c, 20);
  for (const d of L.deco) if (['flag', 'crane', 'tent', 'buoy'].includes(d.t) || d.t === 'lamp' && !d.hang) grounded(`deco:${d.t}`, d);
  for (const d of L.deco) if (d.t === 'lamp' && d.hang && !P.pointSolid(L, d.x, d.y - 6) && !L.deco.some(q => q.t === 'pipe' && d.x >= q.x && d.x <= q.x + q.w * TS && Math.abs(d.y - q.y) < 20)) out.push(`deco:hanging lamp NOT UNDER A CEILING OR PIPE at ${cr(d.x, d.y)}`);
  // A trail laid out before terrain is final can land on a higher deck.
  for (let j = 0; j < L.pickups.length; j++) {
    const a = L.pickups[j];
    for (const b of L.pickups.slice(j+1)) {
      const min = [a.kind, b.kind].includes('postcard') ? 86 : [a.kind, b.kind].includes('breath') ? 70 : 47;
      if (Math.hypot(b.x-a.x, b.y-a.y) < min) out.push(`Overlapping ${a.kind} and ${b.kind} at ${cr(a.x,a.y)} / ${cr(b.x,b.y)}`);
    }
  }
  for (const it of L.pickups) if (P.pointSolid(L, it.x, it.y)) out.push(`pickup:${it.kind} IN TERRAIN at ${cr(it.x, it.y)}`);
  for (const it of L.pickups) if (!['tag', 'breath'].includes(it.kind) && !onSurface(it.x, it.y + 56)) out.push(`pickup:${it.kind} FLOATING at ${cr(it.x, it.y)} (${gap(it.x, it.y + 56)})`);
  grounded('start', L.start); grounded('exit', L.exit, 40); if (L.boss) grounded('boss', L.boss.fly ? { x: L.boss.x, y: L.exit.y } : L.boss);
  bad += out.length;
  console.log(`[${i + 1}] ${L.name || L.biome.name}: ${out.length ? out.length + ' placement finding(s)' : 'clean'}`);
  if (!quiet) for (const s of out) console.log('     ' + s);
}
console.log(bad ? `FAIL: ${bad} finding(s)` : 'PASS: all placements grounded'); process.exit(bad ? 1 : 0);
