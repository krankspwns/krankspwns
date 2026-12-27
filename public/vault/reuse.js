// Keep only detached models here. A checked-out instance has one owner, even
// when several players wear the same accessory or throw the same item.
export function stash(limit,discard=()=>{}){
  const idle=[];
  return {
    take(key){
      for(let i=idle.length-1;i>=0;i--)if(idle[i].key===key)return idle.splice(i,1)[0].value;
    },
    put(key,value){
      if(idle.length===limit)discard(idle.shift().value);
      idle.push({key,value});
    }
  };
}

// Templates own the shared geometry and materials. First-person meshes have
// different culling and shadow settings, so keep those clones separate.
export function equipment(build,limit){
  const templates=new Map(),idle=stash(limit);
  function acquire(kind,first=false){
    const key=first?'hand:'+kind:kind;
    let o=idle.take(key);
    if(!o){
      if(!templates.has(kind))templates.set(kind,build(kind));
      o=templates.get(kind).clone();
      o.poolKey=key;
      o.parts=o.children.filter(c=>c.name==='hinge');
      if(first)o.traverse(m=>{m.castShadow=false;m.frustumCulled=false});
    }
    return o;
  }
  function release(o){
    o.removeFromParent();
    o.position.set(0,0,0);
    o.rotation.set(0,0,0,'XYZ');
    o.scale.setScalar(1);
    // unfold() writes each animated hinge channel on the next draw.
    idle.put(o.poolKey,o);
  }
  return {acquire,release,warm(kind){if(!templates.has(kind))release(acquire(kind))}};
}

// Measure rendered intervals, excluding background/rotation pauses. Sort the
// buffer once per window so recording a frame never allocates a sample object.
export function frameStats(){
  const times=new Float32Array(60);
  let last=0,n=0;
  return {p50:0,p95:0,slow:false,
    sample(ms){
      const dt=ms-last;last=ms;
      if(dt<=0||dt>500){n=0;return false}
      times[n++]=dt;
      if(n<times.length)return false;
      n=0;times.sort();
      this.p50=times[29];this.p95=times[56];
      if(this.p95>34)this.slow=true;
      else if(this.p95<24)this.slow=false;
      return true;
    }
  };
}
