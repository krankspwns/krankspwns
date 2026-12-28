// Position every effect from the locked cast and its impact time. Remote
// players can join halfway through a strike without replaying its wind-up.
import * as T from '/vendor/three-0.170.0.module.min.js';
import {vortex} from './rift.js';

const pi=Math.PI,smooth=T.MathUtils.smoothstep;
// The rig and the ray share a world-space focus. The opening flash
// clears the Guardian's body before the sweep reaches playable ground.
export function beamFocus(g,t,end){
  const lane=vaultSimulation.castLane(g);
  if(!lane)return false;
  const reach=Math.max(vaultSimulation.beamFront(lane,t*1000),(g.x-lane.x)*lane.dx+(g.z-lane.z)*lane.dz+1.82);
  end.set(lane.x+reach*lane.dx,0,lane.z+reach*lane.dz);
  end.y=vaultMap.floor(end)+.12+smooth(t,0,.42)*4.5;
  return true;
}
const vertex=`
 varying vec2 v;
 void main(){
   v=uv;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const palette=`
 varying vec2 v;
 uniform vec3 tint,hot;
 uniform float clock,opacity;
 float stroke(float d,float w){return 1.-smoothstep(w,w+max(.002,fwidth(d)),abs(d));}
`;
// Broken concentric rings and converging runes. Used at the launch socket
// and on the ground, independent of the game's hit warning.
const iris=`
 void main(){
   vec2 p=v*2.-1.;
   float r=length(p),a=atan(p.y,p.x+.00001);
   float u=a-clock*2.;
   float arcs=stroke(r-.82,.024)*smoothstep(-.45,.1,cos(3.*u));
   float rim=stroke(r-.93,.008)+stroke(r-.58,.012);
   float teeth=stroke(fract((a+clock)*3.81972)-.5,.075)*step(.63,r)*step(r,.76);
   float star=stroke(abs(fract(u*.95493)-.5)*.45+abs(r-.52)-.17,.018);
   float glow=exp(-10.*abs(r-.72));
   float energy=arcs+teeth+rim+star;
   gl_FragColor=vec4(mix(tint,hot,min(1.,energy)),opacity*min(1.,energy+glow*.52));
 }`;
// Angular coordinates on an actual tube keep the outer currents visible
// when looking along a beam or past a moving gauntlet.
const jet=`
 uniform float flame;
 void main(){
   float h=v.y,a=v.x*6.283185;
   float b=a*3.+h*14.-clock*16.;
   float striation=sin(11.*a+5.*h-clock*17.)*.28;
   float thread=pow(.5+.5*cos(b+striation),8.);
   float bolt=stroke(sin(2.*a-h*7.+clock*8.+striation),.064);
   float streak=pow(.5+.5*sin(17.*a+sin(h*8.-clock*12.)),5.);
   float k=thread+bolt+streak*.45;
   float m=mix(.19+.81*k,smoothstep(.0,.87,h+.17*streak)*(.56+k),flame);
   gl_FragColor=vec4(mix(tint,hot,min(1.,k)),opacity*min(1.,m));
 }`;
const crescent=`
 void main(){
   vec2 p=v*2.-1.;
   float h=1.-p.x*p.x;
   float d=abs(p.y+.35*h);
   float slash=exp(-d*17./max(.05,h)),glow=exp(-d*4.);
   float cuts=stroke(d-.16*h,.01);
   gl_FragColor=vec4(mix(tint,hot,min(1.,slash*3.+cuts)),opacity*smoothstep(0.,.22,h)*min(1.,slash*2.+cuts*.85+glow*.65));
 }`;

// A pointed hexagonal prism with an asymmetric chisel cut, luminous
// edges and an internal colour gradient. Batch the entire cluster.
function prisms(count,blade=false){
  const points=[],colors=[];
  function corner(i,row){
    const angle=i*pi/3;
    if(blade){
      const radius=row===1?1:0;
      return [radius*Math.cos(angle),row===2?1:row===1?.28:0,radius*Math.sin(angle)*.56];
    }
    const r=row===2?0:row===1?1:.7;
    return [r*Math.cos(angle),row===2?1:row===1?.69+.09*Math.cos(angle):0,r*Math.sin(angle)];
  }
  for(let i=0;i<6;i++){
    const a=corner(i,0),b=corner(i+1,0),c=corner(i,1),d=corner(i+1,1);
    points.push(...a,...c,...b,...b,...c,...d,...c,...corner(i,2),...d);
    const edge=[0x6825f9,0x48eaff,0x9f6eff,0x4417b0,0xce7eff,0x7841e9][i];
    for(const color of [0x270956,edge,0x3f13a1,0x3f13a1,edge,edge,edge,0xf3ffff,0x74eaff])
      colors.push(...new T.Color(color).toArray());
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}),count);
  mesh.frustumCulled=false;
  return mesh;
}

export function guardianStrikes(root,make,dark,limited){
  const tint=dark?0x762bff:0xff5208,hot=dark?0x85ffff:0xfff39a;
  const plane=new T.PlaneGeometry(2,2),timer={value:0},up=new T.Vector3(0,1,0);
  const tmp=new T.Object3D(),start=new T.Vector3(),end=new T.Vector3(),dir=new T.Vector3();
  const head=new T.Vector3(),tail=new T.Vector3(),normal=new T.Vector3(0,0,1);
  const cross=new T.Vector3(),orient=new T.Quaternion();
  function layer(shader,geometry=plane){
    const m=new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms:{clock:timer,opacity:{value:1},flame:{value:dark?0:1},
        tint:{value:new T.Color(tint)},hot:{value:new T.Color(hot)}},
      vertexShader:vertex,fragmentShader:palette+shader,transparent:true,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true
    }));
    root.add(m);return m;
  }
  function show(m,p,r,opacity){
    m.visible=r>.001&&opacity>.001;
    m.position.copy(p);m.scale.setScalar(r);
    m.material.uniforms.opacity.value=opacity;
  }
  const seal=layer(iris),shock=layer(iris);
  const flares=[make.glow(root,tint,3),make.glow(root,hot,3)];
  const pipes=Array.from({length:dark?1:2},()=>({
    shell:layer(jet,new T.CylinderGeometry(1,dark?1:.08,1,28,1,true)),
    core:make.add(root,make.drum(1,dark?1:.04,1,16),make.lit(dark?0xe2ffff:0xfff1a5))
  }));
  const segment=new T.Vector3();
  function stream(i,from,to,r,opacity){
    const {shell,core}=pipes[i];
    const length=segment.subVectors(to,from).length();
    if(length<.01||r<.001)return;
    shell.visible=core.visible=true;
    shell.position.lerpVectors(from,to,.5);
    shell.quaternion.setFromUnitVectors(up,segment.normalize());
    shell.scale.set(r,length,r);shell.material.uniforms.opacity.value=opacity;
    core.position.copy(shell.position);core.quaternion.copy(shell.quaternion);
    core.scale.set(.31*r,length,.31*r);
  }
  const gates=dark?[vortex(),vortex()]:[],cuts=dark?[layer(crescent),layer(crescent)]:[];
  for(const gate of gates){gate.material.side=T.DoubleSide;gate.material.forceSinglePass=true;root.add(gate)}
  const crystals=dark&&prisms(18),blades=dark&&prisms(9,true);
  if(dark)root.add(crystals,blades);
  // Keep the cut and portal surfaces legible even from beside the dash.
  for(const m of [...cuts,...gates]){
    m.onBeforeRender=(_r,_s,camera)=>{
      if(!m.userData.faceCamera)return;
      m.rotation.y=Math.atan2(camera.position.x-m.position.x,camera.position.z-m.position.z);
      m.updateMatrixWorld();
    };
  }
  function gateAt(i,p,size,flux){
    const m=gates[i];m.visible=size>.001;m.position.copy(p);m.scale.setScalar(size);
    m.material.uniforms.clock.value=timer.value*(i?-1:1);
    m.material.uniforms.flux.value=flux;
    return m;
  }
  let rocket,fist;
  function restore(){if(fist)fist.visible=true}
  function draw(model,g,t,clock,power,travel,gentle,bits){
    for(const child of root.children)child.visible=false;
    timer.value=clock;
    const name=g.skill,beam=name==='beam',rush=name==='rush',punch=name==='rocket';
    const blink=name==='blink',rain=name==='dimension';
    const zone=g.zones.at(-1),{x,z,r}=zone,y=vaultMap.floor(zone);
    const hit=Math.max(0,t),burst=smooth(t,-.055,.03)*(1-smooth(t,.07,.46));
    const fade=1-smooth(t,.24,.81);
    end.set(x,y+.12,z);
    const source=model.getObjectByName(beam?'Iris':'Fist -1');
    if(source)source.getWorldPosition(start);
    else start.copy(model.position).y+=2.6;
    if(!beam&&!rush){
      show(shock,end,r*(.34+.66*smooth(t,-.01,.31)),power);
      shock.rotation.set(-pi/2,0,-clock);
    }
    flares[1].visible=true;flares[1].position.copy(end);flares[1].position.y+=.67;
    flares[1].scale.setScalar((gentle?2:6)*burst);
    if(beam||punch){
      end.y=y+.93;
      if(beam)beamFocus(g,t,end);
      dir.subVectors(end,start).normalize();
      head.copy(start).addScaledVector(dir,.58);
      show(seal,head,power*(beam?1.33:1.52),power);
      seal.quaternion.setFromUnitVectors(normal,dir);
      flares[0].visible=true;flares[0].position.copy(head);flares[0].scale.setScalar(power*4.3);
      if(beam){
        const fire=smooth(t,-vaultSimulation.casts.beam.flight/1000-.065,-vaultSimulation.casts.beam.flight/1000);
        head.lerpVectors(start,end,fire);
        const contact=fire*(1-smooth(t,0,.12));
        show(shock,head,.94*power,contact);
        shock.rotation.set(-pi/2,0,-clock*4);
        flares[1].position.copy(head);flares[1].scale.setScalar((gentle?2:4)*contact);
        stream(0,start,head,(.56+.24*burst)*power,.93);
      }else if(source){
        if(!rocket){
          fist=source;rocket=fist.clone();
          // The live rig shares world matrices. Its detached copy must
          // recompute every child from its own moving parent instead.
          rocket.traverse(node=>{node.matrixWorldAutoUpdate=true});
          root.add(rocket);
        }
        const out=travel*(1-smooth(t,.065,.59));
        rocket.visible=out>.001;fist.visible=!rocket.visible;
        head.lerpVectors(start,end,out);
        head.y+=Math.sin(pi*out)*.86;
        rocket.position.copy(head);source.getWorldQuaternion(rocket.quaternion);
        // The glove is authored along local -Y. Turn the knuckles into
        // the flight path, then blend back to the socket on reattachment.
        cross.set(0,-1,0).applyQuaternion(rocket.quaternion);
        orient.setFromUnitVectors(cross,dir).multiply(rocket.quaternion);
        rocket.quaternion.slerp(orient,smooth(out,0,.45));
        rocket.position.addScaledVector(dir,-.54*out);
        source.getWorldScale(rocket.scale).multiplyScalar(1+.55*out);
        tail.lerpVectors(start,head,Math.max(0,1-4/Math.max(.1,head.distanceTo(start))));
        stream(0,tail,head,.89*out,power);
        flares[0].position.lerpVectors(tail,head,.76);
      }
    }else if(rush){
      // Align the pressure wave and twin exhausts with the locked lane.
      dir.set(Math.sin(g.angle),0,Math.cos(g.angle));
      cross.set(dir.z,0,-dir.x);
      start.set(g.x,vaultMap.floor(g)+1.68,g.z);
      head.copy(start).addScaledVector(dir,1.45);
      show(seal,head,r*power,power*.85);
      seal.quaternion.setFromUnitVectors(normal,dir);
      show(shock,start,r*power*(1.05+.12*travel),power*travel);
      shock.quaternion.copy(seal.quaternion);
      for(let i=0;i<2;i++){
        head.copy(start).addScaledVector(cross,i?1.17:-1.17);
        tail.copy(head).addScaledVector(dir,-(.85+4.2*travel)*power);
        stream(i,tail,head,.56*power,.92);
      }
    }else if(blink){
      for(const m of gates)m.userData.faceCamera=true;
      for(const m of cuts)m.userData.faceCamera=true;
      const path=g.travel||g;
      start.set(path.x,vaultMap.floor(path)+1.94,path.z);
      head.set(path.toX??x,y+1.94,path.toZ??z);
      const yaw=Math.atan2(head.x-start.x,head.z-start.z);
      const swap=smooth(t,-.49,-.31);
      gateAt(0,start,3.4*power*(1-smooth(t,-.32,.06)),power).rotation.set(0,yaw,clock,'YXZ');
      gateAt(1,head,3.3*swap*fade,power).rotation.set(0,yaw,-clock,'YXZ');
      // Two crossing cuts land a fraction apart around the same damage beat.
      for(let i=0;i<2;i++){
        const at=t+.09-i*.08,cut=cuts[i];
        end.y=y+1.28;
        show(cut,end,2.86*smooth(at,-.11,.12),1-smooth(at,.13,.48));
        cut.rotation.set(0,yaw,(i?-.58:.58)+.22*clock,'YXZ');
      }
    }else{
      const gems=rain?blades:crystals;
      gates[0].userData.faceCamera=false;
      const lift=rain?6.3:.16;
      head.set(x,y+lift,z);
      if(rain)gateAt(0,head,4.2*power,power).rotation.set(-1.07,clock*.43,0,'YXZ');
      show(seal,head,(rain?3.55:r*.93)*power,power);
      seal.rotation.set(rain?-1.07:-pi/2,rain?clock*.43:0,clock,'YXZ');
      gems.visible=true;gems.count=rain?9:limited?12:18;
      for(let i=0;i<gems.count;i++){
        const a=i*2.4,seed=(i*.347+i*i*.033)%1;
        const radius=rain?(i===0?0:r*.74):r*(.55+.32*seed);
        const u=rain?smooth(t,-.55+.22*seed,0):smooth(t,-.095+.09*seed,.11);
        const retract=1-smooth(t,.22+seed*.12,.72);
        // Leave shorter teeth on the launch side so the victim clears the crown.
        const opening=rain?0:smooth(Math.sin(a+g.angle),.32,.86);
        const h=(rain?(i?2.6:4.4):(1.6+2.3*seed)*(1-.77*opening))*retract;
        const w=(rain?.67:.28+.22*seed)*retract;
        tmp.position.set(x+radius*Math.cos(a),y,z+radius*Math.sin(a));
        if(rain){
          // Feed blades out of the rift tip first, never through its roof.
          const exposed=Math.min(h*power,6.32*u);
          tmp.position.y+=6.32*(1-u)+exposed;
          tmp.rotation.set(0,a+clock*.75,pi+(i?.19:0),'YXZ');
          tmp.scale.set(w*power,exposed,w*power);
        }else{
          tmp.rotation.set(0,-a,-.24,'YXZ');
          tmp.scale.set(w*u,h*u,w*u);
        }
        tmp.updateMatrix();gems.setMatrixAt(i,tmp.matrix);
      }
      gems.instanceMatrix.needsUpdate=true;
    }
    const total=bits.count;
    if(beam)orient.setFromUnitVectors(up,dir);
    for(let i=0;i<total;i++){
      const a=i*2.4,seed=(i*.371+i*i*.061)%1,u=(seed+clock*1.37+8)%1;
      const size=.1*power*Math.sin(pi*u);
      tmp.scale.set(size,size*2,size);tmp.rotation.set(0,a,0);
      if(beam){
        const b=u*2*pi+clock*6+(i%2)*pi,d=power*(1.2-.49*travel);
        tmp.position.set(d*Math.cos(b),u*start.distanceTo(head),d*Math.sin(b)).applyQuaternion(orient).add(start);
        tmp.quaternion.copy(orient);tmp.scale.y*=1+travel*2.7;
      }else if(rush){
        tmp.position.copy(start).addScaledVector(dir,-u*(1+4*travel)).addScaledVector(cross,(i%2?1:-1)*(1.16+seed*.54));
        tmp.position.y+=seed*3-1.45;
        tmp.rotation.set(pi/2,g.angle,0,'YXZ');tmp.scale.set(size*.54,size*(2+7*travel),size*.54);
      }else if(blink&&t<0){
        tmp.position.lerpVectors(start,head,u);
        tmp.position.y+=Math.sin(a+clock*7)*.91;
        tmp.position.x+=Math.cos(a)*.45;
      }else if(punch&&t<0){
        tmp.position.lerpVectors(start,head,u);
        tmp.position.y+=Math.sin(a+clock*6)*.74;
        tmp.position.x+=Math.cos(a+clock*6)*.74;
      }else{
        const d=r*(t<0?.85-.39*u:(.52+.47*seed)*(1-(1-Math.min(1,hit*2.8))**4));
        const height=t<0?(rain?6.3-u*2:u*1.25):Math.max(0,hit*(4+seed*9)-17*hit*hit);
        tmp.position.set(x+d*Math.cos(a),y+.19+height,z+d*Math.sin(a));
        tmp.rotation.set(0,-a,t<0?.25:-hit*4,'YXZ');
        tmp.scale.set(size,size*(rain?5:3),size);
      }
      tmp.updateMatrix();bits.setMatrixAt(i,tmp.matrix);
    }
    bits.instanceMatrix.needsUpdate=true;
  }
  return {draw,restore};
}
