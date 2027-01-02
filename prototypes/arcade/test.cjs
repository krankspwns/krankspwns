const assert=require('node:assert/strict'),arcade=require('./game.cjs')();
const {spawnSync}=require('node:child_process');
const {join}=require('node:path');
const games=['crown-clash','last-train','bridge','last-laugh','grand-con','gallery'];
for(let j=0;j<20;j++){
 const table=require('./game.cjs')();
 table();let preview=table(6);
 for(let k=0;k<j;k++)preview=table(1);
 const id=preview.actors[0];
 function unique(view){
   assert.equal(view.actors[0],id);
   assert.equal(new Set(view.actors).size,view.actors.length,view.game+' '+id);
 }
 unique(table(2));
 const restored=require('./game.cjs')(id);
 unique(restored());unique(restored(6));unique(restored(3));
 for(let k=0;k<4;k++){unique(restored(k));unique(restored(-3));}
 for(let k=0;k<games.length;k++){unique(table(k));unique(table(-3));}
}
const avatars=new Set();
let v=arcade();
assert.deepEqual(v.routes,games);
for(const [i,n] of [20,6,20].entries()){
 v=arcade(6+i);
 assert.equal(v.fitting,i===0?4:3);
 assert.equal(v.options.length,n+v.fitting);
 for(let slot=v.options.length-1;slot>=v.fitting;slot--){
   const expected=v.options[slot];
   v=arcade(slot);
   assert.equal(v.names[0],expected);
   assert.equal(v.options.includes("Equip"),i===0);
 }
 for(let j=0;j<n;j++){
   assert(!v.detail.includes('undefined'));
   avatars.add(v.actors[0]);v=arcade(1);
 }
 v=arcade(i===0?2:-3);
}
assert.equal(avatars.size,46);
for(const [i,id] of games.entries()){
 assert.equal(v.routes[i],id);v=arcade(i);assert.equal(v.game,id);assert.equal(v.actors[0],'cat');
 v=arcade(-3);assert.equal(v.game,'arcade');assert(!v.secret);
 const run=spawnSync(process.execPath,[join(__dirname,'..',id,'test.cjs')],{env:{},encoding:'utf8',timeout:90000});
 assert.equal(run.status,0,run.stderr);
 console.log(id,run.stdout.trim());
}
const input=[-1,0,-3,1,-3,2,-3,3,-3,4,0,-2,-3,5,-3];
const proc=spawnSync(process.execPath,[join(__dirname,'game.cjs')],{input:input.join('\n')+'\n',env:{},encoding:'utf8'});
assert.equal(proc.status,0,proc.stderr);
const frames=proc.stdout.trim().split('\n').map(s=>JSON.parse(s));
assert.equal(frames.length,input.length);
for(const [i,f] of frames.entries()){
 assert.equal(f.actors.length,f.names.length);
 if(input[i]===-3)assert.equal(f.game,'arcade');
}
console.log('All six launch paths, 46 previews and process protocol passed');

const free=require('../../lib/catalog').AVATARS;
for(const id of avatars)if(!free.includes(id))assert.equal(require('./game.cjs')(id)().actors[0],'fox');
for(const id of ['panda','not-valid','../cat','CAT']){
 const run=spawnSync(process.execPath,[join(__dirname,'game.cjs')],{
   input:'-1\n6\n',env:{PARTY_GUEST_AVATAR:id},encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 const [home,preview]=run.stdout.trim().split('\n').map(s=>JSON.parse(s));
 assert.equal(home.actors[0],id==='panda'?id:'fox');
 if(id==='panda')assert.equal(preview.actors[0],id);
}
console.log('20 free guest selections restored, 26 shop previews and invalid keys rejected');
