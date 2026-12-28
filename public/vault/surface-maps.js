import * as T from '/vendor/three-0.170.0.module.min.js';

// Opaque sRGB surfaces only. Preserve the original precision of normal maps,
// cutouts and sprites. Each mip is a whole number of 4x4, 16-byte blocks.
export function unpack(data,format){
  const levels=[];
  let offset=0;
  for(let size=512;size;size>>=1){
    const length=Math.max(size,4)**2;
    levels.push({width:size,height:size,data:new Uint8Array(data,offset,length)});
    offset+=length;
  }
  if(offset!==data.byteLength)throw Error('Invalid texture size');
  const map=new T.CompressedTexture(levels,512,512,format);
  map.colorSpace=T.SRGBColorSpace;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}

// waits(name): fetch this surface only once a piece using it comes into view.
export function surfaceMaps(renderer,aniso,benchmark,waits=()=>false){
  const connection=navigator.connection;
  const saved=connection?.saveData||['slow-2g','2g','3g'].includes(connection?.effectiveType);
  const astc=!saved&&renderer.extensions.has('WEBGL_compressed_texture_astc');
  const codec=astc?'astc':!saved&&renderer.extensions.has('EXT_texture_compression_bptc')?'bc7':null;
  const loader=new T.TextureLoader(),maps=new Map(),tasks=[];
  let enabled=!benchmark;
  function configure(t){
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=aniso;
    return t;
  }
  function bind(slot){
    const map=enabled&&slot.packed||slot.original;
    for(const m of slot.users)m.map=map;
  }
  function surface(name,material){
    let slot=maps.get(name);const lazy=waits(name);
    if(!slot){
      slot={users:[],original:null,packed:null};
      maps.set(name,slot);
      const base='/vault/tex/'+name;
      function fallback(){
        let done;
        const loaded=new Promise(resolve=>done=resolve);
        slot.original=configure(loader.load(base+'.webp',()=>done(),undefined,()=>done()));
        slot.original.colorSpace=T.SRGBColorSpace;
        bind(slot);
        return loaded;
      }
      const start=()=>{
      slot.start=null;
      if(!codec||benchmark)tasks.push(fallback());
      if(codec){
        // Keep the material's map define stable during async loading.
        if(!slot.original){
          slot.original=new T.DataTexture(new Uint8Array([236,236,236,255]),1,1);
          slot.original.needsUpdate=true;
        }
        tasks.push(fetch(base+'.'+codec+'.bin').then(async response=>{
          if(!response.ok)throw Error('Texture unavailable');
          slot.packed=configure(unpack(await response.arrayBuffer(),astc?T.RGBA_ASTC_4x4_Format:T.RGBA_BPTC_Format));
          bind(slot);
          if(!benchmark)slot.original.dispose();
        }).catch(()=>{if(!benchmark){slot.original.dispose();return fallback()}}));
      }
      };
      if(lazy){slot.original=new T.DataTexture(new Uint8Array([236,236,236,255]),1,1);slot.original.needsUpdate=true;slot.start=start}
      else start();
    }
    slot.users.push(material);bind(slot);
    if(lazy)material.onBeforeRender=()=>{slot.start?.();material.normalMap?.userData.fetch?.()};
    return material;
  }
  return {surface,ready:()=>Promise.all(tasks),set(on){
    if(enabled===on)return;
    enabled=on;
    for(const slot of maps.values())bind(slot);
  },get format(){
    const count=[...maps.values()].filter(s=>s.packed).length;
    return count?codec.toUpperCase()+' · '+count+'/'+maps.size:'WebP';
  }};
}
