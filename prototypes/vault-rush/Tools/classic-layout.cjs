// Export the obstacles for the default, fixed island deal from the same map as the web client.
const fs=require('node:fs'), path=require('node:path');
const map=require('../../../public/vault/map.js');
if(map.VERSION!==43)throw Error('Check Classic.cs traversal constants against the updated map');
const solids=[];
for(const {beds,pad} of map.routes){
  const d=Math.hypot(pad.x,pad.z);
  for(const p of beds)solids.push({...p,ux:pad.x/d,uz:pad.z/d,h:.96});
}
for(let i=0;i<4;i++){
  for(const sign of [-1,1])solids.push({...map.point(i,14.95,sign*2.32),r:.43,h:3.2});
  for(const o of map.grove[i])solids.push({...map.point(i,o.x,o.z),r:o.r,h:o.h});
}
for(const sign of [-1,1])for(let k=0;k<15;k++){
  const a=k*.107;
  solids.push({x:sign*(7.9+8.1*Math.cos(a)),z:-34.5+5.7+6.2*Math.sin(a),r:.57,h:1.94});
}
fs.writeFileSync(path.join(__dirname,'../Unity6/Assets/Resources/Obstacles.json'),JSON.stringify({solids},(_,v)=>typeof v==='number'?+v.toFixed(6):v)+'\n');
