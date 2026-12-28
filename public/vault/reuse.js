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
  let last=0,n=0,elapsed=0;
  return {p50:0,p95:0,slow:false,fps:0,
    sample(ms){
      const dt=ms-last;last=ms;
      if(dt<=0||dt>500){elapsed=n=0;return false}
      elapsed+=dt;
      times[n++]=dt;
      if(n<times.length)return false;
      this.fps=Math.round(1000*n/elapsed);
      elapsed=n=0;times.sort();
      this.p50=times[29];this.p95=times[56];
      if(this.p95>34)this.slow=true;
      else if(this.p95<24)this.slow=false;
      return true;
    }
  };
}

// Reduce fill cost in uneven fights without permanently blurring the lobby.
// Let the main governor handle sustained stalls and steady low-power modes.
export function mobileScale(){
  let steps=0,steady=0;
  return (enabled,sampled,stats)=>{
    if(!enabled){steps=steady=0;return 1}
    if(sampled){
      if(stats.p95>24&&stats.p50<29){steps=Math.min(2,steps+1);steady=0}
      else if(stats.p95<19&&++steady>=4){steps=Math.max(0,steps-1);steady=0}
      else if(stats.p95>=19)steady=0;
    }
    return 1-steps*.09;
  };
}

// Follow browser callbacks, including 90 Hz panels and iOS power limits.
// The deadline carries fractional time across frames on faster displays.
// Sample raw callbacks even when skipping a draw so Auto can recover.
export function framePacer(){
  let deadline=0,last,fast=0,medium=0,count=0,native=60,stress=0,steady=0;
  return {
    get reduced(){return stress>0},
    get target(){return stress===3?60:native},
    due(ms){
      const gap=ms-last;last=ms;
      if(gap>250){
        deadline=fast=medium=count=stress=steady=0;native=60;
      }else if(gap>0){
        if(gap<9.7)fast++;
        if(gap<13.5)medium++;
        if(++count===60){
          native=fast>=12?120:medium>=12?90:60;
          count=fast=medium=0;
        }
      }
      if(ms<deadline-1)return false;
      const period=1000/(stress===3?60:120);
      deadline=ms-deadline>=period?ms+period:deadline+period;
      return true;
    },
    tune(auto,sampled,stats){
      if(!auto){stress=steady=0;return 1}
      if(sampled){
        const budget=1000/this.target;
        // Shed effects first, then pixels, finally pace to 60. Probe
        // native speed again only after several stable windows.
        if(this.target>60&&(stats.p95>budget*1.75||stats.fps<this.target*.92)){
          stress++;steady=0;
        }else if(stats.p95<budget*1.24&&stats.fps>=this.target*.93){
          if(++steady>=5){stress=Math.max(0,stress-1);steady=0}
        }else steady=0;
      }
      return stress>=2?.86:1;
    }
  };
}
