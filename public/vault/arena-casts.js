// World-space effects. Every position comes from the frozen server zones;
// joining midway through a cast needs no local timers or particle history.
import * as T from '/vendor/three-0.170.0.module.min.js';
import {guardianPower} from './guardian-power.js';
import {vortex} from './rift.js';

const smooth=T.MathUtils.smoothstep,pi=Math.PI;
export function arenaCasts(scene,make,dark,limited){
  const group=new T.Group();
  group.name='Guardian cast';group.visible=false;scene.add(group);
  const {lit,add,glow}=make;
  const tint=dark?0x985aff:0xff790d,hot=dark?0x89ffff:0xfff39a;
  const classic=new T.Group(),special=new T.Group();
  group.add(classic,special);
  const powerCast=guardianPower(special,make,dark,limited);
  const halo=glow(classic,tint,4),spark=glow(classic,hot,2);
  const portal=dark?vortex():null;
  if(portal){portal.material.side=T.DoubleSide;classic.add(portal)}
  const ring=add(classic,new T.TorusGeometry(1,.047,6,40),lit(hot));
  const shell=add(classic,make.drum(1,1,1,12),lit(tint,{transparent:true,opacity:.36,depthWrite:false}));
  const core=add(classic,shell.geometry,lit(hot));
  const slash=dark?add(classic,new T.TorusGeometry(1,.046,6,36,pi*1.18),lit(hot)):null;
  const tmp=new T.Object3D(),axis=new T.Vector3(0,1,0);
  const start=new T.Vector3(),end=new T.Vector3(),delta=new T.Vector3();
  // Bake the facet highlights once, without a light per shard.
  const cut=new T.OctahedronGeometry(1),tones=[];
  for(let i=0;i<8;i++){
    const shade=[1,.54,.86,.45,.62,.97,.44,.78][i];
    for(let v=0;v<3;v++)tones.push(shade,shade,shade);
  }
  cut.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  // Reserve the last facets for the rotating sun seal and the iris discharge.
  // They share the existing shard draw and never replace the ground sparks.
  const shards=limited?24:48,rays=24;
  const bits=new T.InstancedMesh(cut,lit(0xffffff,{vertexColors:true}),shards+rays);
  bits.frustumCulled=false;group.add(bits);
  const color=new T.Color();
  for(let i=0;i<bits.count;i++)bits.setColorAt(i,color.setHex(i%3?tint:hot));
  let fist,rocket;
  return function draw(model,g,ms,gentle){
    group.visible=false;
    if(fist)fist.visible=true;
    if(!g?.kind||!g.zones?.length||!['wind','rest'].includes(g.mode))return;
    const t=(ms-(g.mode==='wind'?g.until:g.at))/1000;
    if(t>.9)return;
    group.visible=true;
    const name=g.skill,cast=vaultSimulation.casts[name],zone=g.zones.at(-1);
    const flight=cast.flight/1000||.25,travel=smooth(t,-flight,0);
    const build=smooth(t,-cast.wind/1000,-flight),fade=1-smooth(t,.02,.74);
    const power=build*fade,clock=gentle?t*.3:t;
    const x=zone.x,y=vaultMap.floor(zone),z=zone.z,r=zone.r;
    const beam=name==='beam',blink=name==='blink',rush=name==='rush';
    special.visible=dark?name==='gravity':name==='judgment'||name==='barrage'||name==='titan';
    classic.visible=!special.visible;
    if(special.visible){
      bits.count=gentle?Math.floor(shards/2):shards+rays;
      powerCast(model,g,t,clock,power,travel,gentle,bits);
      return;
    }
    const source=model.getObjectByName(beam?'Iris':'Fist -1');
    if(source)source.getWorldPosition(start);
    else start.copy(model.position).y+=2.6;
    end.set(x,y+.8,z);
    halo.position.copy(start);halo.scale.setScalar(2.9*power);
    spark.position.copy(end);spark.scale.setScalar(4*travel*fade);
    ring.position.set(x,y+.17,z);ring.rotation.set(-pi/2,0,clock*3);
    ring.scale.setScalar((.21+travel*r+Math.max(0,t)*2)*power);
    if(portal){
      portal.visible=name==='dimension'||blink;
      portal.position.set(x,y+(name==='dimension'?6.8:.2),z);
      portal.rotation.set(-pi/2,0,0);
      portal.scale.setScalar((name==='dimension'?5.6:2)*power);
      portal.material.uniforms.clock.value=clock;
      portal.material.uniforms.flux.value=power;
      slash.visible=blink;
      slash.position.set(x,y+1.32,z);
      slash.rotation.set(0,g.angle,clock*4+.62,'YXZ');
      slash.scale.set(2.6,1,1).multiplyScalar(smooth(t,-.12,.04)*fade);
    }
    if(rocket)rocket.visible=false;
    if(name==='rocket'&&source){
      if(!rocket){
        fist=source;rocket=fist.clone();classic.add(rocket);
      }
      const out=travel*(1-smooth(t,.03,.53));
      fist.visible=out===0;rocket.visible=!fist.visible;
      rocket.position.lerpVectors(start,end,out);
      source.getWorldQuaternion(rocket.quaternion);
      source.getWorldScale(rocket.scale).multiplyScalar(1+.45*out);
      end.copy(rocket.position);spark.position.copy(end);
    }
    if(beam){
      // Aim the charging rings before the beam has any length.
      delta.subVectors(end,start);
      if(delta.lengthSq()>.000001)core.quaternion.setFromUnitVectors(axis,delta.normalize());
      end.lerpVectors(start,end,travel);
    }
    if(rush){
      // A ring of short radial sparks at the leading edge of the shockwave.
      ring.scale.setScalar((.32+travel*r+Math.max(0,t)*3)*power);
    }
    core.visible=shell.visible=beam||name==='rocket';
    const length=delta.subVectors(end,start).length();
    if(core.visible){
      const width=(beam?.23:.11)*power;
      core.position.lerpVectors(start,end,.5);
      if(!beam&&length>.001)core.quaternion.setFromUnitVectors(axis,delta.normalize());
      core.scale.set(width,length,width);
      shell.position.copy(core.position);shell.quaternion.copy(core.quaternion);
      shell.scale.set(width*2.1,length,width*2.1);
    }
    bits.count=shards;
    if(!gentle&&beam){
      bits.count+=rays;
      for(let i=0;i<rays;i++){
        // Two staggered spirals gather at the eye, then run down the beam.
        const along=((i%12)/12+clock*1.65+4)%1;
        const angle=along*pi*2+clock*5+(i<12?0:pi);
        const radius=power*(.64+.28*(1-travel));
        tmp.position.set(Math.cos(angle)*radius,(along-.5)*length,Math.sin(angle)*radius);
        tmp.position.applyQuaternion(core.quaternion).add(core.position);
        tmp.quaternion.copy(core.quaternion);
        tmp.scale.set(.075,.12+length*.055,.075).multiplyScalar(power*Math.sin(pi*along));
        tmp.updateMatrix();bits.setMatrixAt(shards+i,tmp.matrix);
      }
    }
    for(let i=0;i<shards;i++){
      const a=i*2.4,cs=Math.cos(a),sn=Math.sin(a);
      const u=(i*.618+clock*1.25+10)%1;
      const size=.12*power*Math.sin(pi*u);
      tmp.scale.set(size,size*2,size);tmp.rotation.set(0,a,0);
      if(name==='crystal'){
        const k=smooth(t,-.15,.08)*(1-smooth(t,.27,.85)),h=(.7+i%5*.24)*k;
        tmp.position.set(x+cs*r*.8,y+h,z+sn*r*.8);
        tmp.rotation.set(0,-a,-.38,'YXZ');tmp.scale.set(.32*k,h,.32*k);
      }else if(name==='dimension'){
        const spot=g.zones[i%g.zones.length];
        const f=(t+flight-(i%8)*.083)/flight,k=smooth(f,0,.2)*(1-smooth(f,.99,1.24));
        const offset=2.9*((i%7)/7);
        tmp.position.set(spot.x+cs*offset,vaultMap.floor(spot)+.26+6.5*(1-smooth(f,0,1)),spot.z+sn*offset);
        tmp.scale.set(.16*k,.84*k,.16*k);
      }else if(rush){
        const d=u*4*travel,side=(i%2?1:-1)*1.24;
        tmp.position.set(g.x-d*Math.sin(g.angle)+side*Math.cos(g.angle),vaultMap.floor(g)+.35+i%7*.31,g.z-d*Math.cos(g.angle)-side*Math.sin(g.angle));
        tmp.rotation.set(pi/2,g.angle,0,'YXZ');tmp.scale.set(size,size*7,size);
      }else{
        const d=r*(t<0?1-u:2*t);
        tmp.position.set(x+d*cs,y+.24+(t<0?u:Math.max(0,t*(i%7+3)-10*t*t)),z+d*sn);
      }
      tmp.updateMatrix();bits.setMatrixAt(i,tmp.matrix);
    }
    bits.instanceMatrix.needsUpdate=true;
  };
}
