import {beamFocus} from './guardian-strikes.js';
import {arenaCasts} from './arena-casts.js';
import {dressGuardian} from './hd-treasure.js';
import * as T from '/vendor/three-0.170.0.module.min.js';
import {loadStageGLB} from '/avatars3d/glb-loader.js';

const clamp=x=>Math.min(1,Math.max(0,x));
function ease(x){
  const u=clamp(x);
  return u*u*(3-2*u);
}

// Shift the pivot without moving the bind pose. Feet are authored at floor
// height and the chest at the root so the two models share one motion rig.
function pivot(node,y){
  const p=new T.Group();
  p.position.copy(node.position);p.position.y+=y;
  node.parent.add(p);p.add(node);node.position.set(0,-y,0);
  return p;
}

function rig(asset,make,dark,limited,finish){
  const model=asset.scene;
  const joint=name=>{
    const node=model.getObjectByName(name);
    if(!node)throw Error('Missing Guardian joint '+name);
    return node;
  };
  const shell=new T.MeshStandardMaterial({vertexColors:true,metalness:dark?.5:.56,roughness:dark?.23:.31});
  const energy=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  model.traverse(m=>{
    if(!m.isMesh)return;
    m.material=m.material.name==='Energy'?energy:shell;
    m.castShadow=!limited&&m.material===shell;
    m.receiveShadow=false;
  });
  let fine={};
  if(finish){const plates=[];model.traverse(m=>{if(m.isMesh&&m.material===shell)plates.push(m)});shell.userData.casts=!limited;fine=dressGuardian(finish,asset,plates,shell,energy)}
  const chest=joint('Chest'),spine=pivot(chest,1.48),head=joint('Helmet'),crest=joint('Crest');
  const focus=new T.Vector3();
  const iris=model.getObjectByName('Iris');
  const sides=[-1,1].map(s=>{
    const upper=joint('Upper arm '+s),elbow=joint('Gauntlet '+s),hand=joint('Fist '+s);
    const shoulder=joint('Shoulder '+s),leg=pivot(joint('Leg '+s),1.18);
    // Exposed bearing beneath each breakaway shoulder plate.
    const socket=make.add(chest,make.ball,make.std(dark?0x40286f:0x522c28,.39,.6),1.38*s,3.01,0,.58,.59,.56);
    const seam=make.add(socket,new T.TorusGeometry(.85,.08,6,16),make.lit(dark?0x91fffd:0xff8c20),0,0,.56);
    return {s,upper,elbow,hand,shoulder,leg,socket,seam,armX:upper.rotation.x,armZ:upper.rotation.z,
      bend:elbow.rotation.x,wrist:hand.rotation.x,cap:shoulder.rotation.z};
  });
  const glow=make.glow(chest,dark?0x9f52ff:0xff8c24,1.9,0,2.44,dark?1.44:1.32,.3);
  const eye=make.glow(head,dark?0x39ffff:0xba66ff,1,0,-.12,dark?1.09:1,.24);
  if(fine.wheel)eye.visible=false; // these eyes carry their own glow
  const fire=new T.Color(dark?0xa442ff:0xff4b09);
  const scratch=new T.Color();
  // Fissures follow the breastplate rather than floating over the screen.
  const cracks=[];
  for(const s of [-1,1]){
    const points=[[.42,2.42],[.61,2.56],[.57,2.66],[.82,2.74],[.81,2.8],[1,2.93]];
    const strip=new T.BufferGeometry(),verts=[];
    for(const [x,y] of points){
      const z=dark?1.066-.08*x*x:1.046-.29*x*x;
      verts.push(s*x,y-.018,z,s*x,y+.018,z);
    }
    strip.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    strip.setIndex([0,1,2,1,2,3,2,3,4,3,4,5,4,5,6,5,6,7,6,7,8,7,8,9,8,9,10,9,10,11]);
    const crack=make.add(chest,strip,make.lit(dark?0x86fffd:0xfff9a6,{side:T.DoubleSide}),0,0,0);
    cracks.push(crack);
  }
  return function pose(g,t,age,lives,hit,fall,wind,rest,gentle){
    const wave=gentle?.35:1;
    const stride=g.mode==='hunt'?Math.sin(g.steps*2.1):0;
    // Finish the downswing on the server hit, then recover from the follow-through.
    const swing=wind?ease((wind-.83)/.17):0;
    const strike=wind?ease(wind/.72)*(1-swing):0;
    const follow=rest?1-ease((age-.15)/.85):swing;
    const skill=g.kind&&(g.mode==='wind'||rest)?g.skill:'';
    const isRift=g.skill==='rift'||skill==='blink'||skill==='rocket';
    const sky=['meteor','judgment','barrage','dimension','crystal'].includes(g.skill);
    const load=sky?.15:.27,smash=sky?.18:.69;
    const charge=clamp(strike+follow*.6);
    const wounded=g.hp<=((g.maxHP||vaultSimulation.GUARD_HP)*.5);
    const pulse=.5+.5*Math.sin(t*(lives===1?8:3));
    const heat=clamp(.06+(3-lives)*.13+charge*.5+(wounded?.12:0));
    shell.emissive.copy(fire).multiplyScalar(heat*(.13+.08*pulse));
    shell.emissive.lerp(scratch.setHex(0xffeee0),hit*.86);
    energy.color.setScalar(1.3+charge*2+.32*pulse);
    if(fine.wheel){
      fine.turn=(fine.turn||0)+Math.min(.1,Math.max(0,t-(fine.last??t)))*(gentle?.15:.32+charge*5);
      fine.last=t;fine.wheel.rotation.z=-fine.turn;
      fine.look.set(Math.sin(t*.7)*.5*wave,Math.sin(t*1.1+1)*.25*wave);
    }
    glow.material.opacity=(.23+charge*.51+heat*.17+wave*.1*pulse)*(1-fall);
    glow.scale.setScalar(1.3+charge*1.6+fall*3);
    eye.material.opacity=.22+heat*.32;
    for(let i=0;i<2;i++)cracks[i].visible=lives<=i+1||wounded;
    crest.visible=lives===3;
    spine.position.y=1.48+wave*(.038*Math.abs(stride)+.026*Math.sin(t*2))-.14*strike-.32*follow-.75*fall;
    spine.rotation.set(-load*strike+smash*follow-.23*hit+.95*fall,
      .08*stride+(isRift?.58*strike-.65*follow:0),.08*wave*stride+.09*hit+.17*fall);
    head.rotation.x=.15*strike-.34*follow+.24*hit+.5*fall;
    head.rotation.z=.045*wave*Math.sin(t*1.6)+.13*hit;
    if(iris){
      const spin=skill==='beam'?ease(wind/.92):0;
      iris.rotation.z=spin*spin*Math.PI*(gentle?2:6);
      iris.scale.setScalar(1+.21*Math.sin(spin*Math.PI));
    }
    // Time relative to impact. Projectiles leave the hand before impact,
    // while the ground attacks follow through on the contact frame.
    const time=rest?age:age-(g.until-g.at)/1000;
    const cast=vaultSimulation.casts[skill];
    const release=-(cast?.flight||0)/1000;
    const ready=cast?ease(age/(cast.wind*.00049)):0;
    const hold=(rest?1:ready)*(1-ease((time-.29)/.63));
    const send=ease((time-release+.25)/.25)*hold;
    const land=ease((time+.23)/.23)*hold;
    const gather=hold-land;
    if(skill==='beam'){
      const brace=ease((time+1.26)/.64)*(1-ease((time+.46)/.57));
      spine.rotation.set(.43*brace,0,0);
      spine.position.y-=.21*brace;
      head.rotation.set(0,0,0);
      if(iris&&beamFocus(g,time,focus)){
        // Aim in chest space so the helmet inherits the bow only once.
        // The pupil sits slightly below the helmet pivot.
        chest.worldToLocal(focus).sub(head.position);
        const pitch=Math.atan2(-focus.y,focus.z)+Math.asin(iris.position.y/Math.max(.1,focus.length()));
        head.rotation.x=pitch*ease((time+1.17)/.56)*(1-ease((time-.67)/.23));
      }
    }
    head.rotation.y=0;
    if(skill==='titan'){
      spine.rotation.x=-.32*gather+.77*land;
      spine.position.y=1.48+.14*gather-.51*land;
      head.rotation.x=.33*gather-.43*land;
    }else if(skill==='rocket'){
      const load=hold-send;
      spine.rotation.set(-.14*load+.24*send,-.54*load+.38*send,0);
      head.rotation.set(.23*load,-spine.rotation.y*.84,0);
    }else if(skill==='barrage'||skill==='judgment'||skill==='dimension'){
      // Open the arms to summon, then drive the volley or gate downward.
      spine.rotation.x=-.23*hold+.51*send;
      head.rotation.x=-.22*hold+.13*send;
    }else if(skill==='crystal'){
      const lift=ease((time+.16)/.26)*hold;
      spine.position.y=1.48-.53*hold+.65*lift;
      spine.rotation.x=.48*hold-.68*lift;
      head.rotation.x=-.19*hold+.48*lift;
    }else if(skill==='gravity'){
      spine.rotation.x=.34*hold-.53*land;
      head.rotation.x=-.17*hold+.31*land;
    }else if(skill==='blink'){
      // Plant after the teleport, then unwind through both cuts.
      spine.rotation.x=-.17*gather+.12*land;
      spine.rotation.y=.79*gather-.88*land;
      head.rotation.y=-.52*spine.rotation.y;
    }
    if(skill==='rush'){
      spine.rotation.set(.62*charge,.54*charge,0);
      head.rotation.x=-.47*charge;
      spine.position.y-=.26*charge;
    }
    for(const a of sides){
      const {s,upper,elbow,leg,hand,shoulder,socket,seam}=a;
      const swing=stride*s;
      leg.rotation.x=.34*swing;
      leg.position.y=1.18+Math.max(0,swing)*.28;
      leg.position.z=.17*swing;
      const power=isRift&&s<0?.22:1;
      upper.rotation.x=a.armX-.32*swing-power*(sky?2.37:isRift?1.28:2.01)*strike
        -power*(isRift?1.39:.33)*follow+.25*hit+.63*fall;
      upper.rotation.z=a.armZ+s*(sky?.9*strike:.17*strike)+s*.45*fall;
      elbow.rotation.x=a.bend-.35*strike*power+.48*follow*power+.12*hit;
      hand.rotation.x=a.wrist-.34*follow+.46*fall;
      shoulder.rotation.z=a.cap+s*(.12*strike+.07*hit);
      if(skill==='rush'){
        const step=Math.sin(age*33)*charge*s;
        leg.rotation.x+=step*.72;
        upper.rotation.x=a.armX+charge*(s<0?-.58:.85)-step*.31;
      }else if(skill==='beam'){
        upper.rotation.x=a.armX-charge*.48;
        upper.rotation.z=a.armZ+s*charge*.52;
      }else if(skill==='titan'){
        upper.rotation.x=a.armX-2.37*gather-.32*land;
        upper.rotation.z=a.armZ+s*(.33*gather-.4*land);
        elbow.rotation.x=a.bend-.24*gather+.76*land;
        leg.rotation.x+=.22*land*s;
      }else if(skill==='rocket'){
        upper.rotation.x=a.armX+(s<0?.5*hold-1.55*send:-.85*hold+1.16*send);
        upper.rotation.z=a.armZ-s*.48*send;
        elbow.rotation.x=a.bend+(s<0?-.58*hold+1.43*send:-.39*hold);
      }else if(skill==='barrage'||skill==='judgment'||skill==='dimension'){
        const call=skill==='judgment'&&s>0?.32:1;
        const drop=skill==='dimension'?land:send;
        upper.rotation.x=a.armX+call*(-2.48*hold+1.53*drop);
        upper.rotation.z=a.armZ+s*call*((skill==='barrage'?1.1:.49)*hold-.57*drop);
        elbow.rotation.x=a.bend+.51*call*hold;
      }else if(skill==='crystal'){
        const lift=ease((time+.16)/.26)*hold;
        upper.rotation.x=a.armX+.26*hold-2.36*lift;
        upper.rotation.z=a.armZ+s*(.37*lift-.27*hold);
        elbow.rotation.x=a.bend+.43*hold-.68*lift;
      }else if(skill==='gravity'){
        upper.rotation.x=a.armX-1.01*hold+.67*land;
        upper.rotation.z=a.armZ+s*(.65*hold-1.08*land);
        elbow.rotation.x=a.bend+.45*hold-1.14*land;
      }else if(skill==='blink'){
        const cut=ease((time+(s<0?.19:.11))/.2)*hold;
        upper.rotation.z=a.armZ+s*(.81*hold-1.33*cut);
        upper.rotation.x=a.armX-1.88*hold+1.08*cut;
      }
      const broken=lives===1||(lives===2&&s<0);
      shoulder.visible=!broken;
      socket.visible=broken;
      seam.scale.setScalar(.95+.06*pulse);
    }
  };
}

// Keep hit zones in world coordinates. The pose can lean or shrink without
// changing the warning radius, strike position or server damage timestamp.
export function guardian(scene,make,kind,limited){
  const {lit,add}=make,dark=kind==='obsidian';
  const o=new T.Group(),rune=lit(dark?0xb560ff:0xff9936);
  const shadow=add(o,new T.CircleGeometry(1,32),lit(0x160f26,{transparent:true,opacity:.33,depthWrite:false}),0,.035,0,1.69,1.07,1,-Math.PI/2);
  o.name=kind;o.visible=false;scene.add(o);
  let pose,placeholder;
  o.ready=Promise.all([loadStageGLB(T,'/models/vault/'+kind+'.glb'),make.fine?.guardian(kind)]).then(([asset,finish])=>{
    const model=asset.scene;
    o.asset=asset;
    pose=rig(asset,make,dark,limited,finish);
    o.add(model);
    if(placeholder)o.remove(placeholder);
    return true;
  }).catch(error=>{
    console.warn('Guardian model unavailable',kind,error);
    return false;
  });
  // Preserve the target and warning even if a player joins mid-attack on a
  // slow connection, or the model download fails.
  function proxy(){
    const group=new T.Group(),armor=make.std(dark?0x47258f:0xf3a128,.35,.55);
    add(group,make.ball,armor,0,2.37,0,1.28,1.15,1);
    add(group,make.ball,make.dark,0,3.42,.26,.8,.76,.75);
    for(const s of [-1,1]){
      add(group,make.box,rune,s*.28,3.45,.97,.42,.11,.09,0,0,s*.26);
      add(group,make.ball,armor,s*1.45,2.1,.33,.79,.94,.8);
      add(group,make.box,make.dark,s*.57,.79,0,.85,1.58,.91);
    }
    o.add(group);
    return group;
  }
  const debris=new T.InstancedMesh(new T.OctahedronGeometry(1),rune,limited?9:18);
  debris.frustumCulled=false;debris.visible=false;scene.add(debris);
  const piece=new T.Object3D();
  function scatter(progress,scale,gentle){
    debris.visible=true;
    debris.position.copy(o.position);
    const span=(gentle?.54:1)*scale;
    for(let i=0;i<debris.count;i++){
      const a=i*2.39996,r=(.65+progress*(2+i%4*.55))*span;
      piece.position.set(Math.sin(a)*r,scale*(1.92+progress*(1.3+i%5*.65)-6*progress*progress),Math.cos(a)*r);
      piece.rotation.set(a+progress*6,a,progress*8);
      const size=(.16+.04*(i%3))*(1-progress);
      piece.scale.set(size,2.3*size,size);
      piece.updateMatrix();debris.setMatrixAt(i,piece.matrix);
    }
    debris.instanceMatrix.needsUpdate=true;
  }
  const disc=new T.CircleGeometry(1,48);disc.rotateX(-Math.PI/2);
  const rimGeo=new T.RingGeometry(.95,1,48);rimGeo.rotateX(-Math.PI/2);
  const warning=lit(0xfa3526,{transparent:true,opacity:.32,depthWrite:false});
  const glowMat=lit(0xffbe42,{transparent:true,opacity:.45,depthWrite:false});
  const edge=lit(0xffefb2,{transparent:true,depthWrite:false});
  const shard=new T.OctahedronGeometry(1);
  const strikes=Array.from({length:6},()=>{
    const root=new T.Group();scene.add(root);root.visible=false;
    return {root,base:add(root,disc,warning,0,.065),fill:add(root,disc,glowMat,0,.08),rim:add(root,rimGeo,edge,0,.1),bolt:add(root,shard,rune)};
  });
  const lane=warningLane(scene,dark);
  const cast=arenaCasts(scene,make,dark,limited);
  let placed=false;
  o.update=(g,now,t,dt,viewer,gentle=false)=>{
    o.visible=!!g;
    debris.visible=false;
    lane.visible=false;
    for(const z of strikes)z.root.visible=false;
    if(!g||g.mode==="dead"||g.mode==="daze")cast(o,null);
    if(!g){placed=false;return}
    const age=Math.max(0,(now-g.at)/1000);
    const fallen=g.mode==='daze'||g.mode==='dead';
    if(fallen&&age>=.95){o.visible=false;placed=false;return}
    const lives=g.tier??(g.lives??3)+(fallen?1:0);
    const scale=.73+.18*lives;
    const fall=fallen?ease(age/.5):0;
    const moving=g.travel&&(g.mode==='wind'||g.mode==='rest');
    const k=placed&&!moving?1-Math.exp(-dt*12):1;
    o.position.x+=(g.x-o.position.x)*k;
    o.position.z+=(g.z-o.position.z)*k;
    const rise=g.mode==='rise'?ease(age/2.25):1;
    o.position.y=-6*(1-rise);
    shadow.visible=rise===1&&!fallen;
    o.rotation.y+=Math.atan2(Math.sin(g.angle-o.rotation.y),Math.cos(g.angle-o.rotation.y))*(placed?1-Math.exp(-dt*24):1);
    placed=true;
    o.scale.setScalar(scale*(fallen?1-ease((age-.32)/.42):1));
    if(fallen&&age>.22)scatter(clamp((age-.22)/.73),scale,gentle);
    const wind=g.mode==='wind',rest=g.mode==='rest',impact=rest&&age<.46;
    const progress=wind?clamp((now-g.at)/Math.max(1,g.until-g.at)):clamp(age/.46);
    const hit=g.hit?1-ease((now-g.hit)/290):0;
    if(pose)pose(g,t,age,lives,hit,fall,wind?progress:0,rest,gentle);
    else if(!placeholder)placeholder=proxy();
    if(moving&&wind&&g.skill==='blink'){
      const left=g.until-now;
      o.scale.multiplyScalar(1-.999*ease((560-left)/150)*ease((left-140)/150));
    }
    cast(o,g,now,gentle);
    if(!wind&&!impact)return;
    const focused=g.target===viewer;
    const bounds=vaultSimulation.castLane(g);
    if(bounds){
      lane.show(bounds,progress,wind,focused,gentle);
      return;
    }
    warning.opacity=focused?.36:.08;glowMat.opacity=focused?.48:.1;
    const violet=dark||g.skill==='rift';
    warning.color.setHex(violet?0xa627ff:0xfa3526);
    for(const [i,v] of (g.zones||[]).entries()){
      const {root,base,fill,rim,bolt}=strikes[i];
      root.visible=true;root.position.set(v.x,vaultMap.floor(v),v.z);
      base.visible=fill.visible=wind;base.scale.setScalar(v.r);
      fill.scale.setScalar(v.r*progress);rim.scale.setScalar(v.r*(wind?1:1+progress*.4));
      edge.opacity=wind?(focused?1:.3):1-progress;
      bolt.visible=!g.kind&&(impact||g.skill==='meteor');
      bolt.position.y=wind?1+12*(1-progress):0;
      const width=wind?.58:v.r*.7*(1-progress);
      bolt.scale.set(width,wind?1.35:(violet?4:2)*(1-progress),width);
      bolt.rotation.y=t*4;
    }
  };
  return o;
}

// One continuous warning, draped over the steps rather than buried in them.
function warningLane(scene,dark){
  const geo=new T.PlaneGeometry(1,1,8,36);
  const uniforms={charge:{value:0},opacity:{value:0},lengthZ:{value:1},scroll:{value:0},
    tint:{value:new T.Color(dark?0xa332ff:0xff4119)},edge:{value:new T.Color(dark?0x72faff:0xffde60)}};
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,transparent:true,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      uniform float charge,opacity,lengthZ,scroll;
      uniform vec3 tint,edge;
      void main(){
        float x=abs(v.x*2.-1.),z=v.y*lengthZ;
        float rim=min((1.-x)*1.5,min(z,lengthZ-z));
        float border=1.-smoothstep(.048,.048+max(.018,fwidth(rim)),rim);
        float head=abs(fract((z+x*1.2-scroll)/1.85)-.5);
        float arrows=(1.-smoothstep(.048,.08,head))*(1.-smoothstep(.66,.72,x));
        float reached=1.-smoothstep(charge-.015,charge+.015,v.y);
        float light=max(border,arrows*.69);
        vec3 color=mix(tint,edge,light)+vec3(.52)*border;
        gl_FragColor=vec4(color,opacity*(.32+.24*reached+.44*light));
      }`});
  const lane=new T.Mesh(geo,mat),point={x:0,z:0};
  lane.name='Guardian lane';lane.visible=false;lane.frustumCulled=false;scene.add(lane);
  let last;
  lane.show=(b,progress,wind,focused,gentle)=>{
    lane.visible=true;
    if(!last||b.x!==last.x||b.z!==last.z||b.dx!==last.dx||b.dz!==last.dz||b.half!==last.half||b.r!==last.r){
      const {position,uv}=geo.attributes;
      for(let i=0;i<position.count;i++){
        const side=(uv.getX(i)*2-1)*b.r,along=(uv.getY(i)*2-1)*b.half;
        point.x=b.x+side*b.dz+along*b.dx;
        point.z=b.z-side*b.dx+along*b.dz;
        position.setXYZ(i,point.x,vaultMap.floor(point)+.105,point.z);
      }
      position.needsUpdate=true;
      geo.computeBoundingSphere();
      last=b;
    }
    uniforms.lengthZ.value=2*b.half;
    uniforms.charge.value=wind?progress:1;
    uniforms.scroll.value=gentle?0:(wind?progress:1)*5.55;
    uniforms.opacity.value=(focused?1:.47)*(wind?1:1-progress);
  };
  return lane;
}
