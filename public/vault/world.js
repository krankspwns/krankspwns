import * as T from '/vendor/three-0.170.0.module.min.js';
import {character} from '/avatars3d/studio.js';
import {resolution,limited} from '/last-train-resolution.js';
import {scenery} from './scenery.js';
import {props} from './props.js';

const {gardens,jackpot,shrines,point,floor,trap,gap,mushrooms,crates,docks,TRICKS}=vaultMap;
const {haul}=vaultSimulation;
const ice=0x62ffef;
const glow=c=>new T.MeshBasicMaterial({color:c,toneMapped:false});
export const TUMBLE=vaultSimulation.TUMBLE;
const phone=matchMedia('(pointer: coarse)').matches;
// Watch real frame times and settle on the best level this device can hold.
// The lobby draws the same city, so most devices settle before a run starts.
export function governor(start,change){
  let tier=start,last=0,skip=30;const times=[];
  return {
    get tier(){return tier},
    set(n){if(n!==tier){tier=n;change(n)}times.length=0;skip=20},
    frame(ms,auto){
      const gap=ms-last;last=ms;
      if(!auto||!tier||gap>400){times.length=0;return}
      if(skip>0){skip--;return}
      times.push(gap);
      if(times.length<24)return;
      times.sort((a,b)=>a-b);
      const slow=times[12]>21||times[19]>34;times.length=0;
      if(slow){tier--;skip=24;change(tier)}
    }
  };
}
export function world(canvas,layer,read,feel){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.08,260);
  scene.add(camera);
  let remembered;try{remembered=Number(localStorage.getItem('vr-quality')??NaN)}catch{}
  const renderer=new T.WebGLRenderer({canvas,antialias:!limited&&!phone&&!(remembered<2),powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
  renderer.shadowMap.enabled=!limited;renderer.shadowMap.type=phone?T.PCFShadowMap:T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const quality=resolution();
  const kit=scenery(scene,renderer,limited,phone),make=props(scene,kit,limited);
  const planks=[],traps=[],chests=[],actors=new Map(),peels=[],throws=[];
  const best=limited?0:phone?1:2,shadowAt=new T.Vector3(1e3,0,0);
  const level=governor(Math.min(best,Number.isFinite(remembered)?remembered:best),n=>{
    kit.setTier(n);shadowAt.x=1e3;shadow.opacity=n===2?.22:.42;canvas.dataset.quality=n;
    try{localStorage.setItem('vr-quality',n)}catch{}
  });
  const box=make.box,diamond=new T.OctahedronGeometry();
  function mesh(g,m,x,y,z,w,h,d,parent=scene){
    const o=new T.Mesh(g,m);o.scale.set(w,h,d);o.position.set(x,y,z);parent.add(o);return o;
  }
  const halo=glow(ice),light=glow(0xffe596),magenta=glow(0xff5a3c);
  function band(x,y,z,r,c,w=.04,parent=scene){
    const m=mesh(new T.RingGeometry(r-w,r,48),c,x,y,z,1,1,1,parent);
    m.rotation.x=-Math.PI/2;return m;
  }
  const core=new T.Group();scene.add(core);
  const beacon=mesh(diamond,make.std(0x9ff8ff,.05,.1,{emissive:0x2bd8f0,emissiveIntensity:1.3,flatShading:true}),0,6.5,0,.62,1.05,.62,core);
  make.glow(core,0x6ff0ff,5,0,6.5,0,.65);
  const column=make.beam(core,0x7df3ff,1.35,6.2,.22);column.rotation.x=Math.PI;
  // A ring closes in while your gold is being counted.
  const counter=band(0,.05,0,1.95,glow(0x8dfff0),.12);counter.visible=false;
  const deck=make.std(0xffffff,.8,0,{map:kit.M.wood.map,normalMap:kit.M.wood.normalMap});
  const hotMats=[];
  for(let i=0;i<4;i++){
    for(let j=0;j<13;j++){
      const pos=point(i,3.48+j*.42);
      planks.push({set:0,x:pos.x,y:-.1,z:pos.z,size:[.39,.2,3.1],yaw:-i*Math.PI/2,i,loose:j>=4&&j<=8});
      if(j%3===0)for(const k of [-1,1]){
        const p=point(i,3.48+j*.42,k*1.46);
        planks.push({set:j%6?1:2,x:p.x,y:.16,z:p.z,size:[.13,.5,.13],yaw:0,i,loose:j>=4&&j<=8});
      }
    }
    // A hot vent: glows a warning before the flame.
    const hot=point(i,8.7),vent=mesh(make.drum(1.2,1.26,.08,32),make.dark,hot.x,.0,hot.z,1,1,1);vent.receiveShadow=true;
    const mat=glow(0xffc46b);hotMats.push(mat);
    const o=new T.Group();o.position.set(hot.x,.05,hot.z);scene.add(o);
    for(const r of [.45,.8,1.14])band(0,0,0,r,mat,.09,o);
    const flame=make.beam(o,0xff6a2c,1.1,2.4,.8);traps.push({o,mat,flame});
  }
  const decks=[deck,make.dark,make.gold].map((mat,set)=>{
    const list=planks.filter(p=>p.set===set),m=new T.InstancedMesh(box,mat,list.length);
    if(!set)kit.register(m,deck,new T.MeshLambertMaterial({map:deck.map}));
    m.castShadow=!limited;m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return {m,list};
  }),pose=new T.Object3D();
  let decked='';
  const jewels=make.gems();
  const crown=make.crown(),royal=make.crown(true),shaft=make.beam(scene,0xffc95c,.55,16,.5);scene.add(crown,royal);
  const spare=[];
  const pods=crates.map(c=>{const o=make.crate();o.position.set(c.x,0,c.z);scene.add(o);return o});
  const guard=make.guardian(),ship=make.airship();
  const motes=new T.BufferGeometry(),coords=[];
  for(let i=0;i<(limited?120:320);i++)coords.push(Math.random()*56-28,Math.random()*9-1,Math.random()*56-28);
  motes.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const stars=new T.Points(motes,new T.PointsMaterial({color:0xfff2c8,size:.055,transparent:true,opacity:.75,depthWrite:false}));scene.add(stars);
  // Wind is easier to read as streaks crossing the garden.
  const streaks=[];
  for(let i=0;i<22;i++){const m=mesh(new T.PlaneGeometry(1,.025),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false,side:T.DoubleSide}),0,0,0,1,1,1);m.visible=false;streaks.push(m)}
  const shadow=new T.MeshBasicMaterial({color:0x141a24,transparent:true,opacity:.42,depthWrite:false});
  kit.setTier(level.tier);canvas.dataset.quality=level.tier;if(level.tier===2)shadow.opacity=.22;
  const shadowGeo=new T.CircleGeometry(.5,24);
  const bubbleGeo=new T.SphereGeometry(1.15,28,20),bubbleMat=new T.MeshStandardMaterial({color:0x8af3ff,roughness:.03,metalness:.1,transparent:true,opacity:.28,depthWrite:false});
  function actor(p){
    const root=new T.Group(),rig=new T.Group();root.add(rig);scene.add(root);
    mesh(shadowGeo,shadow,0,.05,0,1,1,1,root).rotation.x=-Math.PI/2;
    const ring=band(0,.07,0,.71,glow(ice),.075,root);
    const label=document.createElement('span');layer.append(label);
    const bag=make.sack();bag.position.set(0,.78,-.42);rig.add(bag);
    const hat=make.crown(),bubble=mesh(bubbleGeo,bubbleMat,0,.95,0,1,1,1,root),pillar=make.beam(root,0xffc95c,.4,14,.45);
    hat.position.y=2.02;hat.scale.setScalar(.72);rig.add(hat);
    const rope=mesh(make.drum(.025,.025,1,6),make.gold,0,0,0,1,1,1);
    const a={root,rig,ring,label,bag,hat,bubble,pillar,rope,pos:new T.Vector3(),face:0};
    actors.set(p.id,a);
    character(p.av,p.acc).catch(()=>character('fox')).then(model=>{
      if(!root.parent)return;
      const bounds=new T.Box3().setFromObject(model.scene,true),factor=1.85/(bounds.max.y-bounds.min.y);
      model.scene.scale.setScalar(factor);model.scene.position.y=-bounds.min.y*factor;
      rig.add(model.scene);a.mixer=model.mixer;
      a.arm=model.scene.getObjectByName('Arm_R');
      model.scene.traverse(m=>{if(m.isMesh)m.castShadow=!limited});
      for(const clip of model.animations)if(['Idle','Walk','Celebrate'].includes(clip.name))a[clip.name]=model.mixer.clipAction(clip).play();
      label.dataset.loaded='yes';
    }).catch(()=>{label.textContent='Model unavailable'});
    return a;
  }
  // First person hands: one paw swings, the other holds the sack.
  const hands=new T.Group();camera.add(hands);
  const fur=make.std(0xe39a55,.85),cuff=make.std(0x2f6f8f,.6),pad=make.std(0x5b3a36,.8);
  function paw(side){
    const o=new T.Group();hands.add(o);
    make.add(o,make.drum(.06,.074,.3,14),cuff,0,-.02,.19,1,1,1,Math.PI/2);
    make.add(o,new T.TorusGeometry(.07,.018,8,20),make.gold,0,-.02,.05);
    make.add(o,make.ball,fur,0,0,-.03,.088,.075,.1);
    for(let i=0;i<3;i++)make.add(o,make.ball,fur,(i-1)*.052,.012-.008*Math.abs(i-1),-.115,.033,.032,.045);
    make.add(o,make.ball,fur,-side*.082,.01,-.05,.028,.03,.045);
    return o;
  }
  const right=paw(1),left0=paw(-1),pouch=make.sack();hands.add(pouch);
  const ownHat=make.crown();ownHat.scale.setScalar(.34);hands.add(ownHat);
  const gauntlet=make.glow(right,0xffb14a,.7,0,0,-.08,0);
  hands.traverse(m=>{m.castShadow=false;m.frustumCulled=false});
  const furs={panda:0xf4f1ea,cat:0xf0a65b,koala:0xa7afbd,fox:0xe9803a,frog:0x6fbf4b,ninja:0x39404f,ghost:0xeef3ff,wizard:0xf0c39c,bear:0xa06a42,rabbit:0xf5e7e2,pig:0xf4a6b0,tiger:0xf09a3c,lion:0xe5a948,goldlion:0xffc34f,penguin:0x3b4658,chicken:0xfff3d8,cow:0xf3ece4,dog:0xc98d57,dragon:0x4fae7a,dino:0x71b95a,elephant:0x9aa6b8,monkey:0xa36d47,mouse:0xb9b2bd,owl:0x9a7250,robot:0xb7c4d0,unicorn:0xfaf0ff,alien:0x86dd73};
  const aim=new T.Vector3(),eye=new T.Vector3(),v=new T.Vector3(),focus=new T.Vector3(),q=new T.Vector3();
  const colors=[0x44ffd7,0xff826c,0xffd44c,0x63ccff];
  let graphics,last=0,phase,frame=0,bob=0,land=0,wasUp=0,roll=0,shake=0,look=0,gait=0,over=null,fovNow=72;
  const sparks=[];
  for(let i=0;i<(limited?36:72);i++){
    const m=mesh(diamond,light,0,0,0,.1,.15,.1);
    m.visible=false;sparks.push(m);
  }
  let nextSpark=0;
  function burst(pos,time,material,count=9,power=1){
    for(let i=0;i<count;i++){
      const m=sparks[nextSpark++%sparks.length],a=i*Math.PI*2/count+Math.random();
      m.visible=true;m.material=material;
      m.position.copy(pos);m.position.y+=.8;m.scale.set(.07,.11,.07);
      m.userData={time,x:Math.cos(a)*2*power,z:Math.sin(a)*2*power,vy:(1+Math.random()*3)*power};
    }
  }
  function carry(o,amount){
    // The sack grows quickly at first, then keeps bulging.
    const s=amount?.13+.05*Math.sqrt(amount/25):0;
    o.visible=amount>0;if(!s)return s;
    o.scale.setScalar(s);o.coins.visible=amount>=60;return s;
  }
  function draw(ms){
    requestAnimationFrame(draw);
    if(document.hidden||innerHeight>=innerWidth||ms-last<12)return;
    const {room:r,now,preview,view}=read();
    const run=r?.phase==='run', people=r?.players||[preview],left=run?r.end-now:vaultMap.LENGTH;
    const w=canvas.clientWidth,h=canvas.clientHeight,dt=Math.min(.06,(ms-last)/1000),t=ms/1000;last=ms;
    level.frame(ms,view.graphics!=='high');
    if(view.graphics!==graphics){graphics=view.graphics;if(graphics==='high')level.set(limited?0:2);else if(graphics==='low')level.set(0)}
    // Let the detail level settle before giving up sharpness.
    const scale=quality(run&&!level.tier),density=Math.min([1.15,1.4,1.75][level.tier],devicePixelRatio,[1000,1250,1560][level.tier]/w)*scale;
    if(canvas.width!==Math.floor(w*density)||canvas.height!==Math.floor(h*density))renderer.setSize(w*density,h*density,false);
    const player=run&&people.find(p=>p.id===r.meId);
    const playing=run&&!player.out,first=playing&&!view.chase,falling=playing&&vaultSimulation.falling(player,now);
    camera.aspect=w/h;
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
      const text=p.name+(run?(p.out?' ✓':haul(p)?' · '+haul(p):''):'');
      if(label.textContent!==text)label.textContent=text;
      root.visible=!(run&&(p.out||vaultSimulation.falling(p,now)))&&!((first||falling)&&own);
      label.hidden=!r||!root.visible||(playing&&own);
      const count=Math.min(4,people.length),lane=Math.floor(i/4);
      const tx=run?p.x:((i%4)-(Math.min(count,people.length-lane*4)-1)/2)*1.69;
      const tz=run?p.z:1.2-lane*1.72;
      const event=Math.max(p.pick||0,p.hit||0,p.banked||0);
      if(run&&p.boost>now&&p.boost!==a.boost)burst(root.position,t,halo);
      a.boost=p.boost;
      if(run&&event&&event!==a.event&&now-event<700)burst(root.position,t,p.hit===event?magenta:p.pick===event?light:halo,p.banked===event?24:p.hit===event?16:9,p.banked===event?1.7:1.2);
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
      const ground=run?Math.max(-.1,floor(p,left,r.tricks)):0;
      root.position.y=ground;
      const punch=run?p.swing||0:0;
      const jab=Math.max(0,Math.sin(Math.min(1,(now-punch)/390)*Math.PI));
      const hit=run&&p.hit?Math.max(0,1-(now-p.hit)/420):0;
      const moving=run&&Math.hypot(dx,dz)>.1;
      const dir=run?(moving&&!jab?Math.atan2(dx,dz):p.angle):.28*Math.sin(t*.7+i);
      a.face+=Math.atan2(Math.sin(dir-a.face),Math.cos(dir-a.face))*(1-Math.exp(-dt*19));
      rig.rotation.set(.22*jab-.67*hit,a.face,.38*hit,'YXZ');
      const slip=run&&p.slip?Math.max(0,1-(now-p.slip)/780):0;
      if(slip)rig.rotation.x=-1.35*Math.sin(slip*Math.PI);
      if(run&&p.charge>now-3000)rig.rotation.y+=.45;
      const load=carry(a.bag,run?p.bag:0);a.bag.position.set(0,.62+load*.5,-.3-load);
      a.hat.visible=run?!!p.crown:r?.phase==='results'&&p.score>0&&p.score===Math.max(...people.map(q=>q.score));a.hat.rotation.y=t;a.pillar.visible=run&&a.hat.visible&&!own;
      a.bubble.visible=!!(run&&p.shield>now);
      a.rope.visible=!!(run&&p.hook&&root.visible);
      if(a.rope.visible){q.set(p.hook.x,.2,p.hook.z);v.copy(root.position);v.y+=1.2+p.y;a.rope.position.copy(v).lerp(q,.5);a.rope.scale.y=v.distanceTo(q);a.rope.quaternion.setFromUnitVectors(camera.up,q.sub(v).normalize())}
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
    for(const [id,a] of actors)if(!seen.has(id)){scene.remove(a.root,a.rope);a.label.remove();actors.delete(id)}
    const mine=actors.get(r?.meId);
    hands.visible=false;
    // Shake and tilt are strong only with full effects on.
    const strong=!view.gentle;
    const g=run?r.world?.guard:null;
    if(playing){
      const {x,z}=mine.root.position;
      const yaw=view.yaw+(view.back?Math.PI:0),dx=Math.sin(yaw),dz=-Math.cos(yaw);
      const height=Math.max(-.95,mine.root.position.y+mine.rig.position.y);
      const speed=Math.hypot(player.dx||0,player.dz||0),grounded=height<.03||height===1;
      if(grounded&&speed>.6&&!(player.stun>now))gait+=dt*speed*1.42;
      if(Math.floor(gait/Math.PI)!==bob){bob=Math.floor(gait/Math.PI);feel?.step?.(speed)}
      if(wasUp&&grounded){land=t;feel?.land?.()}
      wasUp=height>.35;
      const dip=Math.max(0,1-(t-land)/.26)*.13;
      const hurt=player.hit?Math.max(0,1-(now-player.hit)/480):0;
      const quake=g?.slam?Math.max(0,1-(now-g.slam)/520)*Math.max(0,1-Math.hypot(g.x-x,g.z-z)/16):0;
      const thud=g?.mode==='hunt'?Math.pow(Math.abs(Math.cos(g.steps*2.1)),14)*Math.max(0,1-Math.hypot(g.x-x,g.z-z)/11)*.3:0;
      shake=strong?Math.max(hurt*.55,quake,thud,player.landed&&now-player.landed<140?.35:0):0;
      if(!falling)over={x,z};
      if(falling){
        // Spin out through the clouds, then ride a bird back to the bank.
        const age=(now-player.fall)/1000,from=view.edge||over||{x,z};
        if(age<.95||!strong){
          eye.set(from.x,1-age*age*17,from.z);
          aim.set(from.x+dx,eye.y-.5-age*.7,from.z+dz);roll=strong?age*2.3:0;
        }else{
          const k=Math.min(1,(age-.95)/.55),e=1-(1-k)*(1-k);
          eye.set(-dx*7*(1-e),1.48+9*(1-e),-dz*7*(1-e));aim.set(dx*2,eye.y-1.6*(1-e),dz*2);roll=.12*Math.sin(age*9)*(1-e);
        }
      }else if(first){
        const sway=grounded?Math.min(1,speed/4.65)*(strong?1:.25):0;
        eye.set(x,1.48+height-dip*(strong?1:.4)+Math.abs(Math.sin(gait))*.055*sway,z);
        aim.set(x+dx,eye.y+Math.tan(view.pitch),z+dz);
        const strafe=((player.dx||0)*Math.cos(yaw)+(player.dz||0)*Math.sin(yaw))/4.65;
        roll+=((strong?-strafe*.022+.10*hurt:0)-roll)*Math.min(1,dt*9);
        // Hands
        hands.visible=!view.back;
        const swing=(now-player.swing)/340,punch=swing>=0&&swing<1?Math.sin(Math.PI*Math.sqrt(swing)):0;
        const wind=player.charge>now-3000?Math.min(1,(now-player.charge)/450):0;
        const air=wasUp?.05:0,s1=Math.sin(gait)*.022*sway,s2=Math.abs(Math.cos(gait))*.02*sway;
        fur.color.setHex(furs[player.av]||0xe0a878);
        right.position.set(.36-.26*punch+.05*wind+s1,-.33+.17*punch-.03*wind-s2+air-dip*.3,-.52-.42*punch+.2*wind);
        right.rotation.set(.28-.2*punch,.22+.3*punch,-.12-.7*punch+(wind===1?.03*Math.sin(t*60):0));
        gauntlet.material.opacity=wind*.9;
        const load=carry(pouch,player.bag),big=Math.min(.24,load*.62);
        left0.position.set(load?-.50+s1*1.5:-.36+s1,(load?-.37+big*.95:-.35)-s2+air-dip*.3,load?-.62:-.52);left0.rotation.set(load?.5:.32,load?-.62:-.22,load?.35:.12);
        pouch.scale.setScalar(Math.max(.001,big));
        // Swing late behind the hand, like real weight.
        look+=((strafe*.12)-look)*Math.min(1,dt*5);
        pouch.position.set(-.47+s1*1.8,-.38-s2*1.6+air*.5,-.66);pouch.rotation.set(.08+.05*Math.sin(gait*.5)*sway,.4,look+s1*2.4);
        ownHat.visible=!!player.crown;ownHat.position.set(.02+s1,-.30-s2+air,-.62);ownHat.rotation.set(.35,t*.6,0);
        if(player.crown){right.position.set(.17+s1,-.35-s2,-.56);left0.position.set(-.14+s1,-.35-s2,-.56)}
      }else{
        const pitch=Math.min(-.07,view.pitch-.17);
        const back=4.6*Math.cos(pitch);
        eye.set(x-dx*back,1.36+height*.63-4.6*Math.sin(pitch),z-dz*back);
        aim.set(x,1.36+height*.63,z);roll=0;
      }
      if(shake){
        eye.x+=Math.sin(t*71)*.055*shake;eye.y+=Math.sin(t*83)*.06*shake;aim.y+=Math.sin(t*67)*.02*shake;
      }
      const wide=first?72+(strong?(player.dash>now-240?9:0)+(player.boost>now?7:0)+(player.hook?8:0):0):59;
      fovNow+=(wide-fovNow)*Math.min(1,dt*10);camera.fov=fovNow;focus.set(x,0,z);
    }else if(run){
      // Aboard the airship, watch the last runners below.
      const d=docks[r.world?.dock||0],a=t*.09;
      aim.set(0,0,0);eye.set(d.x*1.35+Math.sin(a)*3,15,d.z*1.35+Math.cos(a)*3);focus.set(0,0,0);camera.fov=52;roll=0;
    }else{
      const dist=(people.length>8?8.6:people.length>2?7:6)*Math.max(1,1.92/camera.aspect);
      aim.set(-dist*.168*camera.aspect,1.25,0);eye.set(-dist*.168*camera.aspect+Math.sin(t*.16)*.3,people.length>4?4:people.length>2?2.7:2.1,dist+1.1);
      focus.set(0,0,0);camera.fov=people.length>2?55:42;roll=0;
    }
    camera.position.copy(eye);camera.lookAt(aim);if(roll)camera.rotateZ(roll);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    kit.update({t,dt,eye,aim:first||!playing?eye:aim,focus,left,tricks:r?.tricks,run});
    for(const a of actors.values()){
      if(a.label.hidden)continue;
      const at=a.pos.copy(a.root.position);at.y+=2.24+a.rig.position.y+(a.hat.visible?.45:0);at.project(camera);
      a.label.style.transform='translate(-50%,-100%) translate('+Math.round((at.x+1)*w/2)+'px,'+Math.round((1-at.y)*h/2)+'px)';
      a.label.style.visibility=falling||at.z>1||at.z< -1||a.root.position.distanceToSquared(eye)>625?'hidden':'';
    }
    const breaking=run&&left<62000&&left>21000?left:run&&left<=21000?'gone':'whole';
    if(breaking!==decked){
      decked=breaking;
      for(const {m,list} of decks){
        list.forEach((p,k)=>{
          const age=p.loose&&gap(p.i,left)?(60000-p.i*12000-left)/1000:0;
          // A second of shivering warns before each bridge breaks.
          const warn=run&&p.loose&&age===0&&left<61500-p.i*12000;
          pose.position.set(p.x,p.y-6*age*age+(warn?.03*Math.sin(t*50+k):0),p.z);
          pose.rotation.set(0,p.yaw,age*2.1);pose.scale.set(...(age<1.3?p.size:[0,0,0]));pose.updateMatrix();m.setMatrixAt(k,pose.matrix);
        });
        m.instanceMatrix.needsUpdate=true;
      }
    }
    traps.forEach(({mat,flame},i)=>{
      const set=r?.flare?.[i]>now-2200,on=run&&(trap(i,left)||set),soon=run&&trap(i,left-600);
      mat.color.setHex(on?0xff4a24:soon?0xffa53b:0x5a4334);
      flame.visible=!!on;flame.scale.y=2.2+.5*Math.sin(t*23+i);flame.position.y=flame.scale.y/2;
    });
    core.visible=true;beacon.rotation.y=t*.6;beacon.position.y=6.5+.12*Math.sin(t*1.7);
    const pour=playing&&player.pour?Math.min(1,(now-player.pour)/vaultSimulation.POUR):0;
    counter.visible=pour>0;if(pour)counter.scale.setScalar(1.05-.85*pour);
    if(pour&&frame%4===0)burst(q.set(mine.root.position.x,.2,mine.root.position.z),t,light,2,.7);
    stars.rotation.y=t*.02;
    const loot=run?r.loot:people.length===1?[
      {x:-1.45,z:1.3,value:21},{x:1.42,z:1.5,value:65},{x:-1.04,z:1.65,value:11},{x:1.17,z:.8,value:25}
    ]:[];
    const active=run?jackpot(r.start,now):-1;
    let hats=0;
    crown.visible=royal.visible=shaft.visible=false;for(const m of spare)m.visible=false;
    const prize=(x,y,z,big)=>{
      const m=big?royal:hats===0?crown:spare[hats-1] ||= (()=>{const o=make.crown();scene.add(o);return o})();
      if(!big)hats++;
      m.visible=true;m.scale.setScalar(big?1.7:1.35);m.position.set(x,y,z);m.rotation.set(.12,t*1.4,0);
      shaft.visible=true;shaft.position.set(x,8,z);
    };
    jewels.begin();
    for(const [i,g] of loot.entries()){
      if(g.wait||run&&(Math.abs(g.x-focus.x)>27||Math.abs(g.z-focus.z)>27))continue;
      if(g.crown||g.garden!==undefined&&g.garden===active){prize(g.x,1.15+.1*Math.sin(t*2.4),g.z,g.royal);continue}
      const tier=g.value>=40?2:g.value>=20?1:0;
      let gy=.62+Math.max(0,floor(g,left,r?.tricks))+.1*Math.sin(t*3+i);
      if(g.hold>now){const k=(g.hold-now)/450;gy+=Math.sin(Math.min(1,k)*Math.PI)*1.2}
      jewels.put(g.x,gy,g.z,tier,t*1.8+i);
    }
    jewels.end();
    for(let i=0;i<4;i++){
      const c=r?.chests?.[i],m=chests[i] ||= (()=>{const o=make.chest();scene.add(o);return o})();
      m.visible=run?!c.wait:i<2;
      if(run)m.position.set(c.x,c.ids.length===2?1.1:0,c.z);
      else m.position.set((i===0?-1:1)*(people.length>1?2.6:1.53),.02,people.length>1?1:1.92);
      m.rotation.y=run?i*.8:i===0?.5:-.5;
    }
    pods.forEach((o,i)=>{const c=r?.world?.crates?.[i];o.visible=run&&!c?.wait;o.core.rotation.y=t;o.core.position.y=.85+.06*Math.sin(t*2+i)});
    const list=(pool,data,build,place)=>{for(let i=0;i<Math.max(pool.length,data.length);i++){const d=data[i],m=pool[i] ||= (()=>{const o=build();scene.add(o);return o})();m.visible=!!d;if(d)place(m,d)}};
    list(peels,run&&r.world?.peels||[],make.peel,(m,d)=>m.position.set(d.x,0,d.z));
    list(throws,run&&r.world?.toss||[],()=>make.crown(),(m,d)=>{m.position.set(d.x,d.y,d.z);m.rotation.set(t*9,t*5,0)});
    guard.update(g,now,t,dt);
    ship.update(run?r.world?.dock??-1:-1,left,t);
    // Garden tricks
    const spot=run?r.tricks?.indexOf(0):-1;
    for(let k=0;k<3;k++){
      let amount=0;
      if(spot>=0)for(const p of people)if(p.bounce>now-420&&vaultMap.distance(p,mushrooms[spot][k])<2.6)amount=Math.max(amount,Math.sin((now-p.bounce)/420*Math.PI*3)*(1-(now-p.bounce)/420));
      kit.bounce(spot,k,Math.max(-.6,amount));
    }
    const windy=run?r.tricks?.indexOf(1):-1,gust=windy>=0?vaultMap.wind(left):null;
    streaks.forEach((m,i)=>{
      m.visible=!!gust;if(!gust)return;
      const l=Math.hypot(gust.x,gust.z)||1,ux=gust.x/l,uz=gust.z/l,s=((t*9+i*3.1)%15)-7.5,w0=((i*37%22)/22-.5)*12;
      const gx=gardens[windy].x+ux*s-uz*w0,gz=gardens[windy].z+uz*s+ux*w0;
      m.position.set(gx,.4+(i%6)*.38,gz);m.rotation.y=-Math.atan2(uz,ux);m.scale.x=1.1+.5*l;m.material.opacity=.5*Math.min(1,l/1.4)*(1-Math.abs(s)/7.5);
    });
    for(const m of sparks)if(m.visible){
      const a=m.userData;
      m.position.x+=a.x*dt;m.position.z+=a.z*dt;m.position.y+=a.vy*dt;
      a.vy-=13*dt;m.rotation.z+=dt*9;
      if(t-a.time>.6)m.visible=false;
    }
    phase=r?.phase;
    // Half-rate shadows are indistinguishable at this scale. On phones the
    // scenery's shadows are kept and only redrawn after a few steps.
    if(kit.sun.castShadow){
      if(level.tier===2?frame%2===0:shadowAt.distanceToSquared(focus)>12||frame%240===0){renderer.shadowMap.needsUpdate=true;shadowAt.copy(focus);kit.follow(focus)}
    }
    frame++;
    // A few frames of stillness make a landed punch feel solid.
    if(playing&&strong&&player.landed&&now-player.landed>30&&now-player.landed<100)return;
    renderer.render(scene,camera);
    canvas.dataset.calls=renderer.info.render.calls;canvas.dataset.triangles=renderer.info.render.triangles;
  }
  // Prepare every material and texture now, not when it first comes into view.
  scene.traverse(o=>{for(const key of ['map','normalMap'])if(o.material?.[key]?.image)renderer.initTexture(o.material[key])});
  renderer.compileAsync(scene,camera).catch(()=>{}).finally(()=>requestAnimationFrame(draw));
}
