const assert=require('node:assert/strict');
const {floorAction}=require('../../lib/last-train-rules');
const lounge=require('./lounge.cjs');
const one={id:'private-a',name:'Ada',alive:true},two={id:'private-b',name:'Bo',alive:true};
const room={openFloor:true,phase:'discussion',deadline:Date.now()+120000,players:[one,two],
 loungeSpots:{[one.id]:{x:.4,y:.5},[two.id]:{x:.55,y:.5}}};
function draw(me){
 const v={detail:'',options:[]},actions=[];
 lounge({me,meId:me.id,players:room.players,phase:room.phase,spots:room.loungeSpots,punches:room.punches},v,
   (label,action,data)=>{v.options.push(label);actions.push({label,action,...data});});
 assert(!JSON.stringify(v).includes('private-'));
 for(const t of v.map)if(t.actionPlusOne)assert.equal(actions[t.actionPlusOne-1].label,t.label);
 return actions;
}
const stale=draw(two).find(a=>a.action==='roam');
assert(stale);
const punch=draw(one).find(a=>a.action==='punch');
assert.equal(punch.targetId,two.id);
floorAction(room,one,punch);
const landing=room.loungeSpots[two.id];
assert(Number.isFinite(landing.bump));
floorAction(room,two,stale);
assert.equal(room.loungeSpots[two.id],landing);
const fresh=draw(two).find(a=>a.action==='roam');
floorAction(room,two,fresh);
assert.equal(room.loungeSpots[two.id].x,fresh.x);
assert.equal(draw({...two,alive:false}).length,0);
assert.equal(draw({...two,observer:true}).length,0);
assert.equal(draw({...two,departed:true}).length,0);
console.log('Lounge actions passed knockback, stale movement, marker privacy and spectator checks');
