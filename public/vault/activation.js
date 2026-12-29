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
  return {
    begin(p,now,quiet){
      for(const m of layers)m.count=0;
      if(!p||quiet)return;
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
