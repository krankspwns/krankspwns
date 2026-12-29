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

// Follow the display: 60 to 240 Hz, and iOS power limits. A device that cannot keep up gets a slower, even
// rate (half where possible) at full sharpness, never a blurrier or emptier picture. Only below 60 do the
// governor and mobileScale take over. Raw callbacks are sampled even when a draw is skipped.
const RATES=[60,75,90,100,120,144,165,240];
export function framePacer(){
  const gaps=new Float32Array(60);
  let deadline=0,last,count=0,native=60,step=0,slow=0,steady=0,wait=5,probe=99;
  const floor=()=>native>=120?native===240?2:1:native>60?1:0;
  const rate=()=>!step?native:native>=120?native/2**step:60;
  function restart(){deadline=count=step=slow=steady=0;wait=5;probe=99}
  return {
    get native(){return native},
    get target(){return rate()},
    due(ms){
      const gap=ms-last;last=ms;
      if(gap>250){restart();native=60}
      else if(gap>0){
        gaps[count++]=gap;
        if(count===gaps.length){
          // Busy frames only ever add time, so the quicker callbacks tell the panel's rate.
          count=0;gaps.sort();let sum=0;for(let i=6;i<24;i++)sum+=gaps[i];
          const hz=18000/sum,found=RATES.reduce((a,b)=>Math.abs(Math.log(b/hz))<Math.abs(Math.log(a/hz))?b:a);
          if(found!==native){restart();native=found}
        }
      }
      if(ms<deadline-1)return false;
      const period=1000/(step?rate():240);
      deadline=ms-deadline>=period?ms+period:deadline+period;
      return true;
    },
    tune(auto,sampled,stats){
      if(!auto){step=slow=steady=0;return}
      if(!sampled)return;
      const target=rate(),budget=1000/target;probe++;
      if(target>60&&(stats.p95>budget*1.75||stats.fps<target*.92)){
        steady=0;
        // Two windows in a row, so one hiccup does not change the pace.
        if(++slow>=2&&step<floor()){step++;slow=0;if(probe<5)wait=Math.min(80,wait*2)}
      }else{
        slow=0;
        if(step&&stats.p95<budget*1.24&&stats.fps>=target*.93){if(++steady>=wait){step--;steady=probe=0}}
        else steady=0;
      }
    }
  };
}
