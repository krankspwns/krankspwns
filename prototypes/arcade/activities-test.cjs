const assert=require('node:assert/strict');
const R=require('../../lib/last-train-rules');
const parse=require('../shared-unity/room-input.cjs');
module.exports=async function check(){
 const players=Array.from({length:6},(_,i)=>({id:'private-'+i,name:'Seat '+i}));
 const room={players,settings:{events:false},code:'DEMO'};
 R.start(room);
 players.forEach((p,i)=>p.originalRole=p.role=['guard','passenger','passenger','saboteur','inspector','medic'][i]);
 R.beginNight(room);R.phase(room,'night',45);
 const me=players[0],ui=require('./activities.cjs')();
 function send(action,data){
   if(action==='ghostReveal')return R.ghostReveal(room,me,data.targetId);
   assert(['ghostClimb','earnFlip','listen','sharpen'].includes(action));
   R[action](room,me);
 }
 function render(){
   const s=R.view(room,me),v={},options=new Map();
   ui.draw(s,v,(label,fn)=>options.set(label,fn),send);
   return {s,v,options};
 }
 async function click(label){
   const {options}=render();
   assert(options.has(label),label+' absent from '+[...options.keys()]);
   await options.get(label)();
 }
 async function finish(){
   const {s,v}=render();
   assert.equal(parse('-4',v).index,-4);
   await ui.complete(s,send);
 }
 assert.throws(()=>parse('-4',render().v));
 await click('Listen at door');await click('Flip');
 const coin=room.night.listen[me.id];
 coin.flips=['tails','tails'];coin.heads=false;
 for(const count of [15,25]){
   for(let i=0;i<count;i++)await click('Rub '+i+' / '+count);
   assert(render().options.has('Flip'));coin.flips.push('tails');
 }
 assert(!render().options.has('Flip'));
 coin.heads=true;coin.flips[3]='heads';
 assert.equal(render().v.roomActivity,'balance');
 await finish();assert(coin.sharp);
 room.night.index=1;
 assert(!render().options.has('Listen at door'));
 me.alive=false;
 await click('Ghost climb');await click('Start climb');
 const view=render().v;
 assert.equal(view.courseSeed,room.climbs[me.id].seed);
 assert.equal(view.roomActivity,'climb');
 assert(!render().options.has('Reveal Seat 1'));
 await click('Back');await click('Resume climb');
 assert.equal(render().v.activityKey,view.activityKey);
 await finish();
 await assert.rejects(()=>click('Reveal Seat 1'),/peak first/);
 room.climbs[me.id].startedAt-=R.CLIMB_MIN_MS;
 await click('Reveal Seat 1');
 assert.equal(me.reports.at(-1).role,'passenger');
 assert(!R.view(room,players[1]).me.reports.some(r=>r.type==='ghostReveal'));
 assert(!render().options.has('Resume climb'));
 console.log('Room coin thresholds, sharpening, summit timing and private reveal passed');
};
