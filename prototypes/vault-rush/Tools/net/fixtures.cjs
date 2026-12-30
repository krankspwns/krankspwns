const {encode}=require('../../../../server/vault');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const file=path.join(__dirname,'../../Unity6/Assets/Resources/Wire.json');
async function main(){
 const {decode}=await import('../../../../public/vault/live.js');
 const game={},run={tick:1700000000000,start:1700000000000,phase:'run',world:{guards:[{hp:150}]},loot:[],chests:[],players:Array.from({length:12},(_,i)=>({id:String(i),x:i,z:1,hp:100,extra:'remove',nested:{x:1}}))};
 const frames=[];
 function next(){
  const f=encode(game,run);
  frames.push(JSON.parse(f.from(f.base,true)));
  return JSON.parse(f.keyframe);
 }
 const base=next();
 Object.assign(run.players[0],{x:2,z:3,y:4,dx:5,dz:6,vy:7,angle:1,run:9,grounded:12,seq:45});
 delete run.players[0].extra;run.players[0].nested.x=2;run.tick+=20;
 const expected=next();
 assert(frames[1].ops);assert.equal(decode(null,frames[1]),null);
 assert.deepEqual(decode(base,frames[1]),expected);assert.equal(base.players[0].x,0);
 run.phase='results';run.tick+=20;next();
 const json=JSON.stringify({frames,expected})+'\n';
 if(process.argv.includes('--write'))fs.writeFileSync(file,json);
 else assert.equal(fs.readFileSync(file,'utf8'),json);
 console.log('Web decoder passed full, immutable compact, missing base and results');
}
main();
