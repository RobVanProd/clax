#!/usr/bin/env node
// Start each search from an empty album slot. Use the same player input
// runner as the campaign. Verify that even quitting mid-stage saves the card.
const {launch, gameUrl} = require('./browser');
const assert = require('node:assert/strict');
const play = require('./campaign');

const searches = [
  'r>11 rj:51 r>15.3 r:32 r:42 rj:82 :42 r>24.9 rj:46 r:3 rj:47 rja:5 rj:48 :40',
  'r>8.6 rj:48 r>11.8 r:30 r:38 rj:69 :54 rj:34 r:4 rj:67 :52 rj:46 r:4 rj:48 rja:5 rj:10 :82',
  'r>8 rj:48 r>14 rj:39 r:5 rj:87 rs>22 rj:40 r:4 rj:62 r>29 rs>35 r>38 rj:107 j:44 :3 j:78 rj:38 r:3 rj:48 :42 rj:40 r:3 rj:50 :50 rj:45 r:4 rj:45 rja:5 rj:33 :70',
  'rs>14 rj:88 r>26 rs>40.2 :30 dj:10 :69 l<36.3 :28 dj:10 :90 rj:35 r:3 rjb:10 rj:40 r>42 :54 dj:9 :79 ls<38.5 :20 dj:12 :83 r>44.5 :28 dj:15 :104 l<43 lj:46 l:3 lj:76 l<36.8 :98 rj:44 r:3 rj:108 r>45 rj:45 r:3 rj:78 r>55 :40 l<53.2 :26 j:44 :3 j:79 :35 j:44 :4 j:79 :35 r>61',
  'r>8 rj:38 r:3 rj:114 r>18 rs>24 rj:42 r:4 rj:101 r>32 :40 rj:40 r:4 rj:40 :56 rj:46 r:4 rj:48 rj:42 r>47.5 :60',
  'r>6 rj:43 r:3 rj:45 r>10 rja:10 rj:116 r>17 rj:41 r:4 rj:145 r>28 lj:32 :5 j:100 :38 r>32 rj:42 r:3 rj:122 r>42 :18 rj:44 r:3 rj:64 :37 rj:45 r:4 rj:80 :60 rj:45 r:4 rj:60 :93 rj:45 r:4 rj:76 :51 :25 r>71.2 rj:42 r:3 rj:86 :62 :17 rj:43 r:3 rj:124 :77 rj:52 r>94.5 :47 rj:45 r:4 rj:164 r>108 :100'
];

async function run() {
  const browser = await launch();
  try {
    const pg = await browser.newPage({viewport:{width:1280,height:720}});
    const errors = [], results = [], views = new Set(), captions = new Set();
    pg.on('pageerror', e => errors.push(e.message));
    pg.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    await pg.goto(gameUrl());
    await pg.waitForFunction('window.CLAX_READY');
    await pg.evaluate(() => CLAX_DEBUG.pauseSimulation());
    async function openAlbum() {
      await pg.click('#choose-stage');
      await pg.click('#open-album');
    }
    for (const [i,postcard] of searches.entries()) {
      await openAlbum();
      await pg.locator('#album-stages button').nth(i).click();
      assert(await pg.isVisible('.postcard-clue'));
      assert((await pg.textContent('#postcard-hint')).length > 30);
      await pg.click('#postcard-go');
      await pg.evaluate(async i => {
        CLAX_DEBUG.silence();
        if (CLAX_DEBUG.G.level.index !== i) throw Error('Incorrect clue destination');
        await CLAX_POSES;
        CLAX_DEBUG.skipDialogue();
      },i);
      results.push(await pg.evaluate(play,{postcard}));
      await pg.click('#pause-button');
      await pg.click('#quit');
    }
    console.table(results);
    await pg.reload();
    await pg.waitForFunction('window.CLAX_READY');
    await openAlbum();
    assert.equal(await pg.textContent('#album-count'), '6 / 6 postcards  ·  36 views');
    for (const i of searches.keys()) {
      await pg.locator('#album-stages button').nth(i).click();
      assert(await pg.isHidden('.postcard-clue'));
      await pg.click('#prev-view');
      assert.match(await pg.textContent('#view-name'), /6 \/ 6/);
      for (let j=0;j<6;j++) {
        await pg.click('#next-view');
        await pg.waitForFunction(() => {
          const im = document.getElementById('panorama');
          return im.src.includes('/vistas/') && im.complete && im.naturalWidth > 1000;
        });
        views.add(await pg.getAttribute('#panorama','src'));
        captions.add(await pg.textContent('#view-note'));
      }
    }
    assert.equal(views.size,36);
    assert.equal(captions.size,36);
    assert.deepEqual(errors,[]);
    console.log('PASS: six searches, 36 pictures, captions, paging and persistence.');
  } finally {
    await browser.close();
  }
}
run().catch(e => {console.error(e); process.exitCode=1;});
