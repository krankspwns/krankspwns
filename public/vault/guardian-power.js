// All phases are functions of time relative to the authoritative impact.
// No frame history is needed when a player joins mid-cast.
import * as T from '/vendor/three-0.170.0.module.min.js';

const smooth=T.MathUtils.smoothstep,pi=Math.PI;
const common=`
  varying vec2 v;
  uniform float time,alpha,phase;
  float line(float x,float width){return 1.-smoothstep(width,width+max(fwidth(x),.002),abs(x));}
  float hash(float x){return fract(sin(x*121.27)*4375.6);}
  const vec3 gold=vec3(1.,.42,.035),sun=vec3(1.,.97,.69);
`;

// Radial cracks branch along irregular seams. The leading rim never travels
// beyond the server radius, even as the inner glow cools to burnt rock.
const fracture=`
  void main(){
    float r=length(v),a=atan(v.y,v.x+.00001),front=1.-pow(1.-phase,3.);
    float u=a*2.22817;
    float k=floor(u+.5);
    float jitter=abs(fract(r*6.+hash(k))-.5)*.29+abs(fract(r*17.+k*.37)-.5)*.13;
    float d=abs(fract(u+jitter-.1)-.5);
    float branch=abs(d-abs(r-.58)*.74);
    float seam=min(d,branch+.022+step(.56,r)*.6)*r;
    float cracks=line(seam,.023*(1.-r)+.004);
    float heat=exp(-31.*seam);
    float wave=exp(-24.*abs(front-r));
    float rock=(1.-smoothstep(.01,.085,seam))*.86;
    vec3 c=mix(vec3(.16,.042,.016),gold,heat);
    c=mix(c,sun,cracks*(1.-phase*.85))+wave*sun;
    float m=max(rock,heat)*smoothstep(r-.03,r+.01,front)+wave;
    gl_FragColor=vec4(c,alpha*min(1.,m)*(1.-smoothstep(.92,1.,r)));
  }`;
const seal=`
  void main(){
    float r=length(v),a=atan(v.y,v.x+.0001)+time*.83;
    float ticks=abs(fract(a*7.63944)-.5);
    float lines=line(r-.83,.012)+line(r-.91,.006)+line(r-.47,.009);
    float ray=abs(fract(a*1.90986)-.5);
    float star=line(ray*.54+abs(r-.51)-.25,.014);
    float rune=line(abs(fract((a-time*1.67)*2.54648)-.5)*.38+abs(r-.70)-.095,.014);
    float ink=lines+star+rune+line(ticks,.06)*step(.84,r)*step(r,.9);
    float glow=exp(-12.*abs(r-.8))+.55*exp(-7.*abs(r-.36));
    gl_FragColor=vec4(mix(gold,sun,clamp(ink,0.,1.)),alpha*clamp(ink+.54*glow,0.,1.));
  }`;
const column=`
  void main(){
    float h=v.y*.5+.5,x=v.x;
    float pulse=time*8.+h*16.;
    float core=abs(x+.016*sin(3.*pulse));
    float beam=exp(-core*(8.+1.6*sin(pulse)));
    float filaments=pow(.5+.5*sin(x*93.+sin(pulse)*1.6+time*17.),5.)*exp(-core*5.);
    float bolt=abs(fract(h*9.+time*3.)-.5)*.28+abs(fract(h*21.-time*4.)-.5)*.15;
    float arc=line(abs(x)-.49+bolt+.09*sin(pulse),.008);
    float helix=line(abs(x)-abs(sin(h*7.-time*5.))*(.35+.35*h),.019);
    float light=beam*2.+filaments+.76*helix+arc;
    float halo=exp(-3.6*core)*(1.+.32*cos(pulse));
    gl_FragColor=vec4(mix(vec3(1.,.27,.0),vec3(1.,1.,.97),min(1.,light)),alpha*min(1.,light+halo*.56)*(1.-smoothstep(.8,1.,core)));
  }`;
// A torn, incandescent front wrapping the entire strike instead of a flat decal.
const wave=`
  void main(){
    float a=v.x*3.141593,h=v.y*.5+.5;
    float teeth=pow(.5+.5*cos(a*23.+sin(11.*a+time*6.)*2.),3.);
    float crest=.32+.41*teeth+.18*sin(a*7.-time*8.);
    float fall=1.-smoothstep(0.,crest,h);
    float band=line(h-crest*.22,.045);
    vec3 c=mix(vec3(1.,.12,.0),sun,min(1.,band+fall*fall));
    gl_FragColor=vec4(c,alpha*(fall*.92+band*.08));
  }`;
const orbit=`
  void main(){
    float r=length(v),a=atan(v.y,v.x+.0001)-time*2.9;
    float w=a*3.+r*15.;
    float s=sin(w)+.36*sin(w*3.+time*5.);
    float lane=pow(.5+.5*cos(r*86.+s*2.2),3.);
    float hot=exp(-11.*abs(r-.41));
    float edge=smoothstep(.24,.4,r)*(1.-smoothstep(.54,1.,r+.055*s));
    vec3 c=mix(vec3(.35,.026,.96),vec3(.13,.88,1.),.5+.5*sin(w));
    c+=hot*vec3(.94,.76,1.)+lane*.38;
    gl_FragColor=vec4(c,alpha*edge*(.55+.45*lane));
  }`;
const singularity=`
  void main(){
    float r=length(v),a=atan(v.y,v.x+.0001);
    float rim=abs(r-.63+.013*sin(a*6.+time*4.));
    vec3 c=vec3(.012,.003,.052)+exp(-11.*rim)*vec3(.38,.022,1.);
    c+=exp(-52.*rim)*vec3(1.7,1.5,1.8);
    c+=vec3(.06,.58,1.)*exp(-21.*abs(r-.72))*(.6+.4*sin(a*5.-time*4.));
    gl_FragColor=vec4(c,alpha*(1.-smoothstep(.65,.98,r)));
  }`;
const fire=`
  void main(){
    float a=atan(v.y,v.x+.001),r=length(v);
    float d=r+.047*sin(7.*a+time*11.)+.025*sin(13.*a-time*9.);
    vec3 c=mix(vec3(1.,.13,.012),sun,1.-smoothstep(.18,.54,d));
    c+=sun*.7*exp(-40.*abs(d-.55));
    gl_FragColor=vec4(c,alpha*(1.-smoothstep(.52,1.,d)));
  }`;

export function guardianPower(parent,make,dark,limited){
  const root=new T.Group();parent.add(root);
  const plane=new T.PlaneGeometry(2,2),timer={value:0};
  function layer(fragment,billboard=false,geometry=plane){
    const m=new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms:{time:timer,alpha:{value:1},phase:{value:0}},
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`varying vec2 v;
        void main(){
          v=uv*2.-1.;
          vec4 p=modelViewMatrix*vec4(position,1.);
          ${billboard?`vec4 mid=modelViewMatrix*vec4(0.,0.,0.,1.);
          p=mid+vec4(position.x*length(modelMatrix[0].xyz),position.y*length(modelMatrix[1].xyz),0.,0.);`:''}
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:common+fragment
    }));
    root.add(m);return m;
  }
  function show(m,x,y,z,size,alpha=1){
    m.visible=alpha>.001&&size>.001;
    m.position.set(x,y,z);m.scale.setScalar(size);
    m.material.uniforms.alpha.value=alpha;
  }
  const well=dark&&layer(singularity,true),disk=dark&&layer(orbit);
  const gate=!dark&&layer(seal),beam=!dark&&layer(column);
  const front=!dark&&layer(wave,false,new T.CylinderGeometry(1.06,.91,1,64,1,true));
  const fists=dark?[]:[-1,1].map(()=>make.glow(root,0xff9022,1));
  if(beam)beam.onBeforeRender=(_r,_s,camera)=>{
    beam.rotation.y=Math.atan2(camera.position.x-beam.position.x,camera.position.z-beam.position.z);
    beam.updateMatrixWorld();
  };
  const cracks=dark?[]:Array.from({length:3},()=>layer(fracture));
  const suns=dark?[]:Array.from({length:3},()=>layer(fire,true));
  const flash=make.glow(root,dark?0x927cff:0xffb829,1);
  const stone=new T.InstancedMesh(new T.DodecahedronGeometry(1),make.std(dark?0x412260:0x985127,.78,.14),limited?15:30);
  stone.frustumCulled=false;root.add(stone);
  const tmp=new T.Object3D(),path=new T.Vector3(),up=new T.Vector3(0,1,0);
  function arc(out,g,i,f){
    const zone=g.zones[i],side=i===0?0:i===1?-1:1;
    const offset=side*(2.15+1.2*Math.sin(pi*f))*(1-f);
    out.set(g.x+(zone.x-g.x)*f+Math.cos(g.angle)*offset,
      (1-f)*(5.55-Math.abs(side)*1.1)+f*(vaultMap.floor(zone)+.28)+Math.sin(pi*f)*1.65,
      g.z+(zone.z-g.z)*f-Math.sin(g.angle)*offset);
  }
  return function draw(model,g,t,clock,power,travel,gentle,bits){
    for(const child of root.children)child.visible=false;
    const judgment=g.skill==='judgment',barrage=g.skill==='barrage',titan=g.skill==='titan';
    const zone=g.zones[0],{x,z,r}=zone,y=vaultMap.floor(zone);
    const hit=Math.max(0,t),fade=1-smooth(t,.26,.9),rise=smooth(t,-.12,.02);
    timer.value=clock;
    flash.visible=true;
    flash.position.set(x,y+.45,z);
    flash.scale.setScalar((gentle?3:8)*rise*(1-smooth(t,.01,.36)));
    if(dark){
      const size=power*(1.3+.65*travel)*(1-smooth(t,.02,.46));
      const height=y+2.45-.56*travel;
      show(well,x,height,z,size);
      show(disk,x,height,z,size*1.93);
      disk.rotation.set(-1.22+.13*Math.sin(clock*2),clock*.7,.34,'YXZ');
      flash.position.y=height;
      flash.scale.setScalar((gentle?2:6)*smooth(t,.17,.37)*(1-smooth(t,.37,.7)));
    }else{
      if(judgment){
        const top=y+6.35,len=6.35*travel;
        show(gate,x,top,z,3.2*power);
        gate.rotation.set(-1.21,clock*.57,0,'YXZ');
        show(beam,x,top-len*.5,z,1.84*power,travel>0?power:0);
        beam.scale.y=len*.5;
      }
      if(titan||judgment){
        const spread=1-(1-smooth(t,0,.54))**2;
        const height=(titan?2.25:1.25)*(1-.52*spread)*(gentle?.45:1);
        show(front,x,y+height*.5,z,r*spread,1-smooth(t,.25,.58));
        front.scale.y=height;
      }
      if(titan)for(let i=0;i<2;i++){
        const hand=model.getObjectByName(i?'Fist 1':'Fist -1');
        if(!hand)continue;
        const light=fists[i];
        hand.getWorldPosition(light.position);
        light.visible=true;light.scale.setScalar(power*(3+2*rise));
      }
      for(let i=0;i<Math.min(g.zones.length,3);i++){
        const v=g.zones[i],m=cracks[i];
        show(m,v.x,vaultMap.floor(v)+.13,v.z,v.r,t>=0?fade:0);
        m.material.uniforms.phase.value=smooth(t,0,.46);
        m.rotation.set(-pi/2,0,i*2);
        if(barrage){
          arc(path,g,i,travel);
          show(suns[i],path.x,path.y,path.z,power*(.88+.43*rise),1-smooth(t,.02,.24));
        }
      }
    }
    stone.visible=!gentle&&(dark||titan||judgment&&t>=0);
    if(stone.visible){
      for(let i=0;i<stone.count;i++){
        const seed=(i*.381+i*i*.057)%1,a=i*2.4+(dark?clock*(1.7+seed):0);
        const u=dark?(seed+clock*.67+5)%1:Math.min(1,hit*(1.3+seed*.81));
        const d=dark?r*(1-u*.85):r*((titan?.62:.33)+.25*seed+.13*u);
        const h=dark?.19+u*2.1:Math.sin(pi*u)*(1+seed*1.9)+power*(1-rise)*(.15+.32*seed);
        tmp.position.set(x+d*Math.cos(a),y+h,z+d*Math.sin(a));
        const size=(.075+.16*seed)*(dark?power*Math.sin(pi*u):t<0?power:fade*(1-u))*(titan?1.55:.8);
        tmp.scale.set(size,size*1.55,size*.78);tmp.rotation.set(i+clock*4,a,clock*5);
        tmp.updateMatrix();stone.setMatrixAt(i,tmp.matrix);
      }
      stone.instanceMatrix.needsUpdate=true;
    }
    for(let i=0;i<bits.count;i++){
      const a=i*2.4,seed=(i*.371+i*i*.053)%1;
      let size=.09*power;
      if(barrage&&t<0){
        const j=i%g.zones.length,tail=Math.floor(i/g.zones.length)*.019;
        arc(tmp.position,g,j,Math.max(0,travel-tail));
        tmp.position.y+=Math.sin(a+clock*9)*.18;
        arc(path,g,j,Math.max(0,travel-tail+.02));
        tmp.quaternion.setFromUnitVectors(up,path.sub(tmp.position).normalize());
        size*=2.15*(1-tail*2);
        tmp.scale.set(size,size*(1+travel*3),size);
      }else if(dark){
        const u=(seed+clock*.95+6)%1,b=a+clock*3+u*2,d=r*(1-u);
        tmp.position.set(x+d*Math.cos(b),y+.18+u*2.28,z+d*Math.sin(b));
        tmp.rotation.set(0,-b,0);tmp.scale.set(.34,.044,.044).multiplyScalar(power*Math.sin(pi*u));
      }else if(judgment&&t<0){
        const b=a+clock*1.8,d=(i%3?2.38:2.98)*power;
        tmp.position.set(x+d*Math.cos(b),y+6.35+.19*Math.sin(clock*4+i),z+d*Math.sin(b));
        tmp.rotation.set(0,-b,0);tmp.scale.set(.14,i%3?.24:.55,.14).multiplyScalar(power);
      }else{
        const v=g.zones[i%g.zones.length],u=Math.min(1,hit*(1.13+seed));
        const d=v.r*(t<0?1-power*.55:(.72+.27*seed)*(1-(1-u)**7));
        tmp.position.set(v.x+d*Math.cos(a),vaultMap.floor(v)+.18+(t<0?power*(1+seed):Math.sin(pi*u)*(.45+seed*2.5)),v.z+d*Math.sin(a));
        size=.09*(t<0?power:1-u);
        tmp.rotation.set(0,-a,-u*2,'YXZ');tmp.scale.set(size,size*(titan?6:3),size);
      }
      tmp.updateMatrix();bits.setMatrixAt(i,tmp.matrix);
    }
    bits.instanceMatrix.needsUpdate=true;
  };
}
