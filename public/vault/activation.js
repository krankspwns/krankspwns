import * as T from '/vendor/three-0.170.0.module.min.js';

const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b),tau=2*Math.PI;
const cyan=0x20eaff,rose=0xff3983,white=0xeeffff;

// All effects follow the simulation clock. One shared set of shards covers
// the hand, the two magnetic poles and incoming jewel trails.
export function activations(camera,scene){
  const pose=new T.Object3D(),tone=new T.Color();
  function batch(parent,geometry,count,metal=false){
    const mat=metal?new T.MeshStandardMaterial({metalness:.48,roughness:.28}):
      new T.MeshBasicMaterial({toneMapped:false});
    const m=new T.InstancedMesh(geometry,mat,count);
    m.frustumCulled=false;m.visible=false;m.count=0;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(m);
    return m;
  }
  const shards=batch(camera,new T.OctahedronGeometry(1),144);
  const trails=batch(scene,shards.geometry,192);
  const plate=new T.Shape();
  plate.moveTo(-.48,-1);plate.lineTo(.48,-1);plate.lineTo(.99,.56);
  plate.lineTo(.62,.92);plate.lineTo(-.62,.92);plate.lineTo(-.99,.56);plate.closePath();
  const blades=batch(camera,new T.ExtrudeGeometry(plate,{depth:.12,bevelThickness:.045,bevelSize:.04,bevelSegments:2}),8,true);
  const trim=batch(camera,new T.BoxGeometry(1,1,1),24);
  const inlay=batch(camera,new T.TorusGeometry(1,.029,5,48),10);
  const layers=[shards,trails,blades,inlay,trim];
  function add(m,color,x,y,z,w,h,d,a=0,b=0,c=0){
    if(m.count>=m.instanceMatrix.count)return;
    pose.position.set(x,y,z);pose.rotation.set(a,b,c,'ZXY');
    pose.scale.set(w,h,d);pose.updateMatrix();
    m.setMatrixAt(m.count,pose.matrix);m.setColorAt(m.count++,tone.setHex(color));
  }
  function iris(age){
    const open=ease(95,395,age),release=ease(320,660,age);
    const size=ease(55,160,age)*(1-release);
    if(!size)return;
    const r=.061+open*.103+release*.55;
    for(let i=0;i<8;i++){
      const a=i*tau/8+.6*open,tilt=1.36*(1-open)+release;
      const x=Math.sin(a)*r,y=-.035+Math.cos(a)*r,z=-.59+release*.38;
      add(blades,i%2?0x326ac4:0x85cdff,x,y,z,.078*size,.089*size,.076*size,tilt,0,-a);
      for(let j=0;j<3;j++){
        const offset=(j-1)*.035*size;
        const dr=offset*Math.cos(tilt)-.015*size*Math.sin(tilt);
        add(trim,j===2?0xffc454:j===1?white:cyan,x+Math.sin(a)*dr,y+Math.cos(a)*dr,
          z+offset*Math.sin(tilt)+.015*size*Math.cos(tilt),(.06+j*.022)*size,.012*size,.006*size,tilt,0,-a);
      }
    }
    for(let i=0;i<2;i++){
      const radius=.045+open*(.055+.033*i)+release*.44;
      add(inlay,i?cyan:white,0,-.035,-.55,radius,radius,.053*size,0,0,0);
    }
  }
  function inhale(age){
    for(let i=0;i<96;i++){
      const side=i%2?1:-1,f=(age-150-i*2.65)/515;
      if(f<=0||f>=1)continue;
      const a=i*2.4+f*4.6,k=Math.sin(Math.PI*f),u=f*f;
      const radius=.029+.105*k*(.4+i%7/8);
      const x=(1-u)*(.026+side*(.092+.106*k)+radius*Math.cos(a));
      const y=(-.025+radius*Math.sin(a)+.10*k)*(1-u)-.044*u;
      const z=-.58+.495*u+.048*Math.cos(i*7);
      const w=(.0035+.003*(i%5)/4)*Math.sqrt(k);
      add(shards,i%5===0?white:side>0?rose:cyan,x,y,z,w,w,w*(1+3*u),0,-side*.5*f,a);
    }
  }
  function field(t){
    const slope=Math.tan(camera.fov*Math.PI/360);
    for(let i=0;i<40;i++){
      const f=(i*.618+t*.95)%1,side=i%2?1:-1;
      const z=.54-.38*f,y=Math.sin(i*8.25+f*1.6)*.83;
      const x=side*(.98-.21*Math.sin(f*Math.PI)+.032*Math.sin(i));
      const w=.004*z*Math.sin(f*Math.PI);
      add(shards,i%7===0?white:side>0?rose:cyan,x*z*slope*camera.aspect,y*z*slope,-z,w,w,w*12,.15*y,-side*.26);
    }
  }
  // A muzzle pulse stays in camera space while the server projectile travels
  // in world space. Its tail fades before the projectile reaches its target.
  function pulse(x,y,age,color,span,reach,spread){
    const k=age/span;
    if(k<0||k>=1)return;
    const fade=Math.sin(Math.PI*k),r=.025+spread*k;
    for(let i=0;i<2;i++){
      const size=r*(1-i*.24);
      add(inlay,i?white:color,x*(1-k*.65),y*(1-k*.65),-.57-k*reach,size,size,fade*.14);
    }
    for(let i=0;i<21;i++){
      const a=i*2.4,dist=r*(.65+i%6*.12),w=.008*fade;
      add(shards,i%4?color:white,x*(1-k*.65)+Math.cos(a)*dist,y*(1-k*.65)+Math.sin(a)*dist,
        -.56-k*reach*(.44+i%8*.08),w,w*3,w*4,0,0,a-1.57);
    }
  }
  function rush(t,strength,color){
    const height=Math.tan(camera.fov*Math.PI/360);
    for(let i=0;i<30;i++){
      const f=(t*2.3+i*.618)%1,side=i%2?1:-1;
      const z=.94-.73*f,w=.004*z*strength*Math.sin(f*Math.PI);
      const x=(.55+.52*f)*side*height*camera.aspect,y=Math.sin(i*4.4)*height;
      add(shards,i%3?color:white,x*z,y*z,-z,w,w,z*.092,Math.atan(y),-side*.29);
    }
  }
  function charge(p,now){
    const fire=p.rushDue||p.throwAt;
    const hammer=!!p.rushDue;
    const power=ease(0,850,now-fire+vaultSimulation.CHARGE_MS);
    const color=hammer?0xffa122:0x59fcff;
    const x=hammer?.36:.31,y=hammer?-.09:.14;
    for(let i=0;i<36;i++){
      const f=(now*.0021+i*.618)%1,a=i*2.4+f*2;
      const r=(1-f)*.33+.034,w=.007*Math.sin(Math.PI*f)*power;
      add(shards,i%4?color:white,x+Math.cos(a)*r,y+Math.sin(a)*r,-.5-.32*(1-f),w,w*3,w,a,0,a-1.57);
    }
    for(let i=0;i<3;i++){
      const f=(now*.0015+i/3)%1,r=.092*(1-f)+.034;
      add(inlay,color,x,y,-.49-f*.18,r,r,.044*power,0,-.4,0);
    }
  }
  function signal(p,now){
    const age=now-p.used;
    if(p.rushDue||p.throwAt)charge(p,now);
    if(p.rushAt){
      rush(now*.001,1,0xffa022);
      pulse(.26,-.08,now-p.rushAt,0xffb629,330,1.35,.48);
    }
    if(p.rocketUntil>now)rush(now*.001,ease(0,220,now-p.launch),0xffb343);
    if(p.hook)rush(now*.001,.66,cyan);
    if(!(age>=0&&age<900))return;
    switch(p.usedKind){
      case 'net':pulse(.21,-.10,age,0x53ffb3,290,1.2,.34);break;
      case 'hook':pulse(.18,-.12,age,cyan,245,1.45,.19);break;
      case 'spear':pulse(.14,.06,age,cyan,260,1.8,.27);break;
      case 'rocket':pulse(.04,-.28,age,0xffb123,340,.52,.33);break;
      case 'mine':pulse(.13,-.19,age,0xff5234,355,.92,.2);break;
      case 'medkit':{
        for(let i=0;i<12;i++){
          const f=(age-i*29)/530;
          if(f<0||f>=1)continue;
          const x=.06+Math.sin(i*2.4)*.21,y=-.24+.26*f,z=-.55-f*.44;
          const k=.014*Math.sin(Math.PI*f);
          add(trim,0x54ffc2,x,y,z,k*2.8,k,k);
          add(trim,0x54ffc2,x,y,z,k,k*2.8,k);
        }
        break;
      }
      case 'bomb':{
        const f=age/310;
        if(f>1)break;
        for(let i=0;i<26;i++){
          const a=i*2.4,k=.009*Math.sin(f*Math.PI);
          add(shards,i%2?0xff6724:0xffe759,.19*(1-f)+.16*f*Math.cos(a),-.13+.32*f+.12*f*Math.sin(a),
            -.54-f*(.46+i%6*.13),k,k*2,k*3,0,a,a);
        }
      }
    }
  }
  return {
    begin(p,now,quiet){
      for(const m of layers)m.count=0;
      if(!p||quiet)return;
      signal(p,now);
      const shieldAge=now-p.shield+vaultSimulation.SHIELD_MS;
      if(p.shield>now&&shieldAge<660)iris(shieldAge);
      const age=now-p.magnet+7000;
      if(p.magnet>now){
        if(age<930)inhale(age);
        if(age>460)field(now*.001);
      }
    },
    trail(x,y,z,dx,dy,dz,f,i){
      for(let j=1;j<=7;j++){
        const u=j*.022,k=(1-j/8)*.046*Math.sin(f*Math.PI);
        add(trails,j<3?white:i%2?rose:cyan,x+dx*u,y+dy*u,z+dz*u,k,k,k,0,0,j);
      }
    },
    end(){
      for(const m of layers){
        m.visible=m.count>0;
        if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
      }
    }
  };
}

// Follow-through uses the existing launch, wind-up and grapple timestamps.
// Never postpone an input until an animation has ended.
export function itemPose(right,left,p,now,kind){
  const age=now-p.used;
  if(p.rushDue||p.rushAt){
    const brace=p.rushAt?1:ease(0,670,now-p.charge);
    const drive=p.rushAt?ease(0,110,now-p.rushAt):0;
    right.position.x-=.055*brace+.155*drive;
    right.position.y+=.06*brace-.063*drive;
    right.position.z+=.09*brace-.32*drive;
    right.rotation.x+=.32*brace-.6*drive;
    left.position.x+=.19*brace;
    left.position.y+=.08*brace;
    left.position.z-=.14*brace+.13*drive;
    left.pose('grip');
    return;
  }
  if(p.rocketUntil>now){
    const launch=ease(0,225,now-p.launch);
    right.position.x-=.08*launch;left.position.x+=.08*launch;
    right.position.y-=.02*launch;left.position.y-=.02*launch;
    right.position.z-=.13*launch;left.position.z-=.13*launch;
    left.pose('grip');right.pose('grip');
    return;
  }
  if(!(age>=0)||age>520&&!p.hook||p.swing>p.used||p.charge>p.used)return;
  const send=ease(0,105,age)*(1-ease(155,495,age));
  const recoil=ease(0,64,age)*(1-ease(65,320,age));
  switch(p.usedKind){
    case 'hook':{
      const pull=p.hook?ease(0,135,age):send;
      right.position.z+=.075*recoil-.19*pull;
      right.position.x-=.11*pull;right.position.y+=.085*pull;
      right.rotation.x+=.32*recoil;
      left.position.z-=.22*pull;left.position.x+=.24*pull;left.position.y+=.09*pull;
      if(pull>.4)left.pose('grip');
      break;
    }
    case 'net':
      right.position.x-=.12*send;right.position.z+=.06*recoil-.115*send;
      right.rotation.x+=.16*recoil;right.rotation.z-=.12*recoil;
      left.position.z-=.19*send;left.position.x+=.30*send;left.position.y+=.08*send;
      if(send>.4)left.pose('grip');
      break;
    case 'medkit':
      left.position.x+=.17*send;left.position.y+=.09*send;left.position.z-=.26*send;
      right.position.x-=.11*send;right.position.y+=.06*send;right.position.z-=.30*send;
      if(!kind&&send>.1){left.pose('open');right.pose('open')}
      break;
    case 'mine':
      right.position.x-=.205*send;right.position.y+=.056*send;
      right.position.z-=.25*send;right.rotation.z-=.92*send;
      left.position.x-=.07*send;
      if(!kind&&send>.1)right.pose('open');
      break;
    case 'bomb':
      right.position.x-=.21*send;right.position.y+=.19*recoil+.07*send;
      right.rotation.x-=.86*send;right.rotation.z-=.62*send;
      left.position.z+=.07*send;left.rotation.z+=.24*send;
      if(!kind&&send>.1)right.pose('open');
  }
}
