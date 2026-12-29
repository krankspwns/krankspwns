// node far.mjs DIR [AREA ...]      last step of the HD map, after pack.mjs and squeeze.py. Needs `npm i meshoptimizer` beside it (NODE_PATH does not work for modules: run it from a folder that has it).
// Writes DIR/AREA-far.bin: for every piece of DIR/AREA.bin, lighter triangle lists over the same corners. Each list stays within FAR[k]
// metres of the full shape, and hd-far.js only draws it from so far away that this is less than a pixel.
import fs from 'node:fs';import zlib from 'node:zlib';import path from 'node:path';import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';
import {unpack} from '../../../public/vault/hd-codec.js';import {FAR,parts,packFar,unpackFar} from '../../../public/vault/hd-far.js';
const here=createRequire(path.join(process.cwd(),'x.js')),{MeshoptSimplifier:M}=await import(pathToFileURL(here.resolve('meshoptimizer')).href.replace(/\.cjs$/,'.js'));await M.ready;
const [,,DIR,...only]=process.argv,areas=['verdant','astral','glacier','inferno'];let size=0;const total=[0,0,0,0];
for(const area of only.length?only:['court','vault',...areas,...areas.map(a=>a+'-mark')]){
  const b=zlib.gunzipSync(fs.readFileSync(`${DIR}/${area}.bin`)),pack=unpack(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),lists=[],sum=[0,0,0,0];
  for(const m of pack.meshes){
    const n=m.wide.length/8,P=new Float32Array(n*3),A=new Float32Array(n*8);
    for(let v=0;v<n;v++){for(let c=0;c<3;c++){P[v*3+c]=m.wide[v*8+c]/512;A[v*8+c]=m.turned[v*4+c]/127;A[v*8+3+c]=m.tint[v*4+c]/255}A[v*8+6]=m.wide[v*8+5]/32767;A[v*8+7]=m.wide[v*8+6]/32767}
    for(const ids of parts(area,m)){
      sum[0]+=ids.length/3;let last=ids.length;
      FAR.forEach((error,k)=>{
        let [list]=M.simplifyWithAttributes(new Uint32Array(ids),P,3,A,8,[.02,.02,.02,.05,.05,.05,2,2],null,0,error,['ErrorAbsolute','Prune','Permissive']);
        if(!list.length)list=ids.slice(0,3); // never empty: a piece this small still marks its place
        sum[k+1]+=list.length/3;lists.push(list.length>last*.85?null:list);if(list.length<=last*.85)last=list.length;
      });
    }
  }
  const raw=packFar(lists),back=unpackFar(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
  lists.forEach((l,i)=>{if(l?l.length!==back[i]?.length||l.some((v,j)=>v!==back[i][j]):back[i])throw new Error(area+' list '+i)});
  const out=zlib.gzipSync(raw,{level:9});fs.writeFileSync(`${DIR}/${area}-far.bin`,out);size+=out.length;sum.forEach((x,i)=>total[i]+=x);console.log(area,sum.join(' '),(out.length>>10)+' KB');
}
console.log('triangles',total.join(' '),'files',(size>>10)+' KB');
