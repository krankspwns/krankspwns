// node pack.mjs RAW OUT [AREA ...]      last step of the HD map: packs the baked RAW/*.bin (from map.py and rocks.py) into OUT/*.bin and
// checks that every number comes back. The baked files of the shipped map are in git at eb8fd00:public/models/vault/hd.
// Then `pip install zopfli` and tools/vault/hd/squeeze.py OUT for the smallest gzip.
import fs from 'node:fs';import zlib from 'node:zlib';
import {walk,running,STREAMS,WORDS,unpack} from '../../../public/vault/hd-codec.js';
function quarter({name,wide,narrow,ids}){
  const middle=c=>{let a=1e6,b=-1e6;for(let k=c;k<wide.length;k+=8){a=Math.min(a,wide[k]);b=Math.max(b,wide[k])}return (a+b)/2},mx=middle(0),mz=middle(2),lists=[[],[],[],[]];
  for(let t=0;t<ids.length;t+=3){const at=c=>(wide[ids[t]*8+c]+wide[ids[t+1]*8+c]+wide[ids[t+2]*8+c])/3;lists[(at(0)>mx?1:0)+(at(2)>mz?2:0)].push(ids[t],ids[t+1],ids[t+2])}
  return lists.filter(l=>l.length).map(list=>{
    const moved=new Map(),order=[],out=new Uint32Array(list.length);list.forEach((v,i)=>{let to=moved.get(v);if(to===undefined){to=order.length;moved.set(v,to);order.push(v)}out[i]=to});
    const w=new Int16Array(order.length*8),s=new Uint8Array(order.length*8);order.forEach((v,i)=>{w.set(wide.subarray(v*8,v*8+8),i*8);s.set(narrow.subarray(v*8,v*8+8),i*8)});
    return {name,n:order.length,wide:w,narrow:s,ids:out};
  });
}
const [,,RAW,OUT,...only]=process.argv;let before=0,after=0;
for(const area of only.length?only:['court','vault','verdant','astral','glacier','inferno']){
  const packed=fs.readFileSync(`${RAW}/${area}.bin`),raw=zlib.gunzipSync(packed),size=raw.readUInt32LE(0),head=JSON.parse(raw.subarray(4,4+size)),data=new Uint8Array(raw.subarray(4+size));
  const meshes=head.meshes.map(([name,n,m,w,s,i])=>({name,n,wide:running(data,w,n,7,Int16Array,8),narrow:running(data,s,n,6,Uint8Array,8),ids:running(data,i,m,1,Uint32Array,1)}));
  // Big pieces are cut into quarters, so a garden half out of sight is only half drawn.
  let faces=0;for(const m of meshes)faces+=m.ids.length;
  if(area!=='court')for(let i=meshes.length-1;i>=0;i--)if(meshes[i].ids.length>120000)meshes.splice(i,1,...quarter(meshes[i]));
  if(meshes.reduce((sum,m)=>sum+m.ids.length,0)!==faces)throw new Error(area+' lost triangles');
  const encode=list=>{const streams=Object.fromEntries(STREAMS.map(k=>[k,WORDS.has(k)?[[],[]]:[]]));walk(list,streams,true);return streams};
  const small=b=>zlib.brotliCompressSync(Buffer.from(b),{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:9}}).length;
  for(const m of meshes){m.soft=0;const a=small(encode([m]).n);m.soft=1;if(small(encode([m]).n)>=a)m.soft=0}
  const s=encode(meshes),blob=[],counts={},cost={};
  for(const k of STREAMS){const parts=WORDS.has(k)?s[k]:[s[k]];counts[k]=parts[0].length;for(const p of parts){blob.push(Buffer.from(p));cost[k]=(cost[k]||0)+small(p)}}
  const plants={};let at=0;for(const [kind,[n,q,b]] of Object.entries(head.plants)){plants[kind]=[n,at,at+n*12];blob.push(data.subarray(q,q+n*12),data.subarray(b,b+n*8));at+=n*20}
  let json=Buffer.from(JSON.stringify({streams:counts,plants,meshes:meshes.map(m=>[m.name,m.n,m.ids.length,m.soft])}));json=Buffer.concat([json,Buffer.alloc(-json.length&3,32)]);const length=Buffer.alloc(4);length.writeUInt32LE(json.length);
  const whole=Buffer.concat([length,json,...blob]);
  const back=unpack(whole.buffer.slice(whole.byteOffset,whole.byteOffset+whole.length));
  meshes.forEach((m,i)=>{const b=back.meshes[i];for(let k=0;k<m.n;k++)for(let c=0;c<7;c++){if(m.wide[k*8+c]!==b.wide[k*8+c]+(c<3?b.mid[c]:0))throw new Error(`${area} ${m.name} ${k} ${c}: ${m.wide[k*8+c]} ${b.wide[k*8+c]}`);if(c<3&&(m.narrow[k*8+c]-128!==b.turned[k*4+c]||m.narrow[k*8+3+c]!==b.tint[k*4+c]))throw new Error(`${area} ${m.name} ${k}`)}if(m.ids.some((x,k)=>x!==b.ids[k]))throw new Error(area+' index')});
  const out=zlib.gzipSync(whole,{level:9});
  before+=packed.length;after+=out.length;fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(`${OUT}/${area}.bin`,out);
  console.log(area,packed.length>>10,'->',out.length>>10,'KB',Object.entries(cost).map(([k,v])=>k+' '+(v>>10)).join(', '));
}
console.log('exact. total',before>>10,'->',after>>10,'KB');
