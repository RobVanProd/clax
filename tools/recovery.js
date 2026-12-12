#!/usr/bin/env node
// Exercise the failure paths with real 120 Hz updates. Place Clax just
// under each last possible foothold, then let him fall normally.
const {launch, gameUrl} = require('./browser');
const assert = require('node:assert/strict');

async function recover() {
  const D=CLAX_DEBUG, {G,P,STEP}=D;
  D.silence();
  D.pauseSimulation();
  let slots=0, pits=0, checkpoints=0, bosses=0;
  const check=(ok,note)=>{
    if (!ok) throw Error(G.level.name+' '+note+' '+JSON.stringify(D.snapshot()));
  };
  function tick(n=1) {
    for (let i=0; i<n; i++) D.tick(STEP);
  }
  for (const i of [0,1,2,3,4,5]) {
    D.start(i);
    await CLAX_POSES;
    const L=G.level, b=L.boss;
    for (const cp of L.checkpoints) {
      G.player.invincible=1; // unsafe ground must not override a new checkpoint
      D.teleport(cp.x,cp.y);
      tick();
      check(cp.active && G.checkpoint.x===cp.x && G.safe.x===cp.x && G.safe.y===cp.y,'checkpoint missed');
      D.die();
      tick(108);
      check(G.player.hp===6 && G.player.grounded && Math.abs(G.player.x-cp.x)<2 &&
        Math.abs(G.player.y-cp.y)<2,'checkpoint respawn');
      checkpoints++;
    }
    for (const gap of L.pits) {
      const p=G.player;
      const x=gap.x+gap.w/2, y=gap.y+38;
      p.hp=6;
      D.teleport(x,y);
      const {x:sx,y:sy}=G.safe;
      for (let j=0; j<132 && p.x===x; j++) tick();
      check(p.x===sx && p.y===sy && p.hp===5 && p.invincible>1.5,
        'gap at '+gap.x/P.TS+' did not lead back to safe ground');
      check(!p.wall && !p.swing && !p.support && !p.airDash && p.grounded,'stale physics on recovery');
      D.press('jump');
      tick(2);
      check(p.vy<0,'cannot immediately jump after a fall');
      pits++;
    }
    for (const c of L.chutes) {
      D.teleport(c.x+c.w*.5,c.y); tick(2);
      check(G.player.oneWay,'mail slot not open');
      D.setHeld(['down','jump']); D.press('jump'); tick(38);
      check(G.player.y>c.y+55,'could not drop through slot');
      D.setHeld([]); slots++;
    }
    const edge=L.pits[0];
    D.teleport(edge.x+edge.w-27,edge.y+10);
    D.setHeld(['right']);
    tick(24);
    check(G.player.wall,'missed wall slide');
    D.press('jump');
    tick();
    check(G.player.vy<0 && G.player.vx<0,'cannot wall kick back up the pit');
    D.setHeld([]);
    D.teleport(b.gate+110,b.floor);
    tick(3);
    check(b.active && G.checkpoint.y===b.floor,'arena gate');
    D.damageEnemy(b,6,G.player.x,true);
    const progress=b.hp;
    D.die();
    tick(118);
    check(G.player.hp===6 && G.player.invincible>1 && b.active && !b.dead &&
      b.hp===progress && !G.bullets.length && G.player.grounded,'unsafe arena retry');
    check(Math.abs(G.player.x-b.gate-110)<10,'moved on respawn');
    bosses++;

  }
  return {pits,checkpoints,bosses,slots};
}

async function run() {
  const browser=await launch();
  try {
    const pg=await browser.newPage();
    const errors=[];
    pg.on('pageerror', e=>errors.push(e.message));
    await pg.goto(gameUrl());
    await pg.waitForFunction('window.CLAX_READY');
    const results=await pg.evaluate(recover);
    assert.deepEqual(results,{pits:34, checkpoints:22, bosses:6, slots:5});
    assert.deepEqual(errors,[]);
    console.log('PASS: all pit recoveries, wall kicks, checkpoints, boss retries and mail slots.',results);
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
