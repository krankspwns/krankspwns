// Downloads for the HD map. They begin as soon as the page knows HD is wanted, long before the
// 3D code has arrived, and are decoded off the main thread.
import {limited} from '/last-train-resolution.js';

export const AT='/models/vault/hd/',V='?v=6'; // raise V whenever the files change: they are cached for good
export const AREAS=['verdant','astral','glacier','inferno'];
export const MARKS=AREAS.map(a=>a+'-mark'); // the landmark at the back of each garden
export const TILES=['stone','moss','bark',...(limited?[]:['stone-n','moss-n','bark-n'])],CARDS=['leaf','blossom','maple','ivy','fern','palm','fir'];
export const small=limited||matchMedia('(pointer: coarse)').matches;
export const lightsOf=area=>(area==='court'||area==='vault'?[area+'-a']:[area+'-a',area+'-b']).map(n=>n+(small?'-s':''));
export const SKY=small?'sky-s':'sky';

const pictures=new Map(),packs=new Map(),waiting=new Map(),workers=[];let count=0;
const again=async work=>{try{return await work()}catch{return work()}};
export function picture(name){
  if(!pictures.has(name))pictures.set(name,again(async()=>{
    const image=new Image();image.decoding='async';image.src=AT+name+'.webp'+V;
    // Decoded here, so handing it to the graphics chip later does not stop the game.
    await image.decode();return image;
  }));
  return pictures.get(name);
}
function failed(worker){
  worker.broken=true;
  for(const [id,w] of waiting)if(w.worker===worker){waiting.delete(id);w.reject(new Error('HD worker stopped'))}
}
function worker(i){
  if(workers[i])return workers[i];
  const w=workers[i]=new Worker('/vault/hd-worker.js',{type:'module'});
  w.onmessage=({data})=>{const job=waiting.get(data.id);if(!job)return;waiting.delete(data.id);data.error?job.reject(new Error(data.error)):job.resolve(data.pack)};
  w.onerror=()=>failed(w);
  return w;
}
async function read(name,lane){
  const url=AT+name+'.bin'+V;
  try{
    const w=worker(lane);if(w.broken)throw new Error('no worker');
    return await new Promise((resolve,reject)=>{const id=++count;waiting.set(id,{resolve,reject,worker:w});w.postMessage({id,url})});
  }catch{
    // Browsers without module workers unpack on the page instead.
    return (await import('./hd-codec.js')).fetchPack(url);
  }
}
// The court is as big as two gardens, so it has a worker to itself.
export function pack(name){if(!packs.has(name))packs.set(name,read(name,name==='court'?0:1));return packs.get(name)}
export function begin(){
  const all=[...['court','vault'].flatMap(a=>[pack(a),...lightsOf(a).map(picture),picture(a+'-l')]),...TILES.map(picture),picture(SKY),...CARDS.map(picture),picture('engraved'),picture('chipped'),...[...AREAS,...MARKS].flatMap(a=>[pack(a),picture(a+'-l'),...lightsOf(a).map(picture)])];
  for(const p of all)p.catch(()=>{}); // hd.js reports what matters
}
// The lighter lists for distant pieces: asked for last, once the map is already up.
export const far=async name=>(await import('./hd-codec.js')).fetchRaw(AT+name+'-far.bin'+V);
export function finished(){for(const w of workers)w?.terminate();workers.length=0;packs.clear();pictures.clear()}
