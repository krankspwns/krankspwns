// Fetches and unpacks HD geometry away from the game, so nothing stutters while it loads.
import {fetchPack} from './hd-codec.js';
self.onmessage=async({data:{id,url}})=>{
  try{
    const pack=await fetchPack(url),move=[];
    for(const m of pack.meshes)move.push(m.wide.buffer,m.ids.buffer,m.turned.buffer,m.tint.buffer);
    for(const p of Object.values(pack.plants))move.push(p.q.buffer,p.b.buffer);
    self.postMessage({id,pack},move);
  }catch(error){self.postMessage({id,error:String(error?.message||error)})}
};
