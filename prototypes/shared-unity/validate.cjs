const fs=require('node:fs'),assert=require('node:assert/strict'),z=require('node:zlib');
const {avatars,accessories}=require('../../public/models/avatars/manifest.json');
assert.equal(fs.readFileSync(__dirname+'/Runtime/GearCatalog.cs','utf8'),require('./gear-catalog.cjs')());
for(const [folder,roster] of [['Roster',avatars],['Gear',accessories]]){
const dir=__dirname+'/Runtime/Resources/'+folder+'/';
assert.deepEqual(fs.readdirSync(dir).filter(n=>n.endsWith('.bytes')).sort(),roster.map(a=>a.id+'.bytes').sort());
for(const a of roster){
 const data=z.gunzipSync(fs.readFileSync(dir+a.id+'.bytes'));
 let pos=data.indexOf(10)+1;
 const {nodes,meshes,textures}=JSON.parse(data.subarray(0,pos));
 assert(meshes.length);
 if(folder==='Gear'){
   assert.equal(meshes.reduce((n,m)=>n+m.tri/3,0),a.triangles,a.id);
   assert(meshes.every(m=>!m.skin));
 }else for(const n of [...a.sockets,'Head','Torso','Hips','Leg_L','Leg_R','Arm_L','Arm_R'])assert(nodes.some(b=>b.name===n),a.id+n);
 nodes.forEach((b,i)=>assert(b.pos.every(Number.isFinite)&&b.parent>=-1&&b.parent<i));
 for(const size of textures){assert.equal(data.readUInt32BE(pos),0x89504e47);pos+=size;}
 for(const m of meshes){
  assert(nodes[m.node]&&m.texture>=-1&&m.texture<textures.length&&m.tri%3===0);
  for(let i=0;i<m.count;i++){
   if(folder==='Gear')assert(Math.hypot(...[0,4,8].map(k=>data.readFloatLE(pos+k)))<=1.601);
   for(let j=0;j<(m.skin?20:12);j++,pos+=4){
    const num=data.readFloatLE(pos);assert(Number.isFinite(num));
    if(j>=12&&j<16)assert(nodes[num]);
   }
  }
  for(let i=0;i<m.tri;i++,pos+=4)assert(data.readUInt32LE(pos)<m.count);
 }
 assert.equal(pos,data.length);
}
console.log(roster.length,folder,'assets passed');
}
