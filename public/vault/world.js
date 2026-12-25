import * as T from '/vendor/three-0.170.0.module.min.js';
import {character} from '/avatars3d/studio.js';
import {resolution,limited} from '/last-train-resolution.js';

const {islands,shrines,point,floor,trap,gap}=vaultMap;
const gold=0xffbf55,limestone=0x82739d,dark=0x24204a,blue=0x344276,ice=0x62ffef;
const glow=c=>new T.MeshBasicMaterial({color:c});
export function world(canvas,layer,read){
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,1,.1,130);
  const renderer=new T.WebGLRenderer({canvas,antialias:!limited,alpha:true});
  const quality=resolution();
  scene.fog=new T.FogExp2(0xaa7aca,.029);
  scene.add(new T.HemisphereLight(0xfffaff,0xffc1de,1.68));
  const sun=new T.DirectionalLight(0xffebbd,2.35);
  sun.position.set(-5,10,4);scene.add(sun);
  const rim=new T.DirectionalLight(0x7dfdff,2.6);
  rim.position.set(1,3,-6);scene.add(rim);
  const box=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,32),rock=new T.DodecahedronGeometry(1);
  const diamond=new T.OctahedronGeometry(),taper=new T.CylinderGeometry(.95,.48,1,12);
  const mats=new Map(),batches=new Map(),planks=[],traps=[],chests=[],gems=[],actors=new Map();
  function mat(c){
    if(c.isMaterial)return c;
    if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.55,metalness:c===gold?.44:.12,flatShading:true}));
    return mats.get(c);
  }
  function mesh(g,c,x,y,z,w,h,d,parent=scene){
    const m=new T.Mesh(g,mat(c));m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m;
  }
  function fixed(g,c,x,y,z,w,h,d,yaw=0,roll=0){
    const material=mat(c),key=g.uuid+material.uuid;
    if(!batches.has(key))batches.set(key,{g,material,poses:[]});
    const pose=new T.Object3D();pose.rotation.set(0,yaw,roll);pose.scale.set(w,h,d);pose.position.set(x,y,z);pose.updateMatrix();
    batches.get(key).poses.push(pose.matrix);
  }
  const halo=glow(ice),light=glow(0xffe596),magenta=glow(0xff7156);
  function band(x,y,z,r,c,w=.04,parent=scene){
    const m=mesh(new T.RingGeometry(r-w,r,64),c,x,y,z,1,1,1,parent);
    m.rotation.x=-Math.PI/2;return m;
  }
  function island(x,z,r,y=0){
    fixed(taper,dark,x,y-2,z,r,3.5,r);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,xx=Math.cos(a),zz=Math.sin(a);
      fixed(rock,j%2?blue:dark,x+xx*r*.65,y-2.33,z+zz*r*.65,r*.32,1.13+(j%3)*.48,r*.32,a,.16);
      fixed(diamond,halo,x+xx*r*.95,y-.59,z+zz*r*.95,.11,.31,.11,a);
    }
    for(const [dy,s,c] of [[-.41,1,gold],[-.27,1.01,blue],[-.11,1,gold],[-.055,.985,limestone],[-.035,.94,blue]]){
      fixed(round,c,x,y+dy,z,r*s,dy===-.035?.07:.105,r*s);
    }
    band(x,y+.012,z,r*.89,light);
    band(x,y+.012,z,r*.84,gold,.018);
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16;
      fixed(box,j%4?limestone:gold,x+Math.sin(a)*r*.79,y+.01,z+Math.cos(a)*r*.79,.1,.014,j%4?.15:.42,a);
    }
  }
  island(0,0,4.42);
  const core=new T.Group();scene.add(core);
  for(const r of [1.25,1.8,2])band(0,.03,0,r,halo,.055);
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    fixed(diamond,gold,Math.sin(a)*1.1,.035,Math.cos(a)*1.1,.19,.018,.8,a);
  }
  const beacon=mesh(diamond,halo,0,2.25,0,.34,.59,.34,core);
  mesh(round,new T.MeshBasicMaterial({color:ice,transparent:true,opacity:.09,depthWrite:false}),0,2.4,0,1.29,4.8,1.29,core);
  for(let i=0;i<4;i++){
    const {x,z}=islands[i];island(x,z,4.15);
    const s=shrines[i];
    for(let j=0;j<4;j++)fixed(round,j%2?blue:gold,s.x,.13+.25*j,s.z,1.62-.069*j,.25,1.62-.069*j);
    band(s.x,1.02,s.z,1.34,light,.08);
    for(const sign of [-1,1]){
      const p=point(i,14,sign*2.6);
      for(const [y,w,h,c] of [[.2,.88,.4,dark],[.48,.82,.15,gold],[1.6,.58,2.2,limestone],[2.6,.63,.2,gold],[2.9,.76,.45,blue],[3.18,.8,.1,gold]])
        fixed(box,c,p.x,y,p.z,w,h,w);
      fixed(diamond,light,p.x,3.65,p.z,.29,.52,.29);
      const f=point(i,13.57,sign*2.6);
      fixed(box,i%2?0xce445d:0x098c9a,f.x,1.86,f.z,.43,1.54,.06,Math.PI*(1-i)/2);
    }
    for(let j=0;j<13;j++){
      const pos=point(i,3.48+j*.42);
      const m=mesh(box,j%2?0xab674a:0xd39154,pos.x,-.1,pos.z,.39,.2,3.1);
      m.rotation.y=i*Math.PI/2;
      if(j>=4&&j<=8)planks.push({m,i});
      for(const k of [-1,1]){
        const p=point(i,3.48+j*.42,k*1.45);
        if(j%3===0)fixed(box,gold,p.x,.1,p.z,.12,.36,.12);
      }
    }
    const hot=point(i,8.7);
    traps.push(band(hot.x,.045,hot.z,1.22,magenta,.135));
  }
  // Broken towers drifting beyond the playable platforms.
  for(let i=0;i<37;i++){
    const a=i*2.4,d=22+i%6*3,x=d*Math.sin(a),z=d*Math.cos(a);
    const y=-7+(i*13%17)*.57;
    fixed(taper,dark,x,y-3,z,2,6,2);
    fixed(round,blue,x,y,z,2,.33,2);
    for(let j=-1;j<=1;j++)fixed(box,blue,x+j,y+1,z,.6,2+(i+j+4)%5,.7,a);
    fixed(diamond,light,x,y+4.3,z,.2,.47,.2);
  }
  for(const b of batches.values()){
    const inst=new T.InstancedMesh(b.g,b.material,b.poses.length);
    b.poses.forEach((m,i)=>inst.setMatrixAt(i,m));scene.add(inst);
  }
  function chest(){
    const g=new T.Group();scene.add(g);
    mesh(box,0xb44227,0,.38,0,1.26,.76,.82,g);
    mesh(box,gold,0,.67,0,1.34,.11,.88,g);
    for(const x of [-.51,.51])mesh(box,gold,x,.44,0,.13,.9,.91,g);
    mesh(box,light,0,.48,.45,.21,.24,.08,g);
    mesh(box,dark,0,.48,.5,.075,.12,.02,g);return g;
  }
  const motes=new T.BufferGeometry(),coords=[];
  for(let i=0;i<650;i++)coords.push(Math.random()*44-22,Math.random()*12-4,Math.random()*44-22);
  motes.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const stars=new T.Points(motes,new T.PointsMaterial({color:0xffe2aa,size:.063}));scene.add(stars);
  const shadow=new T.MeshBasicMaterial({color:0x11082d,transparent:true,opacity:.48,depthWrite:false});
  const shadowGeo=new T.CircleGeometry(.55,24);
  function actor(p){
    const root=new T.Group(),rig=new T.Group();root.add(rig);scene.add(root);
    mesh(shadowGeo,shadow,0,.05,0,1,1,1,root).rotation.x=-Math.PI/2;
    const ring=band(0,.07,0,.71,glow(ice),.075,root);
    const label=document.createElement('span');layer.append(label);
    const a={root,rig,ring,label,pos:new T.Vector3(),face:0};
    actors.set(p.id,a);
    character(p.av,p.acc).catch(()=>character('fox')).then(model=>{
      if(!root.parent)return;
      const bounds=new T.Box3().setFromObject(model.scene,true),factor=1.85/(bounds.max.y-bounds.min.y);
      model.scene.scale.setScalar(factor);model.scene.position.y=-bounds.min.y*factor;
      rig.add(model.scene);a.mixer=model.mixer;
      a.arm=model.scene.getObjectByName('Arm_R');
      for(const clip of model.animations)if(['Idle','Walk','Celebrate'].includes(clip.name))a[clip.name]=model.mixer.clipAction(clip).play();
      label.dataset.loaded='yes';
    }).catch(()=>{label.textContent='Model unavailable'});
    return a;
  }
  const aim=new T.Vector3(),eye=new T.Vector3(),v=new T.Vector3();
  const colors=[0x44ffd7,0xff826c,0xffd44c,0x63ccff];
  let last=0,phase;
  const sparks=[];
  for(let i=0;i<32;i++){
    const m=mesh(diamond,light,0,0,0,.1,.15,.1);
    m.visible=false;sparks.push(m);
  }
  let nextSpark=0;
  function burst(pos,time,material){
    for(let i=0;i<9;i++){
      const m=sparks[nextSpark++%sparks.length],a=i*Math.PI*2/9;
      m.visible=true;m.material=material;
      m.position.copy(pos);m.position.y+=.8;
      m.userData={time,x:Math.cos(a)*2,z:Math.sin(a)*2,vy:1+Math.random()*3};
    }
  }
  function draw(ms){
    requestAnimationFrame(draw);
    if(document.hidden||innerHeight>=innerWidth||ms-last<12)return;
    const state=read(),{room:r,input,path,now,preview}=state;
    const run=r?.phase==='run', people=r?.players||[preview],left=run?r.end-now:300000;
    const w=canvas.clientWidth,h=canvas.clientHeight,dt=Math.min(.06,(ms-last)/1000),t=ms/1000;last=ms;
    const q=Math.min(1.65,devicePixelRatio,1400/w)*quality(run);
    if(canvas.width!==Math.floor(w*q)||canvas.height!==Math.floor(h*q))renderer.setSize(w*q,h*q,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    const seen=new Set();
    for(const [i,p] of people.entries()){
      if(p.departed)continue;
      const own=p.id===r?.meId;
      const a=actors.get(p.id)||actor(p);
      seen.add(p.id);
      const {root,rig,label,ring}=a;
      const color=run&&r.team?colors[p.side]:own?ice:0xffcc69;
      ring.material.color.setHex(color);
      label.style.setProperty('--tone','#'+color.toString(16).padStart(6,'0'));
      const text=p.name+(run?(p.out?' ✓':p.bag?' · '+p.bag:''):'');
      if(label.textContent!==text)label.textContent=text;
      root.visible=!(run&&p.out);
      label.hidden=!r||!root.visible;
      const count=Math.min(4,people.length),lane=Math.floor(i/4);
      const tx=run?p.x:((i%4)-(Math.min(count,people.length-lane*4)-1)/2)*1.69;
      const tz=run?p.z:1.2-lane*1.72;
      const event=Math.max(p.pick||0,p.hit||0,p.banked||0);
      if(run&&event&&event!==a.event&&now-event<700)burst(root.position,t,p.hit===event?magenta:p.pick===event?light:halo);
      a.event=event;
      const drive=run&&own&&now>=r.start&&!(p.stun>now);
      const tick=run?(r.tick??r.now):0;
      const age=run?Math.max(0,(now-tick)/1000):0;
      const carrying=drive&&r.chests.some(c=>c.ids.includes(p.id));
      const steer=drive?vaultMap.velocity(input,carrying):null;
      const dx=drive?steer.x:p.dx||0,dz=drive?steer.z:p.dz||0;
      const {x,z}=drive?vaultMap.predict(p,path,tick,now,carrying):
        {x:tx+dx*Math.min(.32,age),z:tz+dz*Math.min(.32,age)};
      if(!a.ready||phase!==r?.phase||p.fall!==a.fall||Math.hypot(root.position.x-x,root.position.z-z)>5){
        root.position.set(x,0,z);a.ready=true;
      }else if(drive){
        // Integrate frame motion, then ease only the residual prediction error.
        // Limit corrections so a stale snapshot can't yank the camera back.
        // Account for turns between frames, including slow GPU frames.
        const from=Math.max(a.frameAt??now,now-220,r.start);
        const frame=vaultMap.predict(root.position,path,from,Math.min(now,tick+950),carrying);
        root.position.x=frame.x;root.position.z=frame.z;
        const ex=x-root.position.x,ez=z-root.position.z;
        const weight=Math.min(1-Math.exp(-dt*9),dt*3.5/(Math.hypot(ex,ez)||1));
        root.position.x+=ex*weight;root.position.z+=ez*weight;
      }else {
        root.position.lerp(v.set(x,0,z),1-Math.exp(-dt*11));
      }
      a.fall=p.fall;a.frameAt=now;
      const ground=run?Math.max(-.1,floor(p,left)):0;
      root.position.y=ground;
      const jumping=own&&input.jump&&now-input.jump<740?Math.sin((now-input.jump)/740*Math.PI)*1.36:0;
      const punch=run?Math.max(p.swing||0,own?input.punch||0:0):0;
      const jab=Math.max(0,Math.sin(Math.min(1,(now-punch)/390)*Math.PI));
      const hit=run&&p.hit?Math.max(0,1-(now-p.hit)/420):0;
      const moving=run&&Math.hypot(dx,dz)>.1;
      const dir=run?(moving&&!jab?Math.atan2(dx,dz):p.angle):.28*Math.sin(t*.7+i);
      a.face+=Math.atan2(Math.sin(dir-a.face),Math.cos(dir-a.face))*(1-Math.exp(-dt*19));
      rig.rotation.set(.22*jab-.67*hit,a.face,.38*hit,'YXZ');
      rig.position.set(Math.sin(a.face)*jab*.4,run?Math.max(jumping,p.y-ground):0,Math.cos(a.face)*jab*.4);
      if(a.mixer){
        if(a.arm&&a.rest)a.arm.quaternion.copy(a.rest);
        if(a.Walk)a.Walk.weight=moving?1:0;
        if(a.Idle)a.Idle.weight=moving?0:1;
        if(a.Celebrate)a.Celebrate.weight=r?.phase==='results'?1:0;
        a.mixer.update(dt*(moving?1.65:1));
        if(a.arm){a.rest ||= new T.Quaternion();a.rest.copy(a.arm.quaternion);a.arm.rotateX(-jab*1.75)}
      }
    }
    for(const [id,a] of actors)if(!seen.has(id)){scene.remove(a.root);a.label.remove();actors.delete(id)}
    const mine=actors.get(r?.meId);
    if(run){
      const x=mine.root.position.x,z=mine.root.position.z;
      const zoom=people.find(p=>p.id===r.meId).out?2:1;
      aim.set(x,0,z);eye.set(x,11*zoom,z+7.3*zoom);
    }else{
      const dist=(people.length>4?11:people.length>2?10:6)*Math.max(1,1.92/camera.aspect);
      aim.set(-dist*.168*camera.aspect,1,0);eye.set(-dist*.168*camera.aspect,people.length>4?6.7:2.75,dist+1.3);
    }
    camera.position.copy(eye);camera.lookAt(aim);camera.updateMatrixWorld();
    for(const a of actors.values()){
      if(a.label.hidden)continue;
      const at=a.pos.copy(a.root.position);at.y+=2.24+a.rig.position.y;at.project(camera);
      a.label.style.transform='translate(-50%,-100%) translate('+Math.round((at.x+1)*w/2)+'px,'+Math.round((1-at.y)*h/2)+'px)';
      a.label.style.visibility=at.z>1?'hidden':'';
    }
    for(const {m,i} of planks){
      const age=gap(i,left)?(60000-i*12000-left)/1000:0;
      m.visible=age<1.3;
      m.position.y=-.1-6*age*age;m.rotation.z=age*2.1;
    }
    traps.forEach((m,i)=>{m.visible=!!run;const red=trap(i,left)||r?.flare?.[i]>now-2200;
      m.material=red?magenta:light;m.position.y=red?.21:.03;});
    core.visible=!!run;core.rotation.y=t;beacon.position.y=2.25+.16*Math.sin(t*3);
    stars.rotation.y=t*.028;
    const loot=run?r.loot:people.length===1?[
      {x:-1.45,z:1.3,value:21},{x:1.42,z:1.5,value:65},{x:-1.04,z:1.65,value:11},{x:1.17,z:.8,value:25}
    ]:[];
    for(let i=0;i<Math.max(loot.length,gems.length);i++){
      const g=loot[i],m=gems[i] ||= mesh(diamond,ice,0,0,0,1,1,1);
      m.visible=!!g&&!g.wait;
      if(!m.visible)continue;
      m.material=mat(g.value>=50?0xff418c:g.value>=20?gold:ice);
      m.position.set(g.x,.66+Math.max(0,floor(g,left))+.13*Math.sin(t*3+i),g.z);
      m.rotation.y=t*2+i;m.scale.set(.31,.51,.31);
    }
    for(let i=0;i<4;i++){
      const c=r?.chests?.[i],m=chests[i] ||= chest();
      m.visible=run?!c.wait:i<2;
      if(run)m.position.set(c.x,c.ids.length===2?1.1:0,c.z);
      else m.position.set((i===0?-1:1)*(people.length>1?2.6:1.53),.04,people.length>1?1:1.92);
      m.rotation.y=run?0:i===0?.5:-.5;
    }
    for(const m of sparks)if(m.visible){
      const a=m.userData;
      m.position.x+=a.x*dt;m.position.z+=a.z*dt;m.position.y+=a.vy*dt;
      a.vy-=13*dt;m.rotation.z+=dt*9;
      if(t-a.time>.5)m.visible=false;
    }
    phase=r?.phase;
    renderer.render(scene,camera);
  }
  requestAnimationFrame(draw);
}
