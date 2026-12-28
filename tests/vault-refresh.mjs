import assert from 'node:assert/strict';
import {framePacer,frameStats} from '../public/vault/reuse.js';
import {peerMotion} from '../public/vault/live.js';

// Replay browser timestamps, including rounding and a faster desktop panel.
for(const hz of [30,60,90,120,144,240]){
  const pacer=framePacer(),stats=frameStats();
  let rendered=0;
  for(let i=0;i<hz*5;i++){
    const ms=Math.round(1000*i/hz);
    if(pacer.due(ms)){
      rendered++;
      pacer.tune(true,stats.sample(ms),stats);
    }
  }
  assert.ok(Math.abs(rendered-5*Math.min(hz,120))<=1,`${hz} Hz drew ${rendered} frames`);
  assert.equal(pacer.reduced,false);
  console.log(hz+' Hz callbacks, '+rendered/5+' FPS');
}
const pacer=framePacer();
for(let i=0;i<=60;i++)pacer.due(i*1000/120);
const busy={p95:17,fps:95};
assert.equal(pacer.target,120);
assert.equal(pacer.tune(true,true,busy),1);
assert.ok(pacer.reduced);
assert.ok(pacer.tune(true,true,busy)<1);
assert.equal(pacer.target,120);
pacer.tune(true,true,busy);
assert.equal(pacer.target,60);
let draws=0;
for(let i=61;i<=300;i++)if(pacer.due(i*1000/120))draws++;
assert.equal(draws,120);
for(let i=0;i<5;i++)pacer.tune(true,true,{p95:17,fps:60});
assert.equal(pacer.target,120);
assert.equal(pacer.tune(false,false,busy),1);
assert.equal(pacer.reduced,false);

// A remote jump must advance between authoritative packets at 120 FPS.
const peers=peerMotion(),pos={},pose={};
for(let i=0;i<60;i++){
  const tick=i*1000/60;
  peers.push({start:0,tick,players:[{id:'p',x:tick/200,y:tick/500,z:0}]},tick);
}
assert.ok(peers.sample(985)('p',pos,pose));
const {x}=pos,{height}=pose;
assert.ok(peers.sample(985+1000/120)('p',pos,pose));
assert.ok(Math.abs(pos.x-x-5/120)<.001);
assert.ok(Math.abs(pose.height-height-2/120)<.001);

// Deliver six queued packets together after a 100 ms quiet period.
// At 5 m/s the recovery must not jump half a metre in one 120 Hz frame.
{
  const stream=peerMotion(),point={};
  const send=(tick,at)=>stream.push({start:0,tick,players:[{id:'p',x:tick/200,z:0,dx:5}]},at);
  let prev=0,peak=0;
  for(let i=0;i<180;i++){
    const at=i*1000/120;
    if(i===60)for(let j=50;j<60;j+=2)send(j*1000/120,at);
    if(i%2===0&&(i<50||i>=60))send(at,at);
    stream.sample(at)('p',point);
    assert.ok(point.x>=prev);
    peak=Math.max(peak,point.x-prev);
    prev=point.x;
  }
  assert.ok(peak<=1.251*5/120);
  assert.ok(prev>7.3);
}
