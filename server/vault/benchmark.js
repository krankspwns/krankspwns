// Local wire parity and bandwidth check. No network or production seats.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {change,advance}=require('../../lib/vault');
const {encode}=require('./index');

async function run(steps){
  const {decode}=await import('../../public/vault/live.js');
  for(const n of [4,8,12]){
    const players=Array.from({length:n},(_,i)=>({id:randomUUID(),name:'Player'+i,av:'fox',acc:''}));
    const r={phase:'lobby',players,hostId:players[0].id},game={};
    change(r,players[0],{action:'start'},Date.now());
    r.world.hz=60;
    let baseline=0,bytes=0,state,slow,generic=0;
    for(let j=0;j<steps;j++){
      const inputs={};
      for(const [i,p] of players.entries()){
        const a=3*i+j/70;
        inputs[p.id]={at:r.tick,x:Math.sin(a),z:Math.cos(a),face:a,seq:j+1,op:j%20===0?'punch':j%25===0?'grab':j%41===0?'jump':''};
      }
      advance(r,inputs,r.start+Math.round((j+1)*1000/60));
      const packet=encode(game,r),{full,keyframe,delta}=packet;
      const wire=packet.from(packet.base,true);
      generic+=Buffer.byteLength(delta||keyframe);
      if(!(j%2)){
        slow=decode(slow,JSON.parse(packet.from(slow?.frameId,true)));
        assert.deepEqual(slow,JSON.parse(keyframe));
      }
      if(delta)assert.equal(decode(null,JSON.parse(delta)),null);
      state=decode(state,JSON.parse(wire));
      assert.deepEqual(state,JSON.parse(keyframe));
      baseline+=Buffer.byteLength(full);
      bytes+=Buffer.byteLength(wire);
    }
    const mbps=b=>(n*b*8/steps*60/1e6).toFixed(2);
    console.log(n+' seats, '+steps+' frames, '+mbps(baseline)+' full, '+mbps(generic)+' delta, '+mbps(bytes)+' compact Mbps, '+Math.round(100*(1-bytes/baseline))+'% saved');
    assert.ok(bytes<baseline*.6&&bytes<generic);
  }
}
module.exports=run;
if(require.main===module)run(4000);
