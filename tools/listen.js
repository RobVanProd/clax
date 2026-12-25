#!/usr/bin/env node
/* Nobody on this machine has ears, so the band is measured instead. Reads the score for wrong notes, then renders every
   theme in every mood, every effect and every voice through the game's own ClaxAudio with an OfflineAudioContext, and
   finally plays the real game for a few seconds to see that the moods arrive and what schedule() costs.
   Usage: node tools/listen.js [--full] [--wav=dir] [--only=yard,boss,fx,voices,changes,anthem,score,game]
   Themes get 30 seconds each. The other moods get 7, or 30 as well with --full (a few minutes on a slow machine).
   --only takes any mix of theme names, moods and the words fx, voices, changes, anthem, score, game. --wav saves everything
   it renders, to be listened to by somebody who can. */
const fs = require('node:fs'), path = require('node:path');
const { launch, gameUrl } = require('./browser');
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const wav = arg('wav'), only = arg('only').split(',').filter(Boolean), full = process.argv.includes('--full');
const themes = ['yard', 'canal', 'fortress', 'archive', 'gates', 'carnival', 'harbor'];
const moods = {
  play: {}, chase: { chase: true }, boss: { boss: true }, phase2: { boss: true, phase: 2 }, ride: { ride: true }, dark: { dark: 1 },
  danger: { danger: true }, tube: { tube: true }, talk: { scene: 'dialogue' },
};
const wants = (...names) => !only.length || only.some(w => names.includes(w));
const problems = [], fail = s => problems.push(s);

/* ---- what the score says, bar by bar ---- */
function readScore() {
  const { SCORE, theme, writeBar } = ClaxAudio.score, bad = [], rows = [], arrs = ['play', 'chase', 'boss', 'ride', 'dark', 'talk'];
  for (let id = 0; id < SCORE.length; id++) {
    const T = theme(id), bars = T.form.reduce((n, k) => n + T.sections[k].tune.length, 0), fits = { strong: 0, chord: 0, bass: 0, busiest: 0 };
    // Every line of the score must fill its bars exactly.
    for (const k of 'ABCR') { const [chords, tune] = SCORE[id][k], lines = tune.split('|'); if (lines.length !== chords.split(' ').length) bad.push(`${T.name} ${k}: ${lines.length} bars of tune, ${chords.split(' ').length} of chords`); lines.forEach((b, i) => { const n = b.trim().split(/\s+/).reduce((n, w) => n + +w.split(':')[1], 0); if (n !== T.steps) bad.push(`${T.name} ${k} bar ${i + 1} is ${n} steps long`); }); }
    for (const k of 'ABC') for (const [f, v] of Object.entries(T[k + '_'] || {})) for (const p of [].concat(v)) if (p.length !== T.steps) bad.push(`${T.name} ${k}_ ${f}: ${p.length} steps`);
    for (const arr of arrs) for (let b = 0; b < bars * 2; b++) for (const phase of arr === 'boss' ? [1, 2] : [1]) {
      const page = writeBar(id, b, arr, phase, b % 3 === 0), at = s => page.chords[page.chords.length > 1 && s >= T.steps / 2 ? 1 : 0];
      fits.busiest = Math.max(fits.busiest, page.reduce((n, s) => n + s.length, 0));
      // Whatever sounds on a strong beat belongs to the chord, or at least to the scale (the foreman answers in his own key).
      for (let s = 0; s < T.steps; s++) if (page.strong(s)) for (const q of page.tune) if (q.s <= s && q.s + q.d > s) {
        const n = q.n % 12, inChord = at(s).tones.includes(n), inScale = T.scale.includes(n) || page.letter === 'X' && T.scale.includes((n + 5) % 12);
        fits.strong++; fits.chord += inChord; if (!inChord && !inScale) bad.push(`${T.name} ${arr} ${page.letter}${page.bar + 1} step ${s}: note ${q.n} is outside ${at(s).name} and the scale`);
      }
      const first = page[0].find(e => e[0] === 'tuba'); if (!first || first[1] % 12 !== at(0).root && !(arr === 'play' && T.name === 'carnival')) { fits.bass++; }
      for (const s of page) for (const [i, n, d, v] of s) if (![].concat(n).every(Number.isFinite) || !(d > 0) || !(v > 0) || v > 1.5) bad.push(`${T.name} ${arr} bar ${b}: bad event ${i} ${n} ${d} ${v}`);
    }
    // Form: no four bars in a row may come back within 32, note for note and drum for drum, loudness aside.
    const pages = Array.from({ length: bars * 2 }, (_, b) => JSON.stringify([...writeBar(id, b)].map(s => s.map(e => e.slice(0, 3))))), four = i => pages.slice(i, i + 4).join(); let repeat = Infinity;
    for (let i = 0; i + 4 < pages.length; i++) for (let j = i + 1; j + 4 <= pages.length && j - i < repeat; j++) if (four(i) === four(j)) repeat = j - i;
    if (repeat < 32) bad.push(`${T.name}: four bars repeat exactly after ${repeat}`);
    const share = fits.chord / fits.strong; if (share < .7) bad.push(`${T.name}: only ${Math.round(share * 100)}% of strong beats are chord tones`);
    const root = T.sections.A.chords[0][0].root, roman = T.sections.A.chords.map(b => b.map(c => (c.root - root + 12) % 12 + (c.tones[1] - c.root + 12) % 12 / 10).join('/')).join(' ');
    rows.push({ theme: T.name, bpm: T.bpm, metre: T.steps === 16 ? '4/4' : T.beat === 6 ? '6/8' : '3/4', key: T.tonic.name, bars, 'bars before an exact repeat': repeat === Infinity ? '> ' + (bars * 2 - 4) : repeat, 'chord tones on strong beats': Math.round(share * 100) + '%', 'busiest bar': fits.busiest, roman });
  }
  for (const a of rows) for (const b of rows) if (a !== b && (a.bpm === b.bpm || a.roman === b.roman)) bad.push(`${a.theme} and ${b.theme} share a tempo or a progression`);
  for (const r of rows) delete r.roman;
  return { rows, bad: [...new Set(bad)] };
}

/* ---- rendering, inside the page ---- */
function setup() {
  const db = x => 10 * Math.log10(x + 1e-12), round = (x, k = 1) => Math.round(x * 10 ** k) / 10 ** k;
  const shelf = sr => { const A = 10 ** .1, w = 2 * Math.PI * 1682 / sr, c = Math.cos(w), al = Math.sin(w) / (2 * .7072), s = 2 * Math.sqrt(A) * al; return [[A * (A + 1 + (A - 1) * c + s), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - s)], [A + 1 - (A - 1) * c + s, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - s]]; };
  /* Loudness after ITU-R BS.1770: K-weighting, 400 ms blocks, gated. The browser's own filters do the weighting and split
     the bands, in a second offline pass over the recording: left and right weighted, then lows and highs of the middle. */
  window.measure = async buf => {
    const sr = buf.sampleRate, n = buf.length, ctx = new OfflineAudioContext(4, n, sr), src = ctx.createBufferSource(), split = ctx.createChannelSplitter(4), merge = ctx.createChannelMerger(4), mid = ctx.createGain();
    src.buffer = buf; src.connect(split); mid.gain.value = .5; mid.channelCount = 1; mid.channelCountMode = 'explicit'; mid.channelInterpretation = 'discrete';
    const pass = (type, f) => { const q = ctx.createBiquadFilter(); q.type = type; q.frequency.value = f; q.Q.value = -3; return q; };
    for (const c of [0, 1]) { const a = ctx.createIIRFilter(...shelf(sr)), b = pass('highpass', 38); split.connect(a, c); a.connect(b); b.connect(merge, 0, c); split.connect(mid, c); }
    for (const [k, type, f] of [[2, 'lowpass', 250], [3, 'highpass', 2500]]) { const a = pass(type, f), b = pass(type, f); mid.connect(a); a.connect(b); b.connect(merge, 0, k); }
    merge.connect(ctx.destination); src.start(); const via = await ctx.startRendering();
    const [L, R, preL, preR] = [0, 1, 2, 3].map(c => buf.getChannelData(c)), [kL, kR, lows, highs] = [0, 1, 2, 3].map(c => via.getChannelData(c));
    let peak = 0, raw = 0, nan = 0, sum = 0, middle = 0, side = 0, hot = 0, low = 0, high = 0, gap = 0, longest = 0;
    const hop = Math.round(sr * .1), slices = [];
    for (let i = 0; i < n; i += hop) {
      let k = 0, s = 0; const end = Math.min(n, i + hop);
      for (let j = i; j < end; j++) {
        const a = L[j], b = R[j], r = Math.max(Math.abs(preL[j]), Math.abs(preR[j])), p = Math.max(Math.abs(a), Math.abs(b));
        if (a !== a || b !== b) nan++; if (p > peak) peak = p; if (r > raw) raw = r; if (r > .7) hot++;
        s += a * a + b * b; middle += (a + b) ** 2; side += (a - b) ** 2; low += lows[j] ** 2; high += highs[j] ** 2; k += kL[j] ** 2 + kR[j] ** 2;
      }
      slices.push(k / hop); sum += s; gap = db(s / (end - i) / 2) < -60 ? gap + (end - i) / sr : 0; longest = Math.max(longest, gap);
    }
    const z = slices.slice(3).map((x, i) => (x + slices[i] + slices[i + 1] + slices[i + 2]) / 4), l = x => db(x) - .691, mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), loud = z.filter(x => l(x) > -70), gate = l(mean(loud)) - 10, all = middle / 4 + 1e-12;
    return { peak: round(db(peak * peak)), raw: round(db(raw * raw)), hot: round(hot / n * 100, 2), nan, rms: round(db(sum / n / 2)), lufs: round(l(mean(loud.filter(x => l(x) > gate)))), momentary: round(l(Math.max(...z, 0))), gap: round(longest, 1), low: Math.round(low / all * 100), mid: Math.round(Math.max(0, 1 - (low + high) / all) * 100), high: Math.round(high / all * 100), width: Math.round(side / (middle + side + 1e-12) * 100) };
  };
  // One performance. Channels 3 and 4 hold the mix as it was before the soft ceiling, so overload cannot hide.
  window.perform = async ({ id = 0, length = 30, mood = {}, at = 0, script, also, keep, seed, hop = .14, bare }) => {
    const sr = 44100, ctx = new OfflineAudioContext(4, Math.ceil(length * sr), sr), count = { nodes: 0 };
    for (const k of ['Oscillator', 'BufferSource', 'Gain', 'BiquadFilter', 'StereoPanner', 'Convolver', 'Delay']) { const f = ctx['create' + k].bind(ctx); ctx['create' + k] = (...a) => { count.nodes++; count[k] = (count[k] || 0) + 1; return f(...a); }; }
    const band = new ClaxAudio(ctx); if (seed) { let s = seed; band.rnd = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) band.rnd(); }
    band.volume = 1; band.init(); const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(4); band.brim.connect(split); split.connect(merge, 0, 2); split.connect(merge, 1, 3); merge.connect(ctx.destination);
    band.stage = Math.min(id, 5); band.step = 0; const costs = []; let broke = '';
    if (script) script(band); else {
      band.running = true; band.mood({ scene: id > 5 ? 'title' : 'play' }); if (!at) band.mood(mood);
      const tick = () => { const t = performance.now(); band.schedule(); costs.push(performance.now() - t); };
      tick(); for (let t = hop; t < length; t += hop) ctx.suspend(t).then(() => { try { if (at && ctx.currentTime >= at) band.mood(mood); tick(); } catch (e) { broke ||= e.stack.slice(0, 300); } ctx.resume(); });
    }
    if (also) also(band, ctx);
    const began = performance.now(), buf = await ctx.startRendering(), took = performance.now() - began, m = bare ? {} : await measure(buf); costs.sort((a, b) => a - b);
    const out = { ...m, broke, nodes: count.nodes, sources: (count.Oscillator || 0) + (count.BufferSource || 0), voices: band.peak, arr: band.now?.arr, ms: Math.round(took), cost: { mean: costs.reduce((a, b) => a + b, 0) / Math.max(1, costs.length), p95: costs[Math.floor(costs.length * .95)] || 0, max: costs.at(-1) || 0 } };
    // A coarse fingerprint, enough to tell two performances apart.
    const d = buf.getChannelData(0); out.print = []; for (let i = 0; i < d.length; i += 97) out.print.push(d[i]);
    if (keep) { const pcm = new Int16Array(buf.length * 2); for (let c = 0; c < 2; c++) { const x = buf.getChannelData(c); for (let i = 0; i < buf.length; i++) pcm[i * 2 + c] = Math.max(-1, Math.min(1, x[i])) * 32767; } const b = new Uint8Array(pcm.buffer); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); out.pcm = btoa(s); }
    return out;
  };
}
const differ = (a, b) => { let d = 0, s = 1e-12; for (let i = 0; i < a.length; i++) { d += (a[i] - b[i]) ** 2; s += a[i] ** 2 + b[i] ** 2; } return Math.sqrt(d / s); };
function save(name, r) {
  if (!wav || !r.pcm) return; const data = Buffer.from(r.pcm, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.mkdirSync(wav, { recursive: true }); fs.writeFileSync(path.join(wav, name + '.wav'), Buffer.concat([h, data]));
}
const show = r => ({ 'peak dB': r.peak, 'before ceiling': r.raw, 'in ceiling %': r.hot, 'RMS': r.rms, LUFS: r.lufs, 'loudest .4s': r.momentary, 'gap s': r.gap, 'low/mid/high %': `${r.low}/${r.mid}/${r.high}`, 'side %': r.width, nodes: r.nodes, voices: r.voices });
function common(name, r) {
  if (r.broke) fail(`${name}: ${r.broke}`);
  if (r.nan) fail(`${name}: ${r.nan} samples are not numbers`);
  if (r.peak >= 0) fail(`${name}: peak ${r.peak} dBFS`);
  if (r.raw >= 0) fail(`${name}: ${r.raw} dBFS going into the ceiling, so it is being squashed`);
}
module.exports = { setup };

if (require.main === module) (async () => {
  const browser = await launch(), began = Date.now();
  try {
    const errors = [], studio = async () => {
      const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      pg.on('pageerror', e => errors.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
      await pg.goto(gameUrl()); await pg.waitForFunction('window.CLAX_READY'); await pg.evaluate(setup);
      // This page only renders sound, so the title screen behind it need not be painted sixty times a second.
      await pg.evaluate(() => { window.requestAnimationFrame = () => 0; }); return pg;
    };
    const [pg, second] = await Promise.all([studio(), studio()]), share = f => Promise.all([f(pg), f(second), f(pg), f(second)]);
    if (wants('score')) { const { rows, bad } = await pg.evaluate(readScore); console.log('\nTHE SCORE'); console.table(rows); bad.forEach(fail); }

    // Themes and moods, four at a time.
    const jobs = []; for (const [id, name] of themes.entries()) for (const [m, mood] of Object.entries(moods)) if ((id < 6 || m === 'play') && (!only.length || only.includes(name) && (!only.some(w => moods[w]) || only.includes(m)) || !only.some(w => themes.includes(w)) && only.includes(m))) jobs.push({ id, name, m, mood });
    const rows = {}, run = async pg => { for (let j; j = jobs.shift();) { const r = await pg.evaluate(o => perform(o), { id: j.id, length: j.m === 'play' || full ? 30 : 7, mood: j.mood, keep: !!wav, seed: 11 + j.id }); save(j.name + '-' + j.m, r); rows[j.name + ' ' + j.m] = r; } };
    await share(run);
    if (Object.keys(rows).length) { console.log(`\nTHEMES, 30 s each, and their moods, ${full ? 30 : 7} s each`); console.table(Object.fromEntries(Object.entries(rows).sort((a, b) => themes.indexOf(a[0].split(' ')[0]) - themes.indexOf(b[0].split(' ')[0])).map(([k, r]) => [k, show(r)]))); }
    for (const [k, r] of Object.entries(rows)) { common(k, r); if (r.gap > 1) fail(`${k}: silent for ${r.gap} s`); if (r.lufs < -40) fail(`${k}: too quiet to hear, ${r.lufs} LUFS`); if (r.voices > 72) fail(`${k}: ${r.voices} voices at once`); }
    const stage = themes.slice(0, 6).filter(t => rows[t + ' play']), level = stage.map(t => rows[t + ' play'].lufs), spread = Math.max(...level) - Math.min(...level);
    if (stage.length > 1) { console.log(`Stage themes lie within ${spread.toFixed(1)} dB of each other.`); if (spread > 6) fail(`stage themes differ by ${spread.toFixed(1)} dB`); }
    // A mood has to be audible as a change, and a theme must not sound like its neighbor.
    for (const t of stage) for (const m of Object.keys(moods).slice(1)) if (rows[t + ' ' + m] && differ(rows[t + ' play'].print, rows[t + ' ' + m].print) < .1) fail(`${t}: ${m} sounds like plain play`);
    for (const a of stage) for (const b of stage) if (a < b && differ(rows[a + ' play'].print, rows[b + ' play'].print) < .5) fail(`${a} and ${b} sound alike`);

    // The game can be started while the short things are still rendering. It waits for them before it times anything.
    const rest = (async () => {
    if (wants('fx')) {
      const out = {}; const names = await pg.evaluate(() => Object.keys(ClaxAudio.score.SOUNDS)); const list = names.flatMap(n => ['step', 'whistle'].includes(n) ? themes.slice(0, 6).map((t, i) => [n + ' ' + t, n, i]) : [[n, n, 0]]), prints = {};
      const go = async pg => { for (let q; q = list.shift();) { const [label, name, id] = q, two = await pg.evaluate(async ([name, id, keep]) => { const one = o => perform({ id, length: 2, script: b => b.fx(name), ...o }); return Promise.all([one({ keep, seed: 5 }), one({ bare: true, seed: 6 })]); }, [name, id, !!wav]); save('fx-' + label.replace(' ', '-'), two[0]); out[label] = two[0]; prints[label] = differ(two[0].print, two[1].print); } };
      await share(go);
      console.log('\nEFFECTS'); console.table(Object.fromEntries(Object.entries(out).map(([k, r]) => { const { RMS, 'gap s': _, ...s } = show(r); return [k, { ...s, 'two plays differ': prints[k].toFixed(2) }]; })));
      for (const [k, r] of Object.entries(out)) { common(k, r); if (r.momentary < (k.startsWith('step') ? -52 : -46)) fail(`${k}: inaudible at ${r.momentary} LUFS`); if (prints[k] < .02) fail(`${k}: two plays are identical`); }
      // Tags in a row must climb, and start again after a pause.
      const climb = await pg.evaluate(async () => { const notes = []; await perform({ length: 2.4, script: b => { const f = b.bar; b.bar = function (t, name, n, ...a) { if (name === 'xylo') notes.push(n); return f.call(this, t, name, n, ...a); }; for (const t of [.1, .2, .3, .4, .5, .6, .7, .8, 2.1]) b.ctx.suspend(t).then(() => { b.fx('tag'); b.ctx.resume(); }); } }); return notes; });
      if (climb.length !== 9 || climb.slice(1, 8).some((n, i) => n <= climb[i]) || climb[8] !== climb[0]) fail('tags do not climb: ' + climb);
      // A crowd of effects on top of a chase must stay under the ceiling.
      const pile = await pg.evaluate(keep => { const names = ['burst', 'hurt', 'stamp', 'hit', 'thud', 'chase', 'sneeze', 'snap', 'tag', 'dash']; let k = 0; const f = ClaxAudio.prototype.schedule; ClaxAudio.prototype.schedule = function () { f.call(this); if (this.ctx.currentTime > 1 && k++ % 5 === 0) for (let i = 0; i < 4; i++) this.fx(names[(k / 5 + i * 3 | 0) % 10], (i - 1.5) / 2); }; return perform({ id: 0, length: 12, mood: { chase: true }, keep }).finally(() => ClaxAudio.prototype.schedule = f); }, !!wav);
      save('fx-pile-up', pile); common('four effects every .35 s over a chase', pile); console.log('Pile-up, four big effects every .35 s over a chase:', JSON.stringify(show(pile)));
    }
    if (wants('voices')) {
      const out = {}, cast = await pg.evaluate(() => [...Object.keys(ClaxAudio.score.CAST), 'MABEL', 'A LIGHTHOUSE KEEPER']);
      for (const who of cast) { const text = who === 'HICCUP' ? '“I would like to speak to your mother.”' : 'That is municipal air. Hand over the entire mammal, if you would.'; const [long, short] = await pg.evaluate(async ([who, text, keep]) => [await perform({ length: 2.2, keep, seed: 5, script: b => b.speak(who, text) }), await perform({ length: 2.2, seed: 5, script: b => b.speak(who, 'Hic.') })], [who, text, !!wav]); save('voice-' + who.toLowerCase().replace(/ /g, '-'), long); out[who] = long; long.short = short; common('voice ' + who, long); if (long.momentary < -42) fail(`voice ${who}: inaudible at ${long.momentary} LUFS`); if (long.momentary > -18) fail(`voice ${who}: not quiet, ${long.momentary} LUFS`); if (short.gap < long.gap + .4) fail(`voice ${who}: a short line talks as long as a long one`); }
      const cut = await pg.evaluate(() => perform({ length: 2.2, seed: 5, script: b => { b.speak('CLAX', 'I read half the warning, and I would like that noted in the report.'); b.ctx.suspend(.4).then(() => { b.hush(); b.ctx.resume(); }); } })); if (cut.gap < out.CLAX.gap + .4) fail('a skipped line goes on talking');
      console.log('\nVOICES'); console.table(Object.fromEntries(Object.entries(out).map(([k, r]) => [k, { ...show(r), 'seconds of sound, long line / short line': (2.2 - r.gap).toFixed(1) + ' / ' + (2.2 - r.short.gap).toFixed(1) }])));
    }
    if (wants('changes')) {
      // One long performance that changes its mind at awkward moments. Each change has to land on a beat or a bar line, soon,
      // and the music has to carry straight on through it.
      const calm = { scene: 'play', chase: false, boss: false, phase: 1, ride: false, won: false, dark: 0, danger: false }, plan = [[3.3, { chase: true }, 'chase'], [7.1, {}, 'play'], [10.37, { boss: true }, 'boss'], [16.9, { boss: true, phase: 2 }, 'boss up'], [21.23, { won: true }, 'ride'], [24.71, { dark: 1 }, 'dark'], [29.1, { scene: 'dialogue' }, 'talk'], [32.45, { ride: true }, 'ride'], [35.3, {}, 'play']];
      const tours = await Promise.all([pg, second].map((pg, i) => pg.evaluate(async ([id, calm, plan, keep]) => {
        const log = [], beats = []; const r = await perform({ id, length: 39, keep, seed: 9, also: (b, ctx) => {
          let was = ''; const f = b.beat; b.beat = function () { const tick = this.tick, page = this.page, T = f.call(this), now = this.now.arr + (this.now.lift ? ' up' : ''); if (tick % T.beat === 0) beats.push(this.next); if (now !== was) { log.push({ now, at: this.next, on: page ? tick % T.beat ? 'nothing' : 'beat' : 'bar' }); was = now; } return T; };
          for (const [t, m] of plan) ctx.suspend(t).then(() => { b.mood({ ...calm, ...m }); ctx.resume(); });
        } });
        let hole = 0; for (let i = 1; i < beats.length; i++) hole = Math.max(hole, beats[i] - beats[i - 1]); return { ...r, log, hole, print: null };
      }, [i ? 5 : 0, calm, plan, !!wav])));
      const seen = {};
      tours.forEach((r, i) => { const name = i ? 'carnival' : 'yard'; save('changes-' + name, r); common('changes in the ' + name, r); if (r.gap > .6) fail(`changes in the ${name}: silent for ${r.gap} s`); if (r.hole > 1.2) fail(`changes in the ${name}: ${r.hole.toFixed(2)} s between two beats`);
        const log = r.log.filter(q => q.at > 1); plan.forEach(([t, , want], k) => { const q = log[k]; if (!q || q.now !== want) return fail(`changes in the ${name}: expected ${want}, heard ${q ? q.now : 'nothing'}`); (seen[(k ? plan[k - 1][2] : 'play') + ' to ' + want] ??= {})[name] = `${(q.at - t).toFixed(2)} s, on the ${q.on}`; if (q.on === 'nothing' || q.at - t > 2.8) fail(`changes in the ${name}: ${want} came after ${(q.at - t).toFixed(2)} s on the ${q.on}`); }); });
      console.log('\nCHANGES: how long the band takes to follow, and where the change lands'); console.table(seen);
    }
    if (wants('anthem')) {
      // The anthem's platforms change every 1.6 s on their own clock. After a few of them the band should be on their beat.
      const off = await pg.evaluate(async () => {
        const out = {};
        for (const gap of [1.6, 1.75, 1.5]) { const late = out[gap + ' s'] = []; await perform({ id: 2, length: 18, also: (b, ctx) => { for (let k = 0, t = 1.1234; t < 17.5; k++, t += gap) ctx.suspend(t).then(() => { const d = (t - b.pulse.at) / b.pulse.len; late.push(Math.round((d - Math.round(d)) * b.pulse.len * 1000)); b.fx(k % 2 ? 'tock' : 'tick'); ctx.resume(); }); } }); }
        return out;
      });
      console.log('\nTHE ANTHEM: milliseconds between each platform change and the band’s nearest beat'); for (const [k, late] of Object.entries(off)) console.log('  every', k + ':', late.join(', '));
      for (const [k, late] of Object.entries(off)) if (late.slice(-4).some(d => Math.abs(d) > 25)) fail(`the band does not find the beat of platforms ${k} apart: ${late}`);
    }
    })();
    await Promise.all([rest, wants('game') && game(browser, rest)]);
    if (wants('game')) {
      // The same, called sixty times a second with no painting in the way, for the two busiest scores.
      const client = await pg.context().newCDPSession(pg), out = {};
      for (const rate of [1, 4]) {
        await client.send('Emulation.setCPUThrottlingRate', { rate });
        for (const id of [1, 5]) out[`${themes[id]} boss, last stand${rate > 1 ? ', four times slower' : ''}`] = await pg.evaluate(async id => { const t = []; await perform({ id, length: 12, mood: { boss: true, phase: 2 }, hop: 1 / 60, bare: true, also: b => { const f = b.schedule; b.schedule = function () { const a = performance.now(); f.call(this); t.push(performance.now() - a); }; } }); const u = t.slice(240).sort((a, b) => a - b), k = x => +x.toFixed(2); return { frames: u.length, 'mean ms': k(u.reduce((a, b) => a + b, 0) / u.length), 'p95 ms': k(u[Math.floor(u.length * .95)]), 'max ms': k(u.at(-1)) }; }, id);
      }
      await client.send('Emulation.setCPUThrottlingRate', { rate: 1 }); console.log('\nschedule() at sixty frames a second'); console.table(out);
      for (const [k, v] of Object.entries(out)) if (v['mean ms'] > 1.5) fail(`schedule() takes ${v['mean ms']} ms a frame: ${k}`);
    }
    if (errors.length) fail('console: ' + errors.join(' | '));
  } finally { await browser.close(); }
  console.log(`\n${((Date.now() - began) / 1000).toFixed(0)} s`);
  if (problems.length) { console.log('FAIL\n  ' + problems.join('\n  ')); process.exitCode = 1; } else console.log('PASS: the band is in tune, audible, and under the ceiling.');
})().catch(e => { console.error(e); process.exitCode = 1; });

/* ---- the game itself ---- */
// One of everything that changes the band's mood, in a small room built with the game's own builder.
function room() {
  const { DB } = CLAX_DEBUG;
  DB.stages[0].fn = () => {
    const B = DB.builder(0, 170, 42); B.cuts(10, 40, 80, 142); B.T(0, 30, 'F170'); B.start(4, 28); B.whistle(8, 28, 'KLAK!');
    B.dark(20, 40, .9); B.tube([[50, 28.5], [58, 20], [68, 14]], { vx: 6, speed: 3 }); B.whale(80, 28.8, [[86, 27, 0], [92, 26, 1], [98, 27, 0], [130, 28]]);
    for (const g of [0, 1]) B.beat(72 + g * 3, 28, 2, g);
    B.cp(104, 28); B.chase(108, 128, { art: ['mail'], name: 'RUN!' }); B.arena(142, 168, 30, 167); return B.done();
  };
}
async function game(browser, rest) {
  const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [], notes = {};
  pg.on('pageerror', e => errors.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  // The game keeps its band to itself, so take note of it as it is made.
  await pg.addInitScript(() => { let Real; Object.defineProperty(window, 'ClaxAudio', { configurable: true, get: () => Real, set: v => { Real = class extends v { constructor(...a) { super(...a); window.band = this; } }; Real.score = v.score; } }); });
  await pg.goto(gameUrl()); await pg.waitForFunction('window.CLAX_READY');
  const check = (ok, s) => { if (!ok) fail('game: ' + s); }, until = async (what, s, ms = 6000) => { try { await pg.waitForFunction(what, null, { timeout: ms, polling: 30 }); } catch (e) { fail(`game: ${s} (${JSON.stringify(await pg.evaluate(() => ({ now: band.now, mood: band.m, running: band.running, state: band.ctx?.state, bars: band.bars })))})`); } };
  check(await pg.evaluate(() => band.ctx === null), 'sound was started before anyone touched anything');
  await pg.keyboard.press('ArrowDown'); await until('band.now?.id === 6 && band.step > 2', 'the title has no music after a key press');
  await pg.evaluate(room); await pg.click('#start'); await until('band.now?.arr === "talk"', 'the opening comic has no quiet music'); await pg.keyboard.press('Enter'); await until('band.talk && band.dipLevel < 1', 'a line in the comic has no voice, or the music does not make room for it');
  await pg.click('#dialogue-skip'); check(await pg.evaluate(() => !band.talk), 'a voice goes on after the comic is skipped'); await until('band.now.arr === "play" && band.now.id === 0', 'the stage theme does not start');
  // From here the test moves the world and the game's own frame loop tells the band. Moods must arrive on the beat.
  const go = (c, r, seconds, keys = []) => pg.evaluate(([c, r, s, keys]) => { const D = CLAX_DEBUG; D.pauseSimulation(); D.teleport((c + .5) * 64, r * 64); D.G.player.hp = 6; D.G.player.invincible = 0; D.G.toastTimer = 0; D.advance(s, keys); return { hp: D.G.player.hp, night: D.G.night }; }, [c, r, seconds, keys]);
  await go(25, 30, 2); await until('band.now.arr === "dark"', 'the dark does not thin the music'); await go(10, 30, 2); await until('band.now.arr === "play"', 'daylight does not bring the band back');
  await go(50, 30, .3, ['right']); await until('band.m.tube && band.muffle === 700', 'a post tube does not muffle the band'); await go(10, 30, .1); await pg.evaluate(() => { CLAX_DEBUG.G.player.tube = null; });
  await pg.evaluate(() => { const D = CLAX_DEBUG, q = D.G.level.whales.find(q => q.route); D.teleport(q.x, q.y - 120); D.advance(.5); }); await until('band.m.ride && band.now.arr === "ride"', 'a ride does not open up the music');
  await pg.evaluate(() => { const D = CLAX_DEBUG; D.press('dash'); D.advance(.4); }); await go(110, 30, .5); await until('band.now.arr === "chase" && band.tempo > 133', 'a chase does not raise the tempo');
  await pg.evaluate(() => { const { G } = CLAX_DEBUG; Object.assign(G.level.chases[0], { state: 'done', over: G.time - 9 }); }); await go(146, 30, .3); await until('band.now.arr === "boss" && band.bars >= 0', 'the foreman has no music');
  check(await pg.evaluate(() => { const D = CLAX_DEBUG, b = D.G.level.boss, p = D.G.player; D.damageEnemy(b, b.hp - b.maxHp * .45, p.x, true); for (let n = 0; n < 60 && (b.act !== 2 || b.attackPhase === 'shift'); n++) { p.hp = 6; p.invincible = 1; D.advance(.1); } return b.act === 2 && !b.dead; }), 'the foreman has no second act');
  await until('band.now.lift === 2', 'no second wind in the second act');
  // What the band costs the main thread, at its busiest, on this machine and on one a quarter as fast.
  const client = await pg.context().newCDPSession(pg), cost = async rate => { await client.send('Emulation.setCPUThrottlingRate', { rate }); await pg.evaluate(() => { const f = band.constructor.prototype.schedule, t = []; band.schedule = function () { const a = performance.now(); f.call(this); t.push(performance.now() - a); }; band.costs = t; }); await pg.waitForTimeout(3000); const r = await pg.evaluate(() => { const t = band.costs.slice().sort((a, b) => a - b), sum = t.reduce((a, b) => a + b, 0); return { calls: t.length, 'mean ms': +(sum / t.length).toFixed(3), 'p95 ms': +t[Math.floor(t.length * .95)].toFixed(2), 'max ms': +t.at(-1).toFixed(2), 'share of one core %': +(sum / 30).toFixed(2), voices: band.busy.filter(e => e > band.ctx.currentTime).length }; }); await client.send('Emulation.setCPUThrottlingRate', { rate: 1 }); return r; };
  await rest; notes['this machine'] = await cost(1); notes['four times slower'] = await cost(4);
  await pg.evaluate(() => { const D = CLAX_DEBUG; D.damageEnemy(D.G.level.boss, 9999, D.G.player.x, true); }); await until('band.last.win && band.now.arr === "ride"', 'winning has no fanfare and no victory lap');
  // Quiet means idle: nothing is scheduled while paused or muted, and a muted machine stops mixing.
  await pg.evaluate(() => { CLAX_DEBUG.pauseSimulation(false); }); await pg.keyboard.press('Escape'); await until('CLAX_DEBUG.G.mode === "pause"', 'no pause'); await pg.waitForTimeout(150);
  const still = async why => { const a = await pg.evaluate(() => [band.step, band.made]); await pg.waitForTimeout(700); const b = await pg.evaluate(() => [band.step, band.made]); check(a[0] === b[0] && a[1] === b[1], `the band goes on working while ${why}`); };
  await still('paused'); await pg.keyboard.press('Escape'); await pg.keyboard.press('m'); await pg.waitForTimeout(700); await still('muted'); check(await pg.evaluate(() => band.ctx.state === 'suspended'), 'a muted machine goes on mixing');
  await pg.evaluate(() => { window.before = band.step; }); await pg.keyboard.press('m'); await until('band.ctx.state === "running" && band.step > before', 'the band does not come back after a mute');
  console.log('\nTHE GAME. What schedule() costs in the last stand of a boss fight:'); console.table(notes);
  if (errors.length) fail('console: ' + errors.join(' | ')); await pg.close();
}
