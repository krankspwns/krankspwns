import * as T from '/vendor/three-0.170.0.module.min.js';

const tau=2*Math.PI;
const {springs,springRadius:radius,springBubble,distance}=vaultMap;
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const emerald=0x047366,deep=0x063944,gold=0xffb23a,rim=0xffe599,mint=0x55ffce;
// Batch the different metals and stones before instancing each moving part.
function sculpture(build){
  const xyz=[],normals=[],colors=[];
  function add(geo,hex,x=0,y=0,z=0,angle=0){
    const g=geo.index?geo.toNonIndexed():geo,c=new T.Color(hex);
    g.rotateY(angle).translate(x,y,z);
    xyz.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);
    for(let i=0;i<g.attributes.position.count;i++)colors.push(c.r,c.g,c.b);
  }
  build(add);
  const out=new T.BufferGeometry();
  for(const [key,values] of Object.entries({position:xyz,normal:normals,color:colors}))out.setAttribute(key,new T.Float32BufferAttribute(values,3));
  return out;
}
function cut(points,depth,bevel){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  return new T.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,steps:1});
}
const cross=[[-.16,.48],[.16,.48],[.16,.16],[.48,.16],[.48,-.16],[.16,-.16],[.16,-.48],[-.16,-.48],[-.16,-.16],[-.48,-.16],[-.48,.16],[-.16,.16]];
const hoop=(r,w)=>new T.TorusGeometry(r,w,6,48).rotateX(Math.PI/2);
function basin(add){
  add(new T.CylinderGeometry(radius-.06,radius,.115,64),deep,0,.047);
  add(hoop(radius-.07,.054),gold,0,.104);
  add(new T.CylinderGeometry(1.56,1.64,.065,56),emerald,0,.106);
  add(hoop(1.48,.043),rim,0,.137);
  add(new T.CylinderGeometry(1.41,1.44,.025,56),deep,0,.14);
  add(hoop(.79,.038),gold,0,.16);
  add(cut(cross,.037,.036).rotateX(-Math.PI/2),mint,0,.172);
  for(let j=0;j<12;j++){
    const a=j*tau/12;
    const leaf=cut([[0,-.24],[.135,0],[0,.27],[-.135,0]],.018,.012).rotateX(-Math.PI/2);
    add(leaf,j%3?0x14b99d:rim,1.13*Math.sin(a),.162,1.13*Math.cos(a),a);
  }
}
function bud(add){
  const point=[[0,-.33],[.23,-.09],[.14,.18],[0,.26],[-.14,.18],[-.23,-.09]];
  add(cut(point,.064,.035).rotateX(-Math.PI/2),gold);
  add(new T.OctahedronGeometry(1).scale(.167,.136,.275),0x05d99f,0,.096);
  add(new T.OctahedronGeometry(.059),rim,0,.088,-.247);
}
function crest(add){
  add(cut(cross,.11,.056),gold);
  add(cut(cross,.043,.021),emerald,0,0,.156);
  add(cut(cross,.022,.018).scale(.78,.78,1),0xdffff2,0,0,.225);
  add(new T.TorusGeometry(.649,.029,6,40),rim);
  for(const s of [-1,1])for(let j=0;j<3;j++){
    const plume=cut([[0,0],[s*(.53-.1*j),.21],[s*(.32-.08*j),-.035],[0,-.106]],.055,.016);
    add(plume,j===1?mint:gold,s*(.58-j*.03),.16-.15*j);
  }
}

// Ease the feet over the raised lip without changing collision or jump height.
export function springLift(p){
  for(const s of springs){
    const d=distance(p,s);
    if(d<radius+.17)return .21*(1-smooth(radius-.28,radius+.17,d));
  }
  return 0;
}

// The simulation reserves the spring immediately. Show the displacement
// as the growing surface catches up to the runner, then a short recoil.
const expansion=460,retraction=1150;
const sizeAt=age=>springBubble.radius*smooth(0,expansion,age);
export function springRecoil(p,now){
  const hit=p.springPush;
  if(!hit||now<hit.at||now-hit.at>expansion+490||p.out||p.hp<=0)return null;
  const {i,start,at,d,x,z}=hit;
  const origin=springs[i],r=sizeAt(now-start);
  const entry=Math.max(0,Math.min(1,(d-springBubble.clearance)/springBubble.radius));
  // Inverse smoothstep gives the time the shell touches this runner.
  const contact=Math.max(at,start+expansion*(.5-Math.sin(Math.asin(1-2*entry)/3)));
  const age=now-contact;
  if(age>490)return null;
  const u=Math.max(0,age/490),kick=Math.sin(Math.PI*Math.sqrt(u))*(1-u);
  const radial=Math.max(d,r+springBubble.clearance);
  // Never pin a runner who is already walking clear of the growing shell.
  const blend=Math.max(smooth(0,210,now-start-expansion),
    smooth(0,.45,distance(origin,p)-springBubble.radius-springBubble.clearance));
  return {x:T.MathUtils.lerp(origin.x+x*radial,p.x,blend)+x*kick*.62,
    z:T.MathUtils.lerp(origin.z+z*radial,p.z,blend)+z*kick*.62,
    lift:kick*.36,lean:kick*.52,age,r};
}

export function healingAreas(scene,limited,fine=null){
  const group=new T.Group();scene.add(group);
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.35});fine?.finish(metal,{scale:1.2});
  const shine=new T.MeshBasicMaterial({toneMapped:false,transparent:true,opacity:.94,depthWrite:false});
  const batches=[];
  function batch(name,geo,material,n){
    const mesh=new T.InstancedMesh(geo,material,n);
    mesh.name=name;mesh.frustumCulled=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);batches.push(mesh);group.add(mesh);
    return mesh;
  }
  const wells=batch('Spring basins',sculpture(basin),metal,springs.length);
  const buds=batch('Emerald petals',sculpture(bud),metal,springs.length*12);
  const signs=batch('Winged markers',sculpture(crest),metal,springs.length);
  const waves=batch('Healing waves',hoop(1,.022),shine,48);
  const curtain=new T.CylinderGeometry(.76,1,1,32,1,true).translate(0,.5,0);
  const fade=[];
  for(let i=0;i<curtain.attributes.position.count;i++){
    const y=curtain.attributes.position.getY(i);
    fade.push(.02,.96,.64,(1-y)*.44);
  }
  curtain.setAttribute('color',new T.Float32BufferAttribute(fade,4));
  const rays=batch('Jade light',curtain,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true
  }),16);
  const crosses=batch('Restoration',cut(cross,.06,.03),shine,72);
  const glints=batch('Spring motes',new T.OctahedronGeometry(1),shine,384);
  // A camera near the centre sees almost no Fresnel rim. Reveal the inner
  // shell with a surface grid that fades toward the crosshair.
  const shell=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{time:{value:0}},
    vertexShader:`
      varying vec3 vNormal,vEye;
      varying float h,insideShell;
      varying vec2 shellUV;
      varying vec3 clip;
      void main(){
        vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
        vNormal=normalMatrix*normal;
        vEye=-eye.xyz;h=((instanceMatrix*vec4(position,1.)).y-.13)/${springBubble.radius*1.6};
        gl_Position=projectionMatrix*eye;
        clip=gl_Position.xyw;
        shellUV=uv;
        float radius=instanceMatrix[0].x;
        float depth=radius-length((modelViewMatrix*instanceMatrix[3]).xyz);
        insideShell=smoothstep(0.,.24,depth);
      }`,
    fragmentShader:`
      varying vec3 vNormal,vEye;
      varying float h,insideShell;
      varying vec2 shellUV;
      varying vec3 clip;
      uniform float time;
      void main(){
        if(h<0.)discard;
        vec3 n=normalize(vNormal);
        float rim=pow(1.-abs(dot(n,normalize(vEye))),2.4);
        float wave=1.-smoothstep(.0,.026,abs(h-fract(time*.53)));
        float light=pow(max(0.,dot(n,normalize(vec3(-.56,.63,.54)))),52.);
        float lip=1.-smoothstep(.0,.085,h);
        vec3 tint=mix(vec3(.035,.86,.69),vec3(.35,.72,1.),h);
        tint=mix(tint,vec3(.94,1.,1.),min(1.,rim+light+wave*.4));
        float alpha=.065+rim*.78+light*.66+wave*.14+lip*.6;
        alpha*=gl_FrontFacing?1.:.30;
        if(insideShell>0.){
          vec2 screen=abs(clip.xy/clip.z);
          float edge=smoothstep(.23,1.12,length(screen));
          // Tile in sphere coordinates so cells stay put as the player turns.
          vec2 tile=vec2(1.,1.73205);
          vec2 grid=shellUV*vec2(24.,12.);
          vec2 a=mod(grid,tile)-tile*.5,b=mod(grid+tile*.5,tile)-tile*.5;
          vec2 cell=abs(dot(a,a)<dot(b,b)?a:b);
          float dist=.5-max(cell.x,dot(cell,vec2(.5,.866025)));
          float line=1.-smoothstep(.003,.003+max(.012,fwidth(dist)),dist);
          float crossMark=(1.-smoothstep(.031,.045,min(cell.x,cell.y)))*
                          (1.-smoothstep(.115,.135,max(cell.x,cell.y)));
          float arc=1.-smoothstep(.0,.016,abs(fract(3.*h-time*.42)-.5));
          float pattern=(line*.44+crossMark*.37)*smoothstep(.0,.15,min(shellUV.y,1.-shellUV.y));
          vec3 jade=mix(vec3(.01,.73,.62),vec3(.3,1.,.97),edge);
          tint=mix(tint,mix(jade,vec3(.9,1.,1.),min(1.,pattern*1.8+arc*.65)),insideShell);
          alpha=mix(alpha,min(.76,.065+.21*edge+(pattern+arc*.36)*(.17+.83*edge)),insideShell);
        }
        gl_FragColor=vec4(tint,alpha);
      }`
  });
  const bubbles=batch('Spring barriers',new T.SphereGeometry(1,48,32),shell,springs.length);
  const impacts=batch('Barrier impacts',new T.TorusGeometry(1,.048,6,32),shine,24);
  const timers=springs.map(({x,z})=>{
    const canvas=document.createElement('canvas');canvas.width=192;canvas.height=96;
    const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    const badge=new T.Sprite(new T.SpriteMaterial({map,toneMapped:false,depthWrite:false}));
    badge.position.set(x,2.38,z);badge.scale.set(1.44,.72,1);
    group.add(badge);
    let previous=0;
    return seconds=>{
      badge.visible=seconds>0;
      if(!badge.visible||seconds===previous)return;
      previous=seconds;
      ctx.clearRect(0,0,192,96);
      ctx.fillStyle='#1a1930';ctx.strokeStyle='#ffc45d';ctx.lineWidth=6;
      ctx.beginPath();ctx.roundRect(5,5,182,86,42);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.arc(48,48,23,0,tau);ctx.stroke();
      ctx.beginPath();ctx.moveTo(48,31);ctx.lineTo(48,48);ctx.lineTo(59,54);ctx.stroke();
      ctx.font='bold 48px sans-serif';ctx.fillStyle='#fff4d4';ctx.textAlign='center';
      ctx.fillText(seconds+'s',124,65);map.needsUpdate=true;
    };
  });
  const jade=new T.Color(mint),honey=new T.Color(rim),ivory=new T.Color(0xf4fff3);
  const pose=new T.Object3D(),tint=new T.Color();
  function place(m,x,y,z,w,h,d,color,angle=0,tilt=0){
    pose.position.set(x,y,z);pose.scale.set(w,h,d);
    if(angle?.isQuaternion)pose.quaternion.copy(angle);
    else pose.rotation.set(tilt,angle,0,'YXZ');
    pose.updateMatrix();m.setMatrixAt(m.count,pose.matrix);
    if(color)m.setColorAt(m.count,color);
    m.count++;
  }
  const states=springs.map(()=>({entered:-Infinity,inside:false,open:0,last:0,phase:0,sealed:0}));
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const alive=p=>!p.out&&!p.departed&&p.hp>0;
  return function update(room,now,camera,gentle=false){
    group.visible=!!room;
    if(!room){
      for(const s of states){s.inside=false;s.open=0;s.last=0;s.phase=0;s.sealed=0;s.entered=-Infinity}
      return;
    }
    for(const m of batches)m.count=0;
    const still=gentle||reduce.matches,t=still?0:now*.001;
    shell.uniforms.time.value=t;
    for(const [i,p] of springs.entries()){
      const s=states[i];
      const pad=room.world?.springs?.[i],remaining=Math.max(0,(pad?.until||0)-now);
      const cooling=remaining>0;
      timers[i](distance(p,camera.position)>2.5?Math.ceil(remaining/1000):0);
      let occupied=false,healing=false;
      for(const q of room.players){
        if(!alive(q)||q.y>.05||distance(p,q)>radius)continue;
        occupied=true;
        if(q.healing&&q.hp<vaultSimulation.maxHP(q)&&(!pad||q.id===pad.owner))healing=true;
      }
      if(occupied&&!s.inside)s.entered=now;
      s.inside=occupied;
      const dt=Math.min(100,Math.max(0,now-s.last));s.last=now;
      if(pad?.owner!=null&&!cooling){
        if(!s.sealed)s.sealed=now;
        const r=still?springBubble.radius:Math.max(.01,sizeAt(now-(pad.sealed??s.sealed)));
        place(bubbles,p.x,springBubble.center,p.z,r,r,r);
      }else s.sealed=0;
      if(cooling){
        // Release collision immediately. Keep the shell and petals folding
        // into the centre on the shared cooldown clock, even after a reconnect.
        const end=pad.until-vaultSimulation.SPRING_COOLDOWN,age=now-end;
        const close=still?1:smooth(0,retraction,age);
        const peak=sizeAt(end-(pad.sealed??end-expansion));
        const k=(1-close)*peak/springBubble.radius;
        s.open=k;
        if(k>.005){
          const r=springBubble.radius*k;
          place(bubbles,p.x,.13+(springBubble.center-.13)*k,p.z,r,r,r);
          place(waves,p.x,.225,p.z,radius*k,k,radius*k,honey);
          for(let j=0;j<(limited?6:12);j++){
            const a=j*tau/(limited?6:12)+close*1.7;
            const h=Math.sin(Math.PI*close)*.06;
            place(glints,p.x+Math.sin(a)*r,.23+k*(.42+.24*(j%3)),p.z+Math.cos(a)*r,h,2*h,h,j%2?jade:honey);
          }
        }
        place(wells,p.x,0,p.z,1,1,1,tint.setRGB(.25+.75*k,.18+1.53*k,.21+1.21*k));
        const progress=1-remaining/vaultSimulation.SPRING_COOLDOWN;
        for(let j=0;j<12;j++){
          const a=j*tau/12,lit=j<Math.floor(progress*12);
          const lift=k*(1+.13*Math.cos(t*5+j*Math.PI/3));
          place(buds,p.x+1.61*Math.sin(a),.142+.19*lift,p.z+1.61*Math.cos(a),1,1,1,
            lit?tint.setRGB(1.4,.88,.32):tint.setRGB(.21+1.41*k,.17+1.25*k,.2+1.8*k),a,-.22-lift*.96);
        }
        continue;
      }
      // Keep the reveal phase on the shared clock. A held input may claim
      // the spring the very tick it reopens, without waiting for the effect.
      const age=pad?.until&&!still?now-pad.until:Infinity;
      const ready=age<1400;
      const flare=ready?Math.sin(Math.PI*smooth(0,1050,age)):0;
      const goal=healing?1:occupied?.42:0;
      s.open=still?goal:s.open+(goal-s.open)*(1-Math.exp(-dt*.012));
      const {x,z}=p,k=s.open;
      s.phase=(s.phase+dt*(.46+.62*k)*.001)%1;
      place(wells,x,0,z,1,1,1,tint.setRGB(1+flare,1+k*.71+flare,1+k*.42+flare));
      for(let j=0;j<12;j++){
        const a=j*tau/12;
        const ripple=ready?Math.sin(Math.PI*smooth(0,620,age-j*32)):0;
        const lift=Math.max(k*(1+.13*Math.cos(t*5+j*Math.PI/3)),ripple);
        place(buds,x+1.61*Math.sin(a),.142+.19*lift,z+1.61*Math.cos(a),1,1,1,
          tint.setRGB(1+lift*.62,1+lift*.42,1+lift),a,-.22-lift*.96);
      }
      const far=distance(p,camera.position)>3.6;
      if(ready){
        for(let j=0;j<2;j++){
          const u=smooth(0,850,age-145*j);
          if(u<=0||u>=1)continue;
          const r=.22+u*(j?1.78:2.42);
          place(waves,x,.21+.09*Math.sin(Math.PI*u),z,r,2*(1-u),r,j?jade:honey);
        }
        if(far&&!occupied&&flare>.01)place(rays,x,.17,z,1.28,2.36*flare,1.28);
        const count=limited?12:24;
        for(let j=0;j<count;j++){
          const u=(age-(j%6)*60)/1060;
          if(u<=0||u>=1)continue;
          const a=tau*j/count+u*1.8,r=.55+u*1.4+.26*Math.sin(j*3.7);
          const h=4*u*(1-u)*(!far?.49:1.24+.79*Math.sin(j*2.4));
          const w=.084*Math.sin(Math.PI*u);
          place(glints,x+r*Math.cos(a),.24+h,z+r*Math.sin(a),w,w*2.3,w,j%2?honey:jade);
        }
      }
      if(!occupied&&far){
        const rise=ready?smooth(0,525,age):1;
        const bounce=ready?.27*Math.sin(Math.PI*smooth(260,880,age)):0;
        const size=.84*rise+bounce*.5;
        place(signs,x,.27+(1.64+.11*Math.sin(t*2.6+i))*rise+bounce,z,size,size,size,null,camera.quaternion);
      }
      const flash=smooth(0,445,now-s.entered);
      if(!still&&flash<1){
        const r=.46+1.35*flash;
        place(waves,x,.25,z,r,1-flash,r,honey);
      }
      const r=1.39+.062*Math.cos(t*3.8);
      place(waves,x,.194,z,r,1,r,healing?ivory:jade);
      if(!still)for(let j=0;j<(limited?4:8);j++){
        const u=(s.phase+j*.381+i*.21)%1,a=t*.65+j*2.4;
        const w=(.038+.04*k)*Math.sin(Math.PI*u);
        place(glints,x+1.5*Math.sin(a),.29+u*(.49+1.06*k),z+1.5*Math.cos(a),w,2*w,w,j%2?honey:jade);
      }
    }
    if(!still)for(const q of room.players){
      const recoil=springRecoil(q,now);
      if(!recoil||recoil.age<0||recoil.age>=380)continue;
      const {i,x,z}=q.springPush,p=springs[i],angle=Math.atan2(x,z);
      const u=recoil.age/380,r=recoil.r;
      for(let j=0;j<2;j++){
        const size=.12+u*(j?.66:.96);
        place(impacts,p.x+x*r,1.28,p.z+z*r,size,size,1-u,j?honey:ivory,angle);
      }
      for(let j=0;j<8;j++){
        const a=j*tau/8,s=.085*(1-u),spread=.24+u*.89;
        place(glints,p.x+x*(r+.3*u)+z*Math.sin(a)*spread,1.28+Math.cos(a)*spread,
          p.z+z*(r+.3*u)-x*Math.sin(a)*spread,s,s*1.8,s,j%2?honey:jade);
      }
    }
    // Follow the actual recipient, including teammates in deployable fields.
    // The server suppresses healing after damage or attacks at public springs.
    for(const q of room.players){
      if(!alive(q)||!q.healing||q.hp>=vaultSimulation.maxHP(q))continue;
      const {x,y,z}=q;
      const seconds=Math.max(0,now-q.healing)*.001;
      const close=distance(q,camera.position)<.94;
      if(still){place(waves,x,y+.24,z,.72,1,.72,jade);continue}
      if(!close)place(rays,x,y+.17,z,.86,1.28+.21*Math.sin(seconds*6),.86);
      for(let j=0;j<2;j++){
        const u=(seconds*.92+j*.5)%1,r=.91-.38*u;
        place(waves,x,y+.23+u*(close?.44:1.19),z,r,Math.sin(Math.PI*u),r,j?jade:honey);
      }
      for(let j=0;j<(limited?3:6);j++){
        const u=(seconds*.86+j/6)%1,a=j*2.4+seconds*2.1;
        const w=.215*Math.sin(Math.PI*u),r=.91+.16*Math.sin(u*Math.PI);
        place(crosses,x+r*Math.sin(a),y+.28+u*(close?.76:2.14),z+r*Math.cos(a),w,w,w,j%2?ivory:jade,camera.quaternion);
      }
      for(let j=0;j<(limited?5:12);j++){
        const u=(seconds*1.21+j/12)%1,a=u*4.6+j*Math.PI;
        const w=.045*Math.sin(Math.PI*u);
        place(glints,x+.83*Math.sin(a),y+.22+u*(close?.82:2.12),z+.83*Math.cos(a),w,2*w,w,j%3?jade:honey);
      }
    }
    for(const m of batches)m.visible=m.count>0;
    for(const m of batches)if(m.count){
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
  };
}
