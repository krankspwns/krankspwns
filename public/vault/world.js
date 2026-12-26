import * as T from '/vendor/three-0.170.0.module.min.js';
import {character} from '/avatars3d/studio.js';
import {resolution,limited} from '/last-train-resolution.js';

const {gardens,gardenRadius,routes,jackpot,islands,shrines,point,floor,trap,gap}=vaultMap;
const gold=0xffbf55,limestone=0x82739d,dark=0x24204a,blue=0x385690,ice=0x62ffef;
const glow=c=>new T.MeshBasicMaterial({color:c});
export function world(canvas,layer,read){
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,1,.1,130);
  // A world-space horizon stays level as the player turns or looks up.
  const sky=new T.Mesh(new T.SphereGeometry(100,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec3 sky=mix(vec3(1.,.61,.38),vec3(.47,.23,.65),smoothstep(-.08,.27,d.y));
        sky=mix(sky,vec3(.075,.06,.30),smoothstep(.2,.72,d.y));
        sky=mix(sky,vec3(.19,.13,.46),smoothstep(.06,.68,-d.y));
        float sun=distance(d,normalize(vec3(.66,.19,-1.)));
        sky+=vec3(.88,.44,.16)*exp(-sun*6.);
        sky=mix(sky,vec3(1.,.96,.76),1.-smoothstep(.082,.086,sun));
        gl_FragColor=vec4(sky,1.);
      }`
  }));
  scene.add(sky,camera);
  const renderer=new T.WebGLRenderer({canvas,antialias:!limited,alpha:true});
  const quality=resolution();
  scene.fog=new T.FogExp2(0x9996e4,.024);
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
  // Props have no collision. Hide only pieces crossing the sight line.
  const props=[],hiddenPose=new T.Matrix4().makeTranslation(0,-200,0);
  function fixed(g,c,x,y,z,w,h,d,yaw=0,roll=0){
    const material=mat(c),key=g.uuid+material.uuid;
    if(!batches.has(key))batches.set(key,{g,material,poses:[]});
    const pose=new T.Object3D();pose.rotation.set(0,yaw,roll);pose.scale.set(w,h,d);pose.position.set(x,y,z);pose.updateMatrix();
    const batch=batches.get(key);
    if(y>.32&&w<1.6&&x*x+z*z<700)props.push({batch,index:batch.poses.length,x,z,radius:Math.max(w,d)*.77+.26,hidden:false});
    batch.poses.push(pose.matrix);
  }
  const halo=glow(ice),light=glow(0xffe596),magenta=glow(0xff7156);
  function band(x,y,z,r,c,w=.04,parent=scene){
    const m=mesh(new T.RingGeometry(r-w,r,64),c,x,y,z,1,1,1,parent);
    m.rotation.x=-Math.PI/2;return m;
  }
  const palettes=[
    [0x197e85,0x22ae91,0x81ed92,0x0c6068],
    [0x773f86,0xe97395,0xffc3ae,0x973368],
    [0x3a6daf,0x42bce5,0xacfaff,0x315599],
    [0x9c573c,0xf78238,0xffde65,0xa34130]
  ];
  const pine=new T.ConeGeometry(1,1,7);
  function grove(x,z,i,k){
    const [,mid,tip,base]=palettes[i],size=.76+(k%4)*.13;
    fixed(round,dark,x,.38,z,.17,.92,.17);
    for(let j=0;j<3;j++){
      const shape=i===2?diamond:i===3?pine:rock;
      fixed(shape,[base,mid,tip][j],x+.18*Math.sin(j*4+k),(.86+j*.55)*size,z,
        (.95-.19*j)*size,(i===3?1.55:i===2?1.05:.66)*size,(.95-.19*j)*size,k,.09);
    }
    for(let j=-1;j<2;j++)fixed(diamond,j===0?light:tip,x+j*.34,.24,z+.46,.18,.28+.16*Math.cos(j+k),.18,0,-j*.35);
  }
  function island(x,z,r,y=0,surface=blue){
    fixed(taper,dark,x,y-2,z,r,3.5,r);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,xx=Math.cos(a),zz=Math.sin(a);
      fixed(rock,j%2?blue:dark,x+xx*r*.65,y-2.33,z+zz*r*.65,r*.32,1.13+(j%3)*.48,r*.32,a,.16);
      fixed(diamond,halo,x+xx*r*.95,y-.59,z+zz*r*.95,.11,.31,.11,a);
    }
    for(const [dy,s,c] of [[-.41,1,gold],[-.27,1.01,blue],[-.11,1,gold],[-.055,.985,limestone],[-.035,.94,surface]]){
      fixed(round,c,x,y+dy,z,r*s,dy===-.035?.07:.105,r*s);
    }
    band(x,y+.012,z,r*.89,light);
    band(x,y+.012,z,r*.84,gold,.018);
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16;
      fixed(box,j%4?limestone:gold,x+Math.sin(a)*r*.79,y+.01,z+Math.cos(a)*r*.79,.1,.014,j%4?.15:.42,a);
    }
  }
  island(0,0,4.42,0,0x214776);
  // Tile the treasury like a compass rose.
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8;
    fixed(diamond,j%2?0x39769c:0x60a0af,Math.sin(a)*2.85,.018,Math.cos(a)*2.85,.32,.018,j%2?.43:.77,a);
    if(j%4===2){
      const x=Math.sin(a)*4.16,z=Math.cos(a)*4.16;
      fixed(round,gold,x,.15,z,.34,.3,.34);
      fixed(round,dark,x,.52,z,.23,.56,.23);
      fixed(round,gold,x,.84,z,.32,.1,.32);
      fixed(diamond,halo,x,1.21,z,.22,.45,.22);
    }
  }
  const core=new T.Group();scene.add(core);
  for(const r of [1.25,1.8,2])band(0,.03,0,r,halo,.055);
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    fixed(diamond,gold,Math.sin(a)*1.1,.035,Math.cos(a)*1.1,.19,.018,.8,a);
  }
  const beacon=mesh(diamond,halo,0,2.25,0,.34,.59,.34,core);
  mesh(round,new T.MeshBasicMaterial({color:ice,transparent:true,opacity:.09,depthWrite:false}),0,2.4,0,1.29,4.8,1.29,core);
  for(let i=0;i<4;i++){
    const {x,z}=islands[i];island(x,z,4.15,0,palettes[i][0]);
    for(const sign of [-1,1]){
      const t=point(i,9.65,sign*3.21);
      grove(t.x,t.z,i,sign+1);
    }
    const s=shrines[i];
    for(let j=0;j<4;j++)fixed(round,j%2?blue:gold,s.x,.13+.25*j,s.z,1.62-.069*j,.25,1.62-.069*j);
    band(s.x,1.02,s.z,1.34,light,.08);
    for(const sign of [-1,1]){
      const p=point(i,14.95,sign*2.28);
      for(const [y,w,h,c] of [[.2,.88,.4,dark],[.48,.82,.15,gold],[1.6,.58,2.2,limestone],[2.6,.63,.2,gold],[2.9,.76,.45,blue],[3.18,.8,.1,gold]])
        fixed(box,c,p.x,y,p.z,w,h,w);
      fixed(diamond,light,p.x,3.65,p.z,.29,.52,.29);
      const f=point(i,14.55,sign*2.28);
      fixed(box,i%2?0xce445d:0x098c9a,f.x,1.86,f.z,.43,1.54,.06,Math.PI*(1-i)/2);
    }
    for(let j=0;j<13;j++){
      const pos=point(i,3.48+j*.42);
      const m=mesh(box,j%2?0x87473e:0xb86245,pos.x,-.1,pos.z,.405,.2,3.1);
      m.rotation.y=i*Math.PI/2;
      if(j>=4&&j<=8)planks.push({m,i});
      for(const k of [-1,1]){
        const p=point(i,3.48+j*.42,k*1.45);
        if(j<4||j>8){
          fixed(box,gold,p.x,.03,p.z,.41,.073,.14,i*Math.PI/2);
          if(j%3===0)fixed(box,dark,p.x,.14,p.z,.2,.4,.2);
        }
      }
    }
    const hot=point(i,8.7);
    traps.push(band(hot.x,.045,hot.z,1.22,magenta,.135));
  }
  for(const [i,g] of gardens.entries()){
    const {x,z}=g,[surface,mid,tip]=palettes[i];
    island(x,z,gardenRadius,0,surface);
    band(x,.025,z,2.08,gold,.23);
    band(x,.028,z,1.8,light,.055);
    fixed(round,dark,x,.012,z,1.73,.022,1.73);
    for(let k=0;k<16;k++){
      const a=k*Math.PI/8,dx=Math.sin(a),dz=Math.cos(a);
      fixed(diamond,k%2?tip:mid,x+dx*3,.02,z+dz*3,.37,.02,k%2?.44:.91,a);
      const xx=x+dx*6.96,zz=z+dz*6.96;
      if(routes.some(b=>b.end===g&&Math.abs(b.dx*dz-b.dz*dx)<.43&&b.dx*dx+b.dz*dz<0))continue;
      if(k%3)grove(xx,zz,i,k);
      else{
        fixed(rock,dark,xx,.35,zz,.72,.59,.72,a);
        fixed(diamond,tip,xx,1.25,zz,.51,1.34,.51,a,.21);
      }
    }
  }
  for(const b of routes){
    const yaw=b.angle;
    for(let j=0;j<18;j++){
      const d=3.4+j*.43,p=b.at(d);
      fixed(box,j%2?0x49578f:0x58699f,p.x,-.13,p.z,.414,.24,4,yaw);
      for(const side of [-1,1]){
        const edge=b.at(d,side*1.92);
        fixed(box,j%4?gold:light,edge.x,.015,edge.z,.419,.065,.13,yaw);
        if(j%4===0)fixed(diamond,halo,edge.x,.25,edge.z,.085,.26,.085);
      }
    }
    fixed(box,dark,b.pad.x,.018,b.pad.z,2.62,.04,2.7,yaw);
    for(const sign of [-1,1])for(const side of [-1,1])for(let k=0;k<2;k++){
      const p=b.at(6.9+sign*(.34+.51*k),side*.52);
      fixed(box,halo,p.x,.052,p.z,.16,.035,1.2,yaw-side*sign*.49);
    }
  }
  // Broken towers drifting beyond the playable platforms.
  for(let i=0;i<37;i++){
    const a=i*2.4,d=36+i%6*3,x=d*Math.sin(a),z=d*Math.cos(a);
    const y=-7+(i*13%17)*.57;
    fixed(taper,dark,x,y-3,z,2,6,2);
    fixed(round,blue,x,y,z,2,.33,2);
    for(let j=-1;j<=1;j++)fixed(box,blue,x+j,y+1,z,.6,2+(i+j+4)%5,.7,a);
    fixed(diamond,light,x,y+4.3,z,.2,.47,.2);
  }
  const cloud=new T.MeshLambertMaterial({color:0x9690cb});
  const puff=new T.SphereGeometry(1,10,7);
  for(let i=0;i<48;i++){
    const a=i*2.4,d=10+i%9*3.7;
    for(let j=0;j<4;j++)fixed(puff,cloud,d*Math.sin(a)+j*1.8,-10-i%5,d*Math.cos(a),2.5,1+(i+j)%3,2.3,a);
  }
  for(const b of batches.values()){
    const inst=new T.InstancedMesh(b.g,b.material,b.poses.length);
    b.mesh=inst;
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
  const crown=new T.Group();scene.add(crown);crown.rotation.x=-.78;crown.scale.setScalar(1.26);
  mesh(round,gold,0,0,0,.58,.26,.58,crown);
  mesh(round,light,0,-.12,0,.63,.09,.63,crown);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,x=Math.sin(a)*.5,z=Math.cos(a)*.5;
    mesh(pine,gold,x,.32,z,.31,.76,.31,crown);
    mesh(diamond,light,x,.71,z,.095,.13,.095,crown);
    mesh(diamond,magenta,x*1.2,0,z*1.2,.105,.14,.105,crown);
  }
  const motes=new T.BufferGeometry(),coords=[];
  for(let i=0;i<650;i++)coords.push(Math.random()*56-28,Math.random()*12-4,Math.random()*56-28);
  motes.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const stars=new T.Points(motes,new T.PointsMaterial({color:0xffe2aa,size:1.65,sizeAttenuation:false}));scene.add(stars);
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
  // The avatar is hidden at eye level. A short camera-space jab keeps
  // punch feedback visible without blocking the landing area while running.
  const fist=new T.Group();camera.add(fist);
  mesh(rock,blue,0,0,0,.14,.125,.14,fist);
  mesh(round,gold,0,-.018,.09,.126,.068,.126,fist).rotation.x=Math.PI/2;
  mesh(rock,dark,0,-.04,.23,.105,.115,.20,fist);
  for(let k=0;k<4;k++)mesh(rock,gold,(k-1.5)*.059,.042,-.075,.038,.062,.068,fist);
  mesh(diamond,halo,0,.123,0,.042,.024,.055,fist);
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
    const {room:r,now,preview,view}=read();
    const run=r?.phase==='run', people=r?.players||[preview],left=run?r.end-now:300000;
    const w=canvas.clientWidth,h=canvas.clientHeight,dt=Math.min(.06,(ms-last)/1000),t=ms/1000;last=ms;
    const q=Math.min(1.65,devicePixelRatio,1400/w)*quality(run);
    if(canvas.width!==Math.floor(w*q)||canvas.height!==Math.floor(h*q))renderer.setSize(w*q,h*q,false);
    const player=run&&people.find(p=>p.id===r.meId);
    const playing=run&&!player.out,first=playing&&!view.chase;
    camera.aspect=w/h;
    camera.fov=playing?(first?72:59):42;
    camera.updateProjectionMatrix();
    const seen=new Set();
    for(const [i,p] of people.entries()){
      if(p.departed)continue;
      const own=p.id===r?.meId;
      const a=actors.get(p.id)||actor(p);
      seen.add(p.id);
      const {root,rig,label,ring}=a;
      const color=run&&p.boost>now?0xfff4a9:run&&r.team?colors[p.side]:own?ice:0xffcc69;
      ring.material.color.setHex(color);
      label.style.setProperty('--tone','#'+color.toString(16).padStart(6,'0'));
      const text=p.name+(run?(p.out?' ✓':p.bag?' · '+p.bag:''):'');
      if(label.textContent!==text)label.textContent=text;
      root.visible=!(run&&p.out)&&!(first&&own);
      label.hidden=!r||!root.visible||(playing&&own);
      const count=Math.min(4,people.length),lane=Math.floor(i/4);
      const tx=run?p.x:((i%4)-(Math.min(count,people.length-lane*4)-1)/2)*1.69;
      const tz=run?p.z:1.2-lane*1.72;
      const event=Math.max(p.pick||0,p.hit||0,p.banked||0);
      if(run&&p.boost>now&&p.boost!==a.boost)burst(root.position,t,halo);
      a.boost=p.boost;
      if(run&&event&&event!==a.event&&now-event<700)burst(root.position,t,p.hit===event?magenta:p.pick===event?light:halo);
      a.event=event;
      const dx=p.dx||0,dz=p.dz||0;
      // Render between fixed physics ticks. Retain the visual offset only
      // across server corrections, never across a respawn.
      const fraction=run?Math.min(vaultSimulation.STEP,Math.max(0,now-r.tick))/1000:0;
      const x=tx+dx*fraction,z=tz+dz*fraction;
      if(!a.ready||phase!==r?.phase||p.fall!==a.fall||Math.hypot(root.position.x-x,root.position.z-z)>5){
        root.position.set(x,0,z);a.ready=true;
      }else if(run&&own){
        const elapsed=Math.min(.22,Math.max(0,now-a.frameAt)/1000);
        const moved=Math.min(elapsed,Math.max(0,r.tick+fraction*1000-a.frameAt)/1000);
        const ex=root.position.x+dx*moved-x,ez=root.position.z+dz*moved-z;
        const weight=Math.exp(-elapsed*13);
        root.position.x=x+ex*weight;root.position.z=z+ez*weight;
      }else {
        root.position.lerp(v.set(x,0,z),1-Math.exp(-dt*14));
      }
      a.fall=p.fall;a.frameAt=now;
      const ground=run?Math.max(-.1,floor(p,left)):0;
      root.position.y=ground;
      const punch=run?p.swing||0:0;
      const jab=Math.max(0,Math.sin(Math.min(1,(now-punch)/390)*Math.PI));
      const hit=run&&p.hit?Math.max(0,1-(now-p.hit)/420):0;
      const moving=run&&Math.hypot(dx,dz)>.1;
      const dir=run?(moving&&!jab?Math.atan2(dx,dz):p.angle):.28*Math.sin(t*.7+i);
      a.face+=Math.atan2(Math.sin(dir-a.face),Math.cos(dir-a.face))*(1-Math.exp(-dt*19));
      rig.rotation.set(.22*jab-.67*hit,a.face,.38*hit,'YXZ');
      rig.position.set(Math.sin(a.face)*jab*.4,run?p.y-ground+(p.vy||0)*fraction:0,Math.cos(a.face)*jab*.4);
      if(a.mixer&&root.visible){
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
    sky.visible=playing;
    fist.visible=false;
    if(playing){
      const {x,z}=mine.root.position;
      const dx=Math.sin(view.yaw),dz=-Math.cos(view.yaw);
      const height=Math.max(-.65,mine.root.position.y+mine.rig.position.y);
      if(first){
        eye.set(x,1.48+height,z);
        aim.set(x+dx,eye.y+Math.tan(view.pitch),z+dz);
        const punch=(now-player.swing)/350;
        if(punch>=0&&punch<1){
          const reach=Math.sin(Math.PI*Math.sqrt(punch));
          fist.visible=true;
          fist.position.set(.39-.26*reach,-.46+.36*reach,-.35-.32*reach);
          fist.rotation.set(-.3,.36,-.5*reach);
        }
      }else{
        const pitch=Math.min(-.07,view.pitch-.17);
        const back=4.6*Math.cos(pitch);
        eye.set(x-dx*back,1.36+height*.63-4.6*Math.sin(pitch),z-dz*back);
        aim.set(x,1.36+height*.63,z);
      }
      sky.position.copy(eye);
    }else if(run){
      aim.set(0,0,0);eye.set(0,52,30);
    }else{
      const dist=(people.length>4?11:people.length>2?10:6)*Math.max(1,1.92/camera.aspect);
      aim.set(-dist*.168*camera.aspect,1,0);eye.set(-dist*.168*camera.aspect,people.length>4?6.7:2.75,dist+1.3);
    }
    const vx=aim.x-eye.x,vz=aim.z-eye.z;
    for(const prop of props){
      const dx=prop.x-eye.x,dz=prop.z-eye.z;
      const ratio=first?0:Math.max(0,Math.min(1,(dx*vx+dz*vz)/(vx*vx+vz*vz)));
      const hide=playing&&(dx-vx*ratio)**2+(dz-vz*ratio)**2<prop.radius**2;
      if(hide===prop.hidden)continue;
      prop.hidden=hide;
      const {batch,index}=prop;
      batch.mesh.setMatrixAt(index,hide?hiddenPose:batch.poses[index]);
      batch.mesh.instanceMatrix.needsUpdate=true;
    }
    camera.position.copy(eye);camera.lookAt(aim);camera.updateMatrixWorld();
    for(const a of actors.values()){
      if(a.label.hidden)continue;
      const at=a.pos.copy(a.root.position);at.y+=2.24+a.rig.position.y;at.project(camera);
      a.label.style.transform='translate(-50%,-100%) translate('+Math.round((at.x+1)*w/2)+'px,'+Math.round((1-at.y)*h/2)+'px)';
      a.label.style.visibility=at.z>1||at.z< -1||a.root.position.distanceToSquared(eye)>625?'hidden':'';
    }
    for(const {m,i} of planks){
      const age=gap(i,left)?(60000-i*12000-left)/1000:0;
      m.visible=age<1.3;
      m.position.y=-.1-6*age*age;m.rotation.z=age*2.1;
    }
    traps.forEach((m,i)=>{m.visible=!!run;const red=trap(i,left)||r?.flare?.[i]>now-2200;
      m.material=red?magenta:light;m.position.y=red?.21:.03;});
    beacon.visible=!first||Math.hypot(eye.x,eye.z)>1.65;
    core.visible=!!run;core.rotation.y=t;beacon.position.y=2.25+.16*Math.sin(t*3);
    stars.rotation.y=t*.028;
    const loot=run?r.loot:people.length===1?[
      {x:-1.45,z:1.3,value:21},{x:1.42,z:1.5,value:65},{x:-1.04,z:1.65,value:11},{x:1.17,z:.8,value:25}
    ]:[];
    crown.rotation.x=playing?-.18:-.78;
    crown.visible=false;
    const active=run?jackpot(r.start,now):-1;
    for(let i=0;i<Math.max(loot.length,gems.length);i++){
      const g=loot[i],m=gems[i] ||= mesh(diamond,ice,0,0,0,1,1,1);
      m.visible=!!g&&!g.wait&&(!run||Math.abs(g.x-aim.x)<25&&Math.abs(g.z-aim.z)<25);
      if(m.visible&&g.garden===active){
        crown.visible=true;m.visible=false;
        crown.position.set(g.x,1.1+.12*Math.sin(t*3),g.z);crown.rotation.y=t*1.7;
      }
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
