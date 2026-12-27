// Moving things: treasure, the Guardian, the airship and carried items.
import * as T from '/vendor/three-0.170.0.module.min.js';

export function props(scene,kit,limited){
  const {bevel,boulders}=kit;
  const std=(color,roughness=.6,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  const lit=(color,extra={})=>new T.MeshBasicMaterial({color,toneMapped:false,...extra});
  const gold=std(0xffb54a,.24,1),dark=std(0x343c50,.45,.7),white=std(0xf7f1e5,.45,.1),wood=std(0xffffff,.75,0,{map:kit.M.wood.map}),
    stone=std(0xb9ab9c,.8,0,{map:kit.M.panel.map,normalMap:kit.M.panel.normalMap}),moss=std(0x7a9a45,1),red=std(0xb5312f,.6),cloth=std(0xb98a55,.95);
  const box=bevel(1,1,1,.07),ball=new T.SphereGeometry(1,20,14),drum=(a,b,h,n=24)=>new T.CylinderGeometry(a,b,h,n);
  // Rigid pieces that share a material become one draw.
  function fuse(o){
    for(const child of [...o.children])if(child.isGroup)fuse(child);
    const sets=new Map();
    for(const m of o.children)if(m.isMesh&&!m.children.length&&!m.material.transparent&&m.material.type!=='ShaderMaterial'){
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
  const cut=new T.OctahedronGeometry(1,0);cut.computeVertexNormals();
  // All loose gems share two draws: faceted bodies and their soft light.
  function gems(max=160){
    const o=new T.Group(),hues=[0x35f0d8,0xffc23d,0xff4b92].map(k=>new T.Color(k));
    const body=new T.InstancedMesh(cut,std(0xffffff,.08,.05,{flatShading:true}),max);
    body.material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*.2;')};
    body.castShadow=!limited;body.frustumCulled=false;o.add(body);
    const geo=new T.BufferGeometry(),at=new Float32Array(max*3),tone=new Float32Array(max*3);
    geo.setAttribute('position',new T.BufferAttribute(at,3));geo.setAttribute('color',new T.BufferAttribute(tone,3));
    const shine=new T.Points(geo,new T.PointsMaterial({map:halo,size:1.35,vertexColors:true,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    shine.frustumCulled=false;o.add(shine);scene.add(o);
    const pose=new T.Object3D();let n=0;
    return {
      begin(){n=0},
      put(x,y,z,tier,turn){
        if(n>=max)return;
        pose.position.set(x,y,z);pose.rotation.y=turn;const k=[.92,1.12,1.35][tier];pose.scale.set(.24*k,.36*k,.24*k);pose.updateMatrix();
        body.setMatrixAt(n,pose.matrix);body.setColorAt(n,hues[tier]);hues[tier].toArray(tone,n*3);at.set([x,y,z],n*3);n++;
      },
      end(){body.count=n;geo.setDrawRange(0,n);body.instanceMatrix.needsUpdate=true;if(body.instanceColor)body.instanceColor.needsUpdate=true;geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true}
    };
  }
  function chest(){
    const o=new T.Group();
    add(o,box,wood,0,.32,0,1.25,.62,.82);
    const lid=drum(.41,.41,1.25,20);lid.rotateZ(Math.PI/2);add(o,lid,wood,0,.62,0,1,.72,1);
    for(const x of [-.5,0,.5]){add(o,box,gold,x,.32,0,.13,.66,.88);const strap=drum(.44,.44,.13,20);strap.rotateZ(Math.PI/2);add(o,strap,gold,x,.62,0,1,.74,1)}
    add(o,box,dark,0,.52,.45,.3,.32,.08);add(o,ball,lit(0xffd873),0,.52,.5,.055,.055,.05);
    glow(o,0xffc865,2.1,0,.7,0,.28);return cast(o);
  }
  function crate(weapon){
    const o=new T.Group(),tone=weapon?0xff7a4d:0x6ff0ff;
    add(o,drum(.42,.55,.16,6),dark,0,.08,0);add(o,drum(.36,.36,.03,24),lit(tone),0,.18,0);
    o.core=new T.Group();o.core.position.y=.85;o.add(o.core);
    add(o.core,box,weapon?dark:white,0,0,0,.5,.5,.5);for(const y of [-.17,.17])add(o.core,box,weapon?std(0xb5402c,.5,.3):gold,0,y,0,.54,.07,.54);
    add(o.core,box,lit(tone),0,0,0,.53,.12,.53);
    glow(o,tone,1.8,0,.85,0,.4);beam(o,tone,.35,1.7,.35);return cast(o);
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
    const plus=new T.Group();core.add(plus);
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
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      add(field,box,mint,Math.sin(a)*1.16,.06,Math.cos(a)*1.16,.034,.012,.45,0,a);
      add(field,box,mint,Math.sin(a)*3.16,.06,Math.cos(a)*3.16,.055,.012,.42,0,a);
    }
    const wave=ring(radius-.04,radius,lit(0x74ffca,{transparent:true,depthWrite:false}),.05);
    const sparks=new T.Group();field.add(sparks);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=Math.sin(a)*2.65,z=Math.cos(a)*2.65;
      add(sparks,box,mint,x,0,z,.16,.05,.044,0,a);
      add(sparks,box,mint,x,0,z,.05,.16,.044,0,a);
    }
    cast(root);
    root.traverse(m=>{m.castShadow=false});
    const ease=x=>{const f=Math.max(0,Math.min(x,1));return f*f*(3-2*f)};
    root.pose=(s,now,friendly)=>{
      const color=friendly?0x76ffdb:0xff9857;
      mint.color.setHex(color);halo.material.color.setHex(color);
      tint.color.setHex(friendly?0x16ebac:0xff7621);wave.material.color.setHex(color);
      const ms=now-s.active+vaultSimulation.FIELD.setup;
      const flight=ease((ms-85)/365),open=ease((ms-440)/310),rise=ease((ms-570)/255);
      const pulse=((ms+300)%1500)/1500;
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
      plus.rotation.y=.44*Math.sin(ms*.003);plus.position.y=.24+.023*Math.sin(ms*.006);halo.material.opacity=.6+.22*Math.cos(ms*.007);
      field.visible=ms>670;field.scale.setScalar(ease((ms-670)/230));
      wave.scale.setScalar(pulse);wave.material.opacity=1-pulse;
      sparks.position.y=.12+.54*pulse;sparks.rotation.y=ms*.00045;
      tint.opacity=.13+.035*Math.cos(ms*.005);
    };
    return root;
  }
  function gear(kind){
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
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,s=new T.TorusGeometry(.2,.055,6,10,Math.PI*.72);
      add(o,s,skin,Math.sin(a)*.17,.03,Math.cos(a)*.17,1,1,1.5,0,a-Math.PI/2,.35);
    }
    add(o,drum(.035,.06,.17,8),core,0,.26,0);
    add(o,new T.RingGeometry(.51,.55,36),lit(0xffd645),0,.02,0,1,1,1,-Math.PI/2);
    const root=new T.Group();root.skin=cast(o);root.fruit=gear('banana');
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
  function guardian(){
    const o=new T.Group(),rune=lit(0x64ecff),body=new T.Group();o.add(body);body.position.y=1.42;
    add(body,drum(1.08,.72,1.25,8),stone,0,.55,0,1,1,.66,0,Math.PI/8);
    for(const s of [-1,1]){add(body,box,white,s*.52,.86,.56,.92,.62,.2,-.12,s*.18,s*.1);add(body,box,gold,s*.5,.52,.6,.84,.07,.2,-.12,s*.18,s*.1);add(body,box,dark,s*.46,.28,.5,.5,.3,.24,.1,s*.2)}
    add(body,box,white,0,1.08,-.3,1.7,.5,.62,.12);add(body,drum(.72,.6,.42,8),dark,0,-.18,0,1,1,.72);add(body,box,gold,0,-.05,.5,.62,.26,.1);
    for(let i=0;i<5;i++)add(body,boulders[i%3],moss,-.75+i*.37,1.32+.05*(i%2),-.25,.26,.13,.3,0,i);add(body,drum(.32,.32,.12,6),dark,0,.45,.56,1,1,1,Math.PI/2);
    const core=add(body,drum(.2,.2,.14,6),rune,0,.45,.6,1,1,1,Math.PI/2);
    for(const s of [-1,1]){add(body,drum(.4,.62,.5,8),white,s*1.2,1.14,0,1,1,1,0,0,-s*.38);add(body,drum(.64,.66,.08,8),gold,s*1.27,.92,0,1,1,1,0,0,-s*.38);add(body,boulders[1],moss,s*1.14,1.4,-.05,.26,.12,.3)}
    const head=new T.Group();head.position.set(0,1.5,.16);body.add(head);
    add(head,drum(.42,.33,.66,8),stone,0,.12,0,1,1,.95,0,Math.PI/8);add(head,box,white,0,.33,.12,.86,.24,.7,.1);add(head,box,white,0,-.14,.26,.42,.26,.28,-.15);for(const s of [-1,1])add(head,box,white,s*.36,.06,.16,.16,.5,.46,0,s*.2);
    const eyes=[-1,1].map(s=>add(head,box,rune,s*.16,.1,.39,.19,.07,.06,0,0,s*.2));
    add(head,box,dark,0,.1,.33,.62,.17,.08);
    const hat=crown(true);hat.position.y=.66;hat.scale.setScalar(.95);head.add(hat);
    const arms=[-1,1].map(s=>{
      const a=new T.Group();a.position.set(s*1.16,1.02,0);body.add(a);
      add(a,drum(.2,.24,.8,8),dark,0,-.38,0);add(a,drum(.33,.4,.62,8),stone,0,-.82,0);add(a,drum(.42,.44,.1,8),gold,0,-1.12,0);add(a,box,white,0,-1.42,.03,.7,.6,.72);for(let i=0;i<3;i++)add(a,box,stone,(i-1)*.22,-1.68,.2,.2,.3,.4);
      add(a,box,rune,0,-1.4,.4,.3,.12,.05);return a;
    });
    const legs=[-1,1].map(s=>{const l=new T.Group();l.position.set(s*.42,1.3,0);o.add(l);add(l,drum(.25,.29,.6,8),dark,0,-.3,0);add(l,drum(.32,.42,.5,8),stone,0,-.72,0);add(l,box,white,0,-.66,.28,.42,.42,.18,-.1);add(l,box,gold,0,-.95,.04,.72,.07,.76);add(l,box,stone,0,-1.13,.12,.72,.34,.96);return l});
    const aura=glow(o,0x66e8ff,6,0,2,0,.3);
    cast(o);
    const disc=new T.CircleGeometry(1,48);disc.rotateX(-Math.PI/2);
    const danger=new T.Mesh(disc,lit(0xff3b30,{transparent:true,opacity:.35,depthWrite:false}));danger.position.y=.06;scene.add(danger);
    const fill=new T.Mesh(disc,lit(0xff7a3a,{transparent:true,opacity:.5,depthWrite:false}));fill.position.y=.07;scene.add(fill);
    const rimGeo=new T.RingGeometry(.95,1,48);rimGeo.rotateX(-Math.PI/2);
    const rim=new T.Mesh(rimGeo,lit(0xffe0b0,{transparent:true,depthWrite:false}));rim.position.y=.08;scene.add(rim);
    const wave=new T.Mesh(rimGeo,lit(0xffc27a,{transparent:true,depthWrite:false}));wave.position.y=.12;scene.add(wave);
    o.visible=danger.visible=fill.visible=rim.visible=wave.visible=false;scene.add(o);
    const calm=new T.Color(0x64ecff),angry=new T.Color(0xff4a30),now3=new T.Color();
    o.update=(g,now,t,dt)=>{
      o.visible=!!g;
      if(!g){danger.visible=fill.visible=rim.visible=wave.visible=false;return}
      if(!o.ready){o.position.set(g.x,-4,g.z);o.ready=true}
      const k=1-Math.exp(-dt*12),age=(now-g.at)/1000;
      o.position.x+=(g.x-o.position.x)*k;o.position.z+=(g.z-o.position.z)*k;
      o.position.y=g.mode==='rise'?-4.2*Math.pow(Math.max(0,1-age/2.4),2):0;
      o.rotation.y=g.angle;
      const walk=g.mode==='hunt'?Math.sin(g.steps*2.1):0,daze=g.mode==='daze';
      legs.forEach((l,i)=>l.rotation.x=(i?1:-1)*walk*.55);
      let raise=0,lean=0;
      if(g.mode==='wind'){raise=Math.min(1,age/.6);lean=-.12*raise}
      if(g.mode==='rest'){raise=Math.max(0,1-age*7);lean=age<.6?.42:.42*Math.max(0,1-(age-.6)*1.6)}
      arms.forEach((a,i)=>{a.rotation.x=-2.75*raise-(g.mode==='rest'&&age<.6?.9:0)+(i?1:-1)*walk*-.42;a.rotation.z=(i?1:-1)*(daze?.25:.06)});
      body.rotation.x=daze?.5:lean;body.position.y=1.42-(daze?.35:0)+Math.abs(walk)*.05;
      head.rotation.x=daze?.45+.08*Math.sin(t*3):0;head.rotation.z=daze?.15*Math.sin(t*2):0;
      const flinch=g.hit?Math.max(0,1-(now-g.hit)/260):0;body.position.x=Math.sin(t*70)*.07*flinch;
      const heat=g.mode==='wind'?1:g.target?.35:0;
      now3.copy(calm).lerp(angry,heat);if(daze)now3.multiplyScalar(.25);rune.color.copy(now3);aura.material.color.copy(now3);
      aura.material.opacity=daze?.06:.24+.14*heat;hat.visible=!!g.crown;
      const show=g.mode==='wind';
      for(const m of [danger,fill,rim]){m.visible=show;m.position.x=g.x;m.position.z=g.z}
      danger.scale.setScalar(3.05);rim.scale.setScalar(3.05);fill.scale.setScalar(Math.max(.01,3.05*Math.min(1,age/.95)));
      const w=g.slam?(now-g.slam)/420:2;wave.visible=w<1;
      if(w<1){wave.position.x=g.x;wave.position.z=g.z;wave.scale.setScalar(.6+4.2*w);wave.material.opacity=1-w}
    };
    return o;
  }
  // The way home: a striped envelope over a brass and timber gondola.
  function airship(){
    const o=new T.Group(),hull=new T.Group();o.add(hull);
    const n=12,skin=[std(0xfaf3e4,.7),std(0xd4483b,.7)];
    for(let i=0;i<n;i++)add(hull,new T.SphereGeometry(1,5,20,i*Math.PI*2/n,Math.PI*2/n),skin[i%2],0,6.1,0,2.05,3.7,2.05,Math.PI/2);
    for(const z of [-1.7,0,1.7]){const r=2.05*Math.sqrt(1-(z/3.7)**2);add(hull,new T.TorusGeometry(r+.03,.06,8,40),gold,0,6.1,z)}
    for(const [rx,x,y] of [[0,0,1.25],[0,0,-1.25],[1,1.25,0],[1,-1.25,0]])add(hull,box,skin[1],x,6.1+y,-3.2,rx?1.7:.1,rx?.1:1.7,1.1);
    add(hull,box,wood,0,2.15,0,1.75,.65,3.2);add(hull,box,gold,0,2.5,0,1.9,.1,3.35);add(hull,box,wood,0,1.75,0,1.2,.3,2.4);
    for(const x of [-.82,.82])for(const z of [-1.4,-.5,.5,1.4])add(hull,drum(.025,.025,2,6),dark,x*.95,3.5,z,1,1,1,0,0,x>0?-.12:.12);
    const props=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*1.3,2.3,-1.4);hull.add(p);add(p,drum(.16,.2,.5,12),gold,0,0,0,1,1,1,Math.PI/2);const f=new T.Group();f.position.z=-.3;p.add(f);for(let i=0;i<3;i++)add(f,box,dark,Math.sin(i*2.094)*.28,Math.cos(i*2.094)*.28,0,.13,.6,.04,0,0,-i*2.094);return f});
    for(let i=0;i<6;i++)add(hull,ball,lit(0xffd98a),(i%2?1:-1)*.92,2.2,-1.1+Math.floor(i/2)*1.1,.07,.07,.07);
    glow(hull,0xffca72,5,0,2.6,0,.35);cast(hull);
    const light=beam(o,0xffd27a,1.35,9,.55),pad=new T.RingGeometry(1.2,1.42,48);pad.rotateX(-Math.PI/2);
    const ring=add(o,pad,lit(0xffd27a),0,.05,0);
    o.visible=false;scene.add(o);
    o.update=(dock,left,t)=>{
      // It is on the horizon during the last act and berths on the bell.
      const show=dock>=0&&left<75000&&left>0;o.visible=show;if(!show)return;
      const at=vaultMap.docks[dock],away=Math.max(0,(left-vaultMap.DOCK)/33000),out=vaultMap.outward(dock);
      o.position.set(at.x,0,at.z);
      const e=away*away*(3-2*away),d=2.9+e*48,docked=left<vaultMap.DOCK;
      hull.position.set(Math.cos(out)*d,2.3+e*15+.13*Math.sin(t*1.1),Math.sin(out)*d);hull.rotation.y=-out+Math.PI*.5+e*.5;
      hull.rotation.z=.025*Math.sin(t*.8);
      light.visible=ring.visible=docked||left<60000;light.material.uniforms.uPower.value=(docked?.6:.25)+.12*Math.sin(t*5);
      for(const p of props)p.rotation.z=t*(9+e*10);
    };
    return o;
  }
  return {add,box,ball,drum,cast,glow,beam,crown,gems,chest,crate,gear,station,hand,spearWake,peel,sack,guardian,airship,gold,dark,white,std,lit};
}
