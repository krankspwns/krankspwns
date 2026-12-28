import {loadArmoury} from './armoury.js';
import {loadTreasure,prism,glints,animateChest} from './treasure.js';
// Moving things: treasure, the Guardian and carried items.
import * as T from '/vendor/three-0.170.0.module.min.js';

export function props(scene,kit,limited){
  const {bevel}=kit;
  const std=(color,roughness=.6,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  const lit=(color,extra={})=>new T.MeshBasicMaterial({color,toneMapped:false,...extra});
  const gold=std(0xffb54a,.24,1),dark=std(0x343c50,.45,.7),white=std(0xf7f1e5,.45,.1),wood=std(0xffffff,.75,0,{map:kit.M.wood.map}),
    stone=std(0xb9ab9c,.8,0,{map:kit.M.panel.map,normalMap:kit.M.panel.normalMap}),moss=std(0x7a9a45,1),red=std(0xb5312f,.6),cloth=std(0xb98a55,.95);
  const box=bevel(1,1,1,.07),ball=new T.SphereGeometry(1,20,14),drum=(a,b,h,n=24)=>new T.CylinderGeometry(a,b,h,n);
  // Rigid pieces that share a material become one draw.
  function fuse(o){
    for(const child of [...o.children])if(child.isGroup)fuse(child);
    const sets=new Map();
    for(const m of o.children)if(m.isMesh&&!m.isInstancedMesh&&!m.children.length&&!m.material.transparent&&m.material.type!=='ShaderMaterial'){
      if(!sets.has(m.material))sets.set(m.material,[]);sets.get(m.material).push(m);
    }
    for(const [material,list] of sets){
      if(list.length<2)continue;
      const out={position:[],normal:[],uv:[]};
      for(const m of list){
        m.updateMatrix();
        const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrix);
        for(const key of Object.keys(out)){const a=g.attributes[key];for(let i=0;i<a.array.length;i++)out[key].push(a.array[i])}
        o.remove(m);g.dispose();
      }
      const g=new T.BufferGeometry();
      for(const [key,data] of Object.entries(out))g.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3));
      o.add(new T.Mesh(g,material));
    }
  }
  const cast=o=>{fuse(o);o.traverse(m=>{if(m.isMesh&&!m.material.transparent&&!m.material.isMeshBasicMaterial){m.castShadow=!limited;m.receiveShadow=true}});return o};
  function add(parent,geometry,material,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(rx,ry,rz);parent.add(m);return m;
  }
  // A soft light bloom, drawn as a sprite instead of a full-screen pass.
  const c=document.createElement('canvas');c.width=c.height=64;
  const g=c.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'#fff');grad.addColorStop(.18,'#ffffffa0');grad.addColorStop(.5,'#ffffff2c');grad.addColorStop(1,'#fff0');
  g.fillStyle=grad;g.fillRect(0,0,64,64);
  const halo=new T.CanvasTexture(c);
  function glow(parent,color,size,x=0,y=0,z=0,opacity=.7){
    const s=new T.Sprite(new T.SpriteMaterial({map:halo,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    s.scale.setScalar(size);s.position.set(x,y,z);parent.add(s);return s;
  }
  const beamGeo=new T.CylinderGeometry(1,1,1,20,1,true);
  function beam(parent,color,r,h,power=.4){
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{uColor:{value:new T.Color(color)},uPower:{value:power}},
      vertexShader:'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader:'uniform vec3 uColor;uniform float uPower;varying float h;varying vec3 n,v;void main(){float f=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(uColor,uPower*f*f*pow(1.-h,1.6));}'});
    const b=add(parent,beamGeo,m,0,h/2,0,r,h,r);b.castShadow=false;return b;
  }
  function crown(royal){
    const o=new T.Group(),jewel=lit(royal?0xff4f7b:0x6ff2ff);
    const band=new T.CylinderGeometry(.42,.38,.2,32,1,true);
    add(o,band,std(0xffb54a,.22,1,{side:T.DoubleSide}));
    for(const y of [-.1,.1]){const t=new T.TorusGeometry(y<0?.385:.425,.035,8,32);t.rotateX(Math.PI/2);add(o,t,gold,0,y,0)}
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,x=Math.sin(a)*.42,z=Math.cos(a)*.42;
      add(o,new T.ConeGeometry(.115,.36,4),gold,x,.27,z,1,1,.45,.12*Math.cos(a),a,-.12*Math.sin(a));
      add(o,ball,i%2?jewel:gold,x*1.07,.46,z*1.07,.055,.055,.055);
      add(o,new T.OctahedronGeometry(.07),jewel,x*1.02,0,z*1.02,1,1.2,.5,0,a);
    }
    if(royal)add(o,ball,std(0x7b1533,.9),0,.1,0,.34,.22,.34);
    glow(o,0xffc75e,2,0,.1,0,.55);
    return cast(o);
  }
  // Brilliant cut with a flat table, staggered crown and pointed pavilion.
  const cut=new T.BufferGeometry(),vertices=[],facets=[];
  const facet=(a,b,c,v)=>{vertices.push(...a,...b,...c);for(let i=0;i<3;i++)facets.push(v,v,v)};
  const vertex=(i,h,r)=>[Math.sin(i*Math.PI/4)*r,h,Math.cos(i*Math.PI/4)*r];
  for(let i=0;i<8;i++){
    const a=vertex(i,.19,1),b=vertex(i+1,.19,1),u=vertex(i+.5,.72,.53),v=vertex(i+1.5,.72,.53);
    facet([0,-1,0],b,a,i%2?.42:.85);
    facet(a,b,u,i%2?1.4:.7);facet(u,b,v,i%2?.55:1.85);facet(u,v,[0,.72,0],1.35);
  }
  cut.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  cut.setAttribute('color',new T.Float32BufferAttribute(facets,3));cut.computeVertexNormals();
  let treasure;
  const ready=()=>treasure ||= loadTreasure();
  // Batched bodies, halos and glints for every tier.
  function gems(max=320){
    const o=new T.Group(),hues=[0x35f0d8,0xffc23d,0xff4b92,0xbd6aff].map(k=>new T.Color(k));
    const body=new T.InstancedMesh(cut,std(0xffffff,.14,.15,{vertexColors:true,flatShading:true}),max);
    body.material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*.42+vec3(.8)*pow(1.-abs(normal.z),5.);')};
    const stars=glints(o,max+96);
    body.setColorAt(0,hues[0]); // Compile the instanced shader even in an empty lobby.
    ready().then(parts=>{
      if(!parts)return;
      body.geometry=parts.Brilliant;body.material.dispose();body.material=prism();
    });
    body.castShadow=!limited;body.frustumCulled=false;o.add(body);
    const geo=new T.BufferGeometry(),at=new Float32Array(max*3),tone=new Float32Array(max*3);
    geo.setAttribute('position',new T.BufferAttribute(at,3));geo.setAttribute('color',new T.BufferAttribute(tone,3));
    const shine=new T.Points(geo,new T.PointsMaterial({map:halo,size:.95,vertexColors:true,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    shine.frustumCulled=false;o.add(shine);scene.add(o);
    const pose=new T.Object3D();let n=0;
    let clock=0,quiet=false;
    return {
      begin(t=0,gentle=false){n=0;clock=t;quiet=gentle},
      release(cx,cz,x,z,y,age,tier,turn){
        if(quiet){this.put(x,y,z,tier,turn);return}
        if(age<150)return;
        const f=Math.min(1,(age-150)/270);
        const travel=1-(1-f)**2,arc=3.95+.8*(x-cx);
        this.put(cx+(x-cx)*travel,y+(.91-y)*(1-f)+arc*f*(1-f),cz+(z-cz)*travel,tier,turn+Math.PI*2*f,Math.min(1,f*2.5)*(.46+.54*T.MathUtils.smoothstep(f,.58,1)));
      },
      collect(x,y,z,tier,turn,age){
        if(quiet||age<0||age>480)return;
        const f=age/480;
        if(f<.48)this.put(x,y+.82*f,z,tier,turn+f*5,1-T.MathUtils.smoothstep(f,.08,.48));
        for(let i=0;i<9;i++){
          const a=i*2.4,r=(.33+.11*(i%4))*Math.sqrt(f);
          stars.add(x+Math.sin(a)*r,y+f*(1.8-.18*(i%5))-f*f,z+Math.cos(a)*r,.56*Math.sin(f*Math.PI));
        }
      },
      put(x,y,z,tier,turn,scale=1){
        if(n>=max)return;
        pose.position.set(x,y,z);pose.rotation.set(.12,turn,.08);const k=[.92,1.12,1.35,1.53][tier]*scale;
        if(!quiet){
          const a=turn+.41,h=Math.max(0,Math.cos(clock*3.8+x*2.3+z));
          stars.add(x+.26*k*Math.sin(a),y+.085*k,z+.26*k*Math.cos(a),.64*h**5);
        }
        pose.scale.set(.25*k,.34*k,.25*k);pose.updateMatrix();
        body.setMatrixAt(n,pose.matrix);body.setColorAt(n,hues[tier]);hues[tier].toArray(tone,n*3);at.set([x,y,z],n*3);n++;
      },
      end(){stars.flush();body.count=n;geo.setDrawRange(0,n);body.instanceMatrix.needsUpdate=true;if(body.instanceColor)body.instanceColor.needsUpdate=true;geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true}
    };
  }
  function chest(){
    const o=new T.Group();
    add(o,box,wood,0,.32,0,1.25,.62,.82);
    const lid=drum(.41,.41,1.25,20);lid.rotateZ(Math.PI/2);add(o,lid,wood,0,.62,0,1,.72,1);
    for(const x of [-.5,0,.5]){add(o,box,gold,x,.32,0,.13,.66,.88);const strap=drum(.44,.44,.13,20);strap.rotateZ(Math.PI/2);add(o,strap,gold,x,.62,0,1,.74,1)}
    add(o,box,dark,0,.52,.45,.3,.32,.08);add(o,ball,lit(0xffd873),0,.52,.5,.055,.055,.05);
    glow(o,0xffc865,2.1,0,.7,0,.28);cast(o);animateChest(o,ready(),glow,beam,limited);return o;
  }
  let arsenal,loading;
  function armouryReady(){
    return loading ||= loadArmoury(limited).then(result=>arsenal=result);
  }
  function crate(){
    const o=new T.Group(),tone=0x8cfcff;
    add(o,drum(.42,.55,.16,6),dark,0,.08,0);add(o,drum(.36,.36,.03,24),lit(tone),0,.18,0);
    o.core=new T.Group();o.core.position.y=.85;o.add(o.core);
    add(o.core,box,white,0,0,0,.5,.5,.5);for(const y of [-.17,.17])add(o.core,box,gold,0,y,0,.54,.07,.54);
    add(o.core,box,lit(tone),0,0,0,.53,.12,.53);
    cast(o);
    const oldBase=o.children.filter(c=>c!==o.core);
    const aura=glow(o,tone,1.8,0,.85,0,.4),column=beam(o,tone,.35,1.7,.35);
    armouryReady().then(parts=>{
      if(!parts)return;
      o.remove(...oldBase);o.add(parts.mesh('Pedestal'));
      o.core.clear();o.core.add(parts.mesh('Cache'));
    });
    o.pose=(c,t,now,near,quiet)=>{
      const age=c?.wait?now-(c.wait-16000):Infinity;
      const out=quiet?1:T.MathUtils.smoothstep(age,0,260);
      o.visible=!c?.wait||!!c.exposed||out<1;
      if(!o.visible)return;
      const lift=quiet?0:near*.115+.055*Math.sin(t*2.6);
      o.core.position.y=.84+lift+(c?.wait&&!quiet?.18*Math.sin(out*Math.PI):0);
      o.core.rotation.y=quiet?.48:t+near*.6+(c?.wait?out*1.57:0);
      o.core.scale.setScalar(c?.wait?1-out:1+near*.09);
      aura.material.opacity=(.33+.32*near)*(c?.wait&&!c.exposed?1-out:1);
      column.material.uniforms.uPower.value=aura.material.opacity;
    };
    return o;
  }
  // Everything that can be carried. Handles run along −z so a grip fits all.
  const steel=std(0xc9d3df,.24,.95),grip=std(0x4a2f22,.85),shaft=std(0x7a4f32,.7);
  // The two halves share their shell and latches with the handheld case.
  const mint=lit(0x76ffdb), enamel=std(0xd63839,.32,.25);
  function shell(parent,side){
    const wing=new T.Group();parent.add(wing);
    add(wing,box,enamel,0,0,0,.168,.22,.164);
    add(wing,box,white,side*.052,0,0,.026,.23,.17);
    for(const z of [-1,1]){
      add(wing,box,dark,side*.052,.062,.087*z,.038,.046,.013);
      add(wing,box,gold,side*.052,.067,.095*z,.023,.022,.008);
      add(wing,box,white,-side*.055,0,.085*z,.058,.033,.01);
      add(wing,box,white,-side*.074,0,.085*z,.02,.112,.01);
    }
    add(wing,box,dark,0,.13,0,.027,.053,.03);
    add(wing,box,grip,-side*.042,.155,0,.093,.03,.032);
    add(wing,box,grip,side*.083,0,0,.016,.2,.16);
    for(const z of [-1,1]){
      add(wing,box,gold,side*.052,.021,z*.091,.037,.024,.009);
      add(wing,box,mint,side*.052,.021,z*.099,.028,.011,.007);
    }
    wing.position.x=.085*side;
    return wing;
  }
  function station(){
    const mint=lit(0x76ffdb);
    const root=new T.Group(),body=new T.Group(),core=new T.Group(),field=new T.Group();
    root.add(body,field);body.add(core);
    const wings=[shell(body,-1),shell(body,1)];
    add(body,drum(.096,.115,.04,8),dark,0,-.095);
    add(core,drum(.061,.083,.18,8),steel);
    add(core,drum(.064,.064,.085,8),mint,0,.038);
    add(core,drum(.09,.09,.028,8),gold,0,.102);
    for(const y of [-.045,.005,.062])add(core,drum(.074,.074,.012,12),gold,0,y);
    const plus=new T.Group();core.add(plus);
    add(plus,new T.TorusGeometry(.108,.008,6,24),gold,0,0,0);
    add(plus,new T.TorusGeometry(.123,.004,6,24),mint,0,0,0);
    add(plus,box,mint,0,0,0,.155,.048,.045);
    add(plus,box,mint,0,0,0,.048,.155,.045);
    const halo=glow(plus,0x28ffc5,.48);
    const radius=vaultSimulation.FIELD.radius;
    const ring=(a,b,mat,h)=>add(field,new T.RingGeometry(a,b,64),mat,0,h,0,1,1,1,-Math.PI/2);
    const tint=lit(0x16ebac,{transparent:true,opacity:.14,depthWrite:false});
    ring(0,radius,tint,.025);
    ring(radius-.075,radius,mint,.055);
    // Register the emitter, inner collar and perimeter on the same origin.
    ring(.87,.94,mint,.058);
    const nodes=new T.InstancedMesh(new T.OctahedronGeometry(1),mint,12);
    nodes.frustumCulled=false;field.add(nodes);
    const pose=new T.Object3D();
    const wave=ring(radius-.085,radius,lit(0xffe599,{transparent:true,depthWrite:false}),.075);
    let activated=null;
    cast(root);
    root.traverse(m=>{m.castShadow=false});
    const ease=x=>{const f=Math.max(0,Math.min(x,1));return f*f*(3-2*f)};
    root.pose=(s,now,friendly,healing=false,gentle=false)=>{
      if(!healing)activated=null;
      else if(activated===null)activated=now;
      const color=friendly?0x76ffdb:0xff9857;
      mint.color.setHex(color);halo.material.color.setHex(color);
      tint.color.setHex(friendly?0x16ebac:0xff7621);wave.material.color.setHex(friendly?0xffe599:color);
      const ms=now-s.active+vaultSimulation.FIELD.setup;
      const flight=ease((ms-85)/365),open=ease((ms-440)/310),rise=ease((ms-570)/255);
      const pulse=healing&&!gentle?((now-activated)%960)/960:0;
      root.position.set(s.x,s.y,s.z);root.rotation.y=s.angle;
      body.visible=ms>=85;body.position.set(0,.265,0);
      // Convert the launch offset into the station's local frame.
      if(flight<1){
        const x=(s.fromX-s.x)*(1-flight),z=(s.fromZ-s.z)*(1-flight);
        body.position.x=x*Math.cos(s.angle)-z*Math.sin(s.angle);
        body.position.z=z*Math.cos(s.angle)+x*Math.sin(s.angle);
      }
      body.position.y+=(s.fromY-s.y-.265)*(1-flight)+.56*Math.sin(Math.PI*flight);
      body.rotation.x=.52*Math.sin(Math.PI*flight);
      body.scale.setScalar(1.1+1.12*flight);
      for(let i=0;i<2;i++){
        const side=i*2-1,wing=wings[i];
        wing.position.x=side*(.085+.177*open);
        wing.position.y=-.03*open;
        wing.rotation.z=-side*open*Math.PI/2;
      }
      core.visible=open>.18;core.scale.y=Math.max(.02,rise);core.position.y=.05*rise;
      plus.rotation.y=gentle?0:.44*Math.sin(ms*.003);
      plus.position.y=.24+(gentle?0:.023*Math.sin(ms*.006));
      halo.material.opacity=healing?.94:.58;
      field.visible=ms>670;field.scale.setScalar(ease((ms-670)/230));
      wave.visible=healing&&!gentle;
      wave.scale.setScalar(.27+.73*pulse);wave.material.opacity=1-pulse;
      tint.opacity=healing?.24:.11;
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        const lift=healing?(gentle?.7:.65+.35*Math.cos(a*3-pulse*2*Math.PI)):0;
        pose.position.set(Math.sin(a)*(radius-.24),.095+.26*lift,Math.cos(a)*(radius-.24));
        pose.rotation.set(lift*1.48,a,0,'YXZ');
        pose.scale.set(.104,.061,.21+.06*lift);
        pose.updateMatrix();nodes.setMatrixAt(i,pose.matrix);
      }
      nodes.instanceMatrix.needsUpdate=true;
    };
    return root;
  }
  // The handheld and deployed devices share a bevelled pressure plate.
  let mineTemplate;
  function landmine(){
    if(mineTemplate)return mineTemplate.clone();
    const o=new T.Group(),amber=lit(0xffae23),sensor=lit(0xff3548);
    add(o,drum(.28,.32,.11,12),dark,0,.055);
    add(o,drum(.29,.3,.026,12),gold,0,.105);
    add(o,drum(.21,.275,.067,12),dark,0,.15);
    add(o,drum(.165,.18,.03),amber,0,.19);
    add(o,ball,sensor,0,.205,0,.135,.048,.135);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=Math.sin(a),z=Math.cos(a);
      add(o,box,gold,x*.31,.052,z*.31,.085,.092,.098,0,a);
      add(o,box,amber,x*.235,.161,z*.235,.043,.022,.062,.42,a);
    }
    mineTemplate=cast(o);
    return mineTemplate.clone();
  }
  function mine(){
    const root=new T.Group(),body=landmine();
    const light=lit(0xffb51f,{transparent:true,depthWrite:false,side:T.DoubleSide});
    const ring=add(root,new T.RingGeometry(.95,1,40),light,0,.025,0,1,1,1,-Math.PI/2);
    const beacon=add(root,ball,light,0,.37,0,.13,.07,.13);
    root.add(body);
    root.pose=(age,delay,friendly,gentle)=>{
      const flying=age<0,armed=age>=delay,progress=Math.min(1,Math.max(0,age/delay));
      const pulse=armed&&!gentle?.5+.5*Math.cos(age*.013):1;
      body.scale.setScalar(flying?1:1.5);
      body.rotation.x=flying&&!gentle?age/565*Math.PI*2:0;
      ring.visible=beacon.visible=!flying;
      ring.scale.setScalar(.5+.65*progress);
      light.color.setHex(!armed?0xffbc30:friendly?0x45ffdd:0xff293e);
      light.opacity=.42+.52*pulse;
      beacon.scale.y=.045+.04*pulse;
    };
    return root;
  }
  function gear(kind){
    if(kind==='mine')return landmine();
    if(arsenal)return arsenal.gear(kind);
    const o=new T.Group();
    // Articulated groups stay separate when the static pieces are fused.
    function hinge(axis,sign=1){
      const part=new T.Group();part.name='hinge';part.userData={axis,sign};o.add(part);return part;
    }
    if(kind==='spear'){
      add(o,drum(.021,.024,1.7,12),shaft,0,0,-.35,1,1,1,Math.PI/2);
      for(const z of [.1,-.02,-.14])add(o,drum(.028,.028,.05,12),grip,0,0,z,1,1,1,Math.PI/2);
      add(o,drum(.034,.03,.16,12),gold,0,0,-1.18,1,1,1,Math.PI/2);
      const blade=new T.CylinderGeometry(0,.075,.42,4);blade.rotateY(Math.PI/4);add(hinge('z',-1),blade,steel,0,0,-1.4,1,1,.34,-Math.PI/2);
      add(o,new T.ConeGeometry(.03,.09,10),gold,0,0,.53,1,1,1,Math.PI/2);
      for(const x of [-1,1])add(o,box,std(0xb5312f,.9),x*.03,-.05,-1.08,.018,.13,.05,0,0,x*.25);
    }
    if(kind==='hammer'){
      add(o,drum(.026,.03,.86,12),shaft,0,0,-.24,1,1,1,Math.PI/2);
      for(const z of [.08,-.02,-.12])add(o,drum(.034,.034,.06,12),grip,0,0,z,1,1,1,Math.PI/2);
      add(o,box,stone,0,0,-.68,.42,.25,.25);
      for(const side of [-1,1]){
        const cap=hinge('x',side);
        add(o,box,lit(0xffb441),side*.21,0,-.68,.09,.215,.215);
        add(cap,box,steel,side*.21,0,-.68,.07,.29,.29);
        add(cap,box,gold,side*.21,0,-.68,.045,.30,.3);
        add(cap,box,dark,side*.25,0,-.68,.022,.23,.23);
        add(cap,box,lit(0xffbf4b),side*.264,0,-.68,.01,.105,.105,Math.PI/4);
      }
      add(o,box,gold,0,0,-.68,.09,.28,.28);add(o,box,lit(0xffa347),0,.13,-.68,.05,.03,.14);
    }
    if(kind==='bomb'){
      add(o,ball,std(0x262c38,.32,.7),0,.03,-.06,.115,.115,.115);add(o,new T.TorusGeometry(.116,.012,8,28),gold,0,.03,-.06,1,1,1,Math.PI/2);
      add(o,drum(.024,.024,.07,12),gold,0,.147,-.06);add(hinge('y'),drum(.035,.04,.05,12),steel,0,.145,-.06);add(o,drum(.008,.008,.07,6),shaft,.01,.19,-.06,1,1,1,0,0,-.4);
      add(o,ball,lit(0xffb14a),.025,.23,-.06,.02,.02,.02);
    }
    if(kind==='hook'){
      add(o,box,dark,0,0,-.1,.075,.1,.3);add(o,drum(.055,.055,.09,18),steel,0,.03,-.02,1,1,1,0,0,Math.PI/2);
      add(o,drum(.03,.036,.26,14),steel,0,.01,-.34,1,1,1,Math.PI/2);add(o,box,lit(0x6ff0ff),0,.056,-.13,.02,.012,.16);
      for(let i=0;i<3;i++){const a=i*2.094;add(hinge('z',-1),box,gold,Math.sin(a)*.045,.01+Math.cos(a)*.045,-.45,.016,.016,.11,Math.cos(a)*.5,Math.sin(a)*-.5)}
      add(o,box,grip,0,-.08,.0,.045,.13,.06,.25);
    }
    if(kind==='medkit'){shell(o,-1);shell(o,1)}
    if(kind==='rocket'){
      const paint=std(0xd9472f,.4,.2);
      add(o,drum(.06,.065,.28,18),white,0,.02,-.12,1,1,1,Math.PI/2);add(o,new T.ConeGeometry(.062,.13,18),paint,0,.02,-.32,1,1,1,-Math.PI/2);
      for(let i=0;i<3;i++){const a=i*2.094;const fin=hinge('fin');fin.rotation.z=-a;fin.position.set(Math.sin(a)*.055,.02+Math.cos(a)*.055,0);add(fin,box,paint,0,.028,0,.014,.07,.09)}
      add(o,drum(.05,.036,.05,16),steel,0,.02,.04,1,1,1,Math.PI/2);
    }
    if(kind==='magnet'){
      const paint=std(0xd13b33,.38,.25),arc=new T.TorusGeometry(.085,.032,12,22,Math.PI);arc.rotateX(Math.PI/2);
      add(o,arc,paint,0,.02,-.1);
      for(const x of [-.085,.085]){const leg=drum(.032,.032,.1,14);leg.rotateX(Math.PI/2);add(o,leg,paint,x,.02,-.15);add(o,drum(.024,.024,.09,12),dark,x,.02,-.225,1,1,1,Math.PI/2);const tip=drum(.033,.033,.045,14);tip.rotateX(Math.PI/2);add(hinge('z',-1),tip,steel,x,.02,-.22)}
    }
    if(kind==='bubble'){add(o,ball,std(0x8af3ff,.05,.1,{emissive:0x1c93a8,emissiveIntensity:.5}),0,.05,-.07,.1,.1,.1);const orbit=hinge('roll');orbit.position.set(0,.05,-.07);add(orbit,new T.TorusGeometry(.11,.009,8,28),gold,0,0,0,.98,1,.98,.7);add(orbit,ball,mint,.11,0,0,.018,.018,.018)}
    if(kind==='banana'){const b=new T.TorusGeometry(.13,.03,10,18,2.1);add(o,b,std(0xffd52e,.55),-.02,-.05,-.08,1,1,1,0,.5,.5)}
    return cast(o);
  }
  // A gloved hand with real joints: four fingers and a thumb, posed by curl.
  // Each pose is fused, so both hands together cost only a few draws.
  const capsule=new T.CapsuleGeometry(1,1,5,10);
  function hand(side,skin,glove,armour){
    const o=new T.Group();o.poses={};
    const bone=(parent,mat,r,l)=>add(parent,capsule,mat,0,0,-l/2,r,l*.72,r*.92,Math.PI/2);
    for(const [name,curl,thumb] of [['fist',1.42,1.05],['grip',1.2,.85],['open',.42,.35]]){
      const g=new T.Group();o.add(g);o.poses[name]=g;
      // Palm, heel and the raised back of the hand.
      add(g,ball,glove,0,-.004,-.005,.047,.026,.055);add(g,ball,glove,side*-.016,-.012,.018,.03,.026,.036);
      add(g,ball,armour,0,.012,.004,.037,.021,.04,-.08);add(g,ball,gold,0,.031,.006,.009,.005,.009);
      for(let i=0;i<4;i++){
        const root=new T.Group(),x=(i-1.5)*.0215*side,len=[.94,1.06,1,.8][i];
        root.position.set(x,.006-.003*Math.abs(i-1.4),-.047+.004*Math.abs(i-1.2));root.rotation.set(-curl*(.92+.05*i),-x*(name==='open'?2.2:.7),0);g.add(root);
        add(root,ball,armour,0,.005,.002,.0125,.011,.0125);
        bone(root,glove,.0105,.040*len);
        const mid=new T.Group();mid.position.z=-.038*len;mid.rotation.x=-curl*1.05;root.add(mid);bone(mid,glove,.0098,.030*len);
        const tip=new T.Group();tip.position.z=-.028*len;tip.rotation.x=-curl*.62;mid.add(tip);bone(tip,skin,.0088,.025*len);
      }
      const t0=new T.Group();t0.position.set(-side*.038,-.008,.008);t0.rotation.set(-.35-thumb*.3,side*(.75-thumb*.75),0);g.add(t0);
      bone(t0,glove,.0135,.044);
      const t1=new T.Group();t1.position.z=-.042;t1.rotation.set(-thumb*.35,-side*thumb*.95,0);t0.add(t1);bone(t1,skin,.0112,.032);
      fuse(g);
    }
    // Wrist, bracer and sleeve run back out of the frame.
    const arm=new T.Group();o.add(arm);
    const cyl=(a,b,l,m,z)=>add(arm,drum(a,b,l,18),m,0,-.004,z,1,1,.84,Math.PI/2);
    cyl(.031,.029,.05,glove,.066);cyl(.043,.036,.03,armour,.09);cyl(.056,.044,.19,glove,.195);
    add(arm,ball,armour,0,.02,.185,.047,.036,.09,-.07);add(arm,ball,gold,0,.054,.185,.008,.006,.05,-.07);
    for(const z of [.13,.245]){const b=new T.TorusGeometry(z<.2?.048:.056,.006,8,24);add(arm,b,gold,0,-.004,z,1,.86,1)}
    cyl(.060,.055,.42,o.sleeve=std(0x2c5f7c,.92),.48);
    fuse(arm);o.arm=arm;
    o.pose=name=>{for(const [key,g] of Object.entries(o.poses))g.visible=key===name};o.pose('open');
    return o;
  }
  function spearWake(parent){
    const wake=new T.Group();parent.add(wake);
    const edge=lit(0x65f0ff),core=lit(0xfff5c7);
    const blade=new T.ConeGeometry(.095,1.8,6);
    // Four swept fins leave a visible silhouette even when seen end-on.
    for(let i=0;i<4;i++){
      const fin=new T.Group();fin.rotation.z=i*Math.PI/2;wake.add(fin);
      add(fin,blade,edge,0,.55,.52,1,1,.68,.99);
      add(fin,blade,core,0,.5,.52,.45,.84,.6,.99);
    }
    add(wake,new T.TorusGeometry(.84,.024,6,32),edge,0,0,.85);
    glow(wake,0x48daff,2.8,0,0,.95,.6);
    return wake;
  }
  function peel(){
    const o=new T.Group(),skin=std(0xffd52e,.55),core=std(0xfff1b8,.7);
    // Broad curled strips taper to a dark tip. Pivot each at the stem.
    const points=[],index=[];
    for(let i=0;i<=10;i++){
      const u=i/10,w=.085*Math.sin(Math.PI*(.08+.91*u))**.65;
      const h=.255*(1-u)**3+.074*Math.pow(u,6);
      for(const side of [-1,0,1])points.push(side*w,h+.024*Math.abs(side),.47*u);
      if(i)for(let j=0;j<2;j++){
        const k=(i-1)*3+j;index.push(k,k+3,k+1,k+1,k+3,k+4);
      }
    }
    const strip=new T.BufferGeometry();
    strip.setAttribute('position',new T.Float32BufferAttribute(points,3));
    strip.setIndex(index);strip.computeVertexNormals();
    const outer=std(0xffb20c,.48,0,{side:T.BackSide});
    // Share three draws across the four strips, including the dark tips.
    const layers=[new T.InstancedMesh(strip,outer,4),new T.InstancedMesh(strip,skin,4),new T.InstancedMesh(ball,grip,4)];
    o.add(...layers);
    const leaf=new T.Object3D(),tip=new T.Object3D();
    tip.position.set(0,.077,.465);tip.scale.set(.021,.016,.028);leaf.add(tip);
    let last;
    function unfold(spread){
      if(last===spread)return;
      last=spread;
      for(let i=0;i<4;i++){
        leaf.rotation.set((1-spread)*-1.26,i*Math.PI/2,0,'YXZ');
        leaf.updateMatrixWorld(true);
        for(const layer of layers)layer.setMatrixAt(i,layer===layers[2]?tip.matrixWorld:leaf.matrixWorld);
      }
      for(const layer of layers){layer.instanceMatrix.needsUpdate=true;layer.boundingSphere=null}
    }
    unfold(1);
    add(o,drum(.042,.075,.215,8),core,0,.275,0);
    add(o,drum(.045,.045,.038,8),grip,0,.386,0);
    add(o,drum(.058,.06,.05,8),gold,0,.324,0);
    add(o,new T.RingGeometry(.51,.55,36),lit(0xffd645),0,.02,0,1,1,1,-Math.PI/2);
    const root=new T.Group();root.unfold=unfold;root.skin=cast(o);root.fruit=gear('banana');
    root.fruit.scale.setScalar(1.65);root.add(root.skin,root.fruit);
    return root;
  }
  // Swelling canvas sack, tied with rope and stuffed with coins.
  function sack(){
    const o=new T.Group(),body=new T.SphereGeometry(1,22,18),p=body.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),a=Math.atan2(p.getX(i),p.getZ(i)),pinch=y>.45?1-(y-.45)*1.15:1,fold=1+.05*Math.sin(a*9)*Math.max(0,y+.2);
      p.setXYZ(i,p.getX(i)*pinch*fold,y>.45?y*1.12:y*.92,p.getZ(i)*pinch*fold);
    }
    body.computeVertexNormals();add(o,body,cloth);
    add(o,new T.TorusGeometry(.42,.075,8,20),std(0x6d4326,.9),0,.86,0,1,1,1,Math.PI/2);
    add(o,new T.ConeGeometry(.5,.45,14,1,true),std(0xc79a63,.95,0,{side:T.DoubleSide}),0,1.12,0,1,1,1,Math.PI);
    o.coins=new T.Group();o.add(o.coins);
    for(let i=0;i<9;i++)add(o.coins,drum(.15,.15,.045,16),gold,Math.sin(i*2.4)*.22,1.24+.03*(i%3),Math.cos(i*2.4)*.22,1,1,1,i*.7,0,i*.5);
    add(o,drum(.3,.3,.02,20),gold,0,.02,.97,1,1,1,Math.PI/2);
    return cast(o);
  }
  // A stone colossus: slow, loud, and always clear about its next swing.
  return {armouryReady,get treasureReady(){return ready()},add,box,ball,drum,cast,glow,beam,crown,gems,chest,crate,gear,station,hand,spearWake,peel,mine,sack,gold,dark,white,std,lit};
}
