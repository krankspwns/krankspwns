import * as T from '/vendor/three-0.170.0.module.min.js';

const ease=T.MathUtils.smoothstep;
// A single shaded plane for the deep, spinning interior. Its outer bands
// fade to transparent, so we don't need a screen capture or bloom pass.
export function vortex(){
  return new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:{value:0},flux:{value:0}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float clock,flux;
      void main(){
        float a=atan(p.y,p.x+.0001),r=length(p);
        float w=a+clock*1.7;
        float radius=r+.017*sin(7.*w+8.*r)+.009*sin(13.*a-clock*6.);
        float d=abs(radius-.57);
        float spiral=sin(5.*w+23.*r+sin(3.*a-clock*3.));
        float threads=pow(.5+.5*cos(11.*w+46.*radius+spiral),5.);
        float band=.5+.5*sin(3.*a+clock*4.+radius*16.);
        vec3 violet=vec3(.48,.055,1.);
        vec3 ice=vec3(.12,.97,1.);
        vec3 c=vec3(.027,.011,.095);
        c+=violet*(.24+threads*.47+band*.38)*smoothstep(.13,.58,radius);
        c+=mix(violet,ice,band)*(.6+threads)*exp(-10.*d);
        c+=vec3(.9,.82,1.)*(1.+flux)*exp(-52.*d);
        c+=ice*pow(max(0.,spiral),9.)*smoothstep(.23,.52,radius)*.42;
        // A slit of light echoes the Guardian's pupil.
        float slit=abs(p.x)+p.y*p.y*.85;
        c+=mix(violet,ice,flux)*exp(-slit*21.)*(.52+flux);
        c+=vec3(.8,1.,1.)*exp(-slit*68.)*flux;
        gl_FragColor=vec4(c,1.-smoothstep(.59,.95,radius-.04*spiral));
      }`
  }));
}

export function riftEffect(root,gentle){
  const group=new T.Group(),portal=vortex();
  group.name='Rift';root.add(group);group.add(portal);
  const piece=new T.Object3D(),color=new T.Color(),p=new T.Vector3();
  function pool(geo,material,count){
    const m=new T.InstancedMesh(geo,material,count);
    m.frustumCulled=false;group.add(m);return m;
  }
  const luminous=new T.MeshBasicMaterial({toneMapped:false});
  const shards=pool(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({
    flatShading:true,metalness:.33,roughness:.28,emissive:0x3a0379
  }),15);
  const edges=pool(shards.geometry,luminous,15);
  const splinters=pool(shards.geometry,luminous,gentle?22:64);
  const lines=pool(new T.BoxGeometry(),luminous,96);
  const palette=[0x902bff,0x5431db,0xb286ff,0x4674ff];
  for(let i=0;i<shards.count;i++){
    shards.setColorAt(i,color.setHex(palette[i%4]));
    edges.setColorAt(i,color.setHex(i%2?0x7affff:0xffa2ff));
  }
  for(let i=0;i<splinters.count;i++)splinters.setColorAt(i,color.setHex([0x42fdff,0xf8feff,0xcd68ff][i%3]));
  for(let i=0;i<96;i++)lines.setColorAt(i,color.setHex(i%2?0x92fcff:0xeebaff));

  // Two ribbons of forked lightning, fixed to the gauntlets while charging.

  const anchor=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3(),delta=new T.Vector3(),unit=new T.Vector3(1,0,0);
  function segment(index,width){
    delta.subVectors(to,from);
    piece.position.lerpVectors(from,to,.5);
    piece.scale.set(delta.length()+width,width,width);
    piece.quaternion.setFromUnitVectors(unit,delta.normalize());
    piece.updateMatrix();lines.setMatrixAt(index,piece.matrix);
    from.copy(to);
  }

  return (frame,tips)=>{
    group.visible=frame?.name==='rift';
    if(!group.visible)return;
    const {t,hit,charge}=frame;
    const spin=t*(gentle?.32:1);
    const open=ease(t,-1.12,-.21)*(1-ease(t,.32,.92));
    const flux=ease(t,-.53,.02)*(1-ease(t,.08,.7));
    portal.visible=open>0;
    portal.position.set(.04,3.08,-.23);
    portal.scale.set((2.59+.69*flux)*open*open,4.36*open,1);
    portal.rotation.z=.13*open;
    portal.material.uniforms.clock.value=spin;
    portal.material.uniforms.flux.value=flux;
    // A crack advances along the deck. Each fork arrives at the victim on hit.
    const travel=ease(t,-.035,frame.skill.hit);
    let n=0;
    for(let side=0;side<2;side++){
      const s=side?1:-1,tip=tips[side];

      from.copy(tip);
      const discharge=ease(t,-.12,.14);
      from.lerp(p.set(.04,3.08,.5),discharge);
      anchor.copy(from);
      p.set(.04+s*1.22*open,3.08+s*1.03,.45);
      const x=p.x*(1-discharge)-4.05*discharge;
      const y=p.y*(1-discharge)+(.44+s*.27)*discharge;
      for(let j=1;j<=22;j++){
        const u=j/22,noise=j===22?0:(gentle?.045:.18)*open;
        to.set(anchor.x+(x-anchor.x)*u+noise*Math.cos(j*75+spin*23),
          anchor.y+(y-anchor.y)*u+noise*Math.sin(j*93+spin*29+s),anchor.z+(1-anchor.z)*u);
        segment(n++,.046*open);
      }
      from.set(2.54,.16,.68);
      for(let j=1;j<=24;j++){
        const u=j/24,spread=Math.sin(u*Math.PI);
        const fissure=.43*Math.sin(j*16.6)+.21*Math.cos(j*4.7);
        const branch=(.47+.35*Math.sin(j*1.31+side))*s;
        to.set(2.54-7.04*u*travel,.16,.68+spread*(fissure+branch)*travel);
        segment(n++,.065*travel*(1-ease(hit,.53,1.28)));
      }
    }
    lines.count=n;lines.instanceMatrix.needsUpdate=true;

    // The smaller teeth lead into a much taller fan under Golden.
    const breakUp=ease(hit,.39,.76);
    for(let i=0;i<15;i++){
      const fan=i>=8,side=i%2?1:-1,u=fan?(i-11)/3:i/8;
      const age=fan?hit:t-u*frame.skill.hit;
      const height=ease(age,0,fan?.15:.09)*(1-ease(age,fan?.38:.19,fan?.7:.52));
      const h=height*(fan?2.22-.86*Math.abs(u):.45+.64*u);
      const angle=fan?-u*.86:.44;
      const x=fan?-4.38+u*.9:2.34-6.21*u;
      const z=fan?-.35+Math.abs(u)*1.54:.82+.58*side;
      piece.position.set(x-Math.sin(angle)*h,h*Math.cos(angle)+.07,z);
      piece.rotation.set(0,i*.55,angle,'ZXY');
      piece.scale.set((fan?.54:.34)*height,h,.44*height);
      piece.updateMatrix();shards.setMatrixAt(i,piece.matrix);
      piece.position.z+=.32*height;
      piece.scale.set(.044*height,h*.78,.05*height);
      piece.updateMatrix();edges.setMatrixAt(i,piece.matrix);
    }
    shards.instanceMatrix.needsUpdate=edges.instanceMatrix.needsUpdate=true;
    // Debris is drawn into the vortex. The implosion throws it back out.
    for(let i=0;i<splinters.count;i++){
      const a=i*2.4,orbit=a+spin*(1.8+i%3*.31);
      const radius=(2.74+.56*Math.sin(i*8+spin*4))*(1-flux*.55);
      const speed=gentle?.58:1;
      const flight=Math.max(0,hit-.33)*speed;
      piece.position.set(radius*.85*Math.cos(orbit),3.1+radius*Math.sin(orbit),.27*Math.sin(a));
      const eject=1.3+.98*Math.sin(i*17.4);
      const radiusOut=eject*(1+flight*2.3);
      const lift=.38+Math.abs(Math.sin(a))*(1.2+eject)+flight*(3.1+eject)-7*flight*flight;
      piece.position.lerp(p.set(-4.38+Math.cos(a)*radiusOut,
        Math.max(.1,lift),Math.sin(i*13)*(1+flight*2)),travel);
      piece.rotation.set(0,0,orbit+breakUp*i);
      const size=charge*(1-ease(hit,.69,1.31))*(.041+.028*(i%3)+.064*breakUp);
      piece.scale.set(size*.61,size*(2+i%3),size*.55);
      piece.updateMatrix();splinters.setMatrixAt(i,piece.matrix);
    }
    splinters.instanceMatrix.needsUpdate=true;
  };
}
