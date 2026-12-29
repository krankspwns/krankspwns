// node flat-compass.mjs RAW/court.bin OUT/court.bin      before pack.mjs
// Paints the pale half of every compass point the same blue as its other half, without baking the
// plaza again. Half pale and half dark, a flat point looked like a white pyramid from standing height.
import fs from 'node:fs';import zlib from 'node:zlib';import {running} from '../../../public/vault/hd-codec.js';
const raw=zlib.gunzipSync(fs.readFileSync(process.argv[2])),size=raw.readUInt32LE(0),base=4+size,head=JSON.parse(raw.subarray(4,base)),data=new Uint8Array(raw.subarray(base));let done=0;
for(const [name,n,,w,s] of head.meshes){
  if(name!=='stone')continue;
  const wide=running(data,w,n,7,Int16Array,8),paint=running(data,s,n,6,Uint8Array,8),blue={},pale=[];
  for(let v=0;v<n;v++){
    const [x,y,z]=[0,1,2].map(c=>wide[v*8+c]/512),r=Math.hypot(x,z);if(y<.004||y>.03||r<2.3||r>6.6)continue;
    const k=Math.round(Math.atan2(x,z)/(Math.PI/4)),a=k*Math.PI/4,side=Math.abs(x*Math.cos(a)-z*Math.sin(a)),along=x*Math.sin(a)+z*Math.cos(a),L=k%2?5.3:6.55,W=k%2?.42:.62;
    if(side>W*(L-along)/(L-2.36)+.02)continue;
    const c=paint.subarray(v*8+3,v*8+6);c[0]>150?pale.push([v,k]):c[2]>c[0]*2&&(blue[k]??=[...c]);
  }
  for(const [v,k] of pale){paint.set(blue[k]??blue[-k],v*8+3);done++}
  for(let c=3;c<6;c++)for(let v=n-1;v>=0;v--)raw[base+s+c*n+v]=(paint[v*8+c]-(v?paint[v*8-8+c]:0))&255;
}
if(done!==160&&done%8)throw new Error('expected eight points, got '+done);
fs.writeFileSync(process.argv[3],zlib.gzipSync(raw,{level:9}));console.log('repainted',done,'corners');
