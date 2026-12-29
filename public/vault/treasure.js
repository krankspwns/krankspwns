import * as T from '/vendor/three-0.170.0.module.min.js';
import {loadStageGLB} from '/avatars3d/glb-loader.js';

// Keep the same position, index and normal buffers for every finish.
function enamel(source,mythic){
  const g=new T.BufferGeometry(),tone=new T.Color();
  g.setIndex(source.index);
  for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr);
  const colors=g.attributes.color.clone();
  const palette=mythic?
    [0x5414a8,0x1d093f,0x8245ff,0xdb69ff,0xffd0ff,0xb8b2ff,0x67409c,0xfdf4ff]:
    [0xff9a08,0x7c1b08,0xd40a23,0xff4226,0xffd7a8,0xffce3a,0xb94803,0xfff6ba];
  for(let i=0;i<colors.count;i++){
    tone.fromBufferAttribute(colors,i);
    const {r,g,b}=tone;
    const k=b>r&&b>g?(r>.28?4:g>.34?3:b>.62?2:b>.12?0:1)
      :g>.68?7:g>.32?5:6;
    tone.setHex(palette[k]);
    colors.setXYZ(i,tone.r,tone.g,tone.b);
  }
  return g.setAttribute('color',colors);
}

export function loadTreasure(fine=null){
  return loadStageGLB(T,'/models/vault/treasure.glb').then(async({scene})=>{
    scene.updateMatrixWorld(true);
    const parts={};
    for(const name of ['Brilliant','Coffer','Canopy','Seal','Sunflight','Eclipse']){
      scene.getObjectByName(name).traverse(m=>{
        if(m.isMesh)parts[name]=m.geometry.applyMatrix4(m.matrixWorld);
      });
      if(!parts[name])throw Error('Missing treasure part '+name);
    }
    if(fine)await Promise.all(['Coffer','Canopy','Seal','Sunflight','Eclipse'].map(k=>fine.wear(k,parts[k])));
    parts.finishes=['Coffer','Canopy','Seal'].map(k=>[parts[k],enamel(parts[k],false),enamel(parts[k],true)]);
    // Barycentric coordinates let the shader catch light along the cut edges.
    const cut=parts.Brilliant.toNonIndexed(),edges=new Float32Array(cut.attributes.position.count*3);
    for(let i=0;i<edges.length/3;i++)edges[i*3+i%3]=1;
    cut.setAttribute('edge',new T.BufferAttribute(edges,3));
    parts.Brilliant=cut;
    return parts;
  }).catch(e=>{console.warn('Using basic treasure',e);return null});
}

// Simulate internal reflections with a second, mirrored facet and a moving
// studio highlight. Opaque instanced surfaces avoid a scene copy per gem.
export function prism(){
  return new T.ShaderMaterial({vertexColors:true,
    vertexShader:`
      attribute vec3 edge;
      varying vec3 tint,p,bary;
      varying float cut;
      void main(){
        tint=instanceColor;cut=color.r;bary=edge;
        vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
        p=v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 tint,p,bary;
      varying float cut;
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec3 ray=reflect(normalize(p),n);
        vec3 facets=smoothstep(vec3(0.), .69*fwidth(bary),bary);
        float rim=1.-min(facets.x,min(facets.y,facets.z));
        float bounce=abs(sin(ray.x*5.+ray.y*2.+cut*4.));
        float light=pow(max(0.,dot(ray,normalize(vec3(-.52,.81,.25)))),14.);
        float flash=pow(bounce,9.)*.74+light;
        vec3 depth=mix(vec3(.013,.046,.31),vec3(.37,.009,.046),tint.r);
        vec3 rgb=mix(depth,tint*1.16,smoothstep(.12,.91,cut*.8+bounce*.48));
        rgb+=tint*tint*.25*cut;
        rgb+=vec3(.035,.022,.12)*(1.-cut)+flash*(.34+.66*cut)+rim*(.035+.32*cut);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`});
}

// One points batch for the glints and pickup showers across all gems.
export function glints(parent,max){
  const geometry=new T.BufferGeometry();
  const coords=new T.BufferAttribute(new Float32Array(max*3),3);
  const sizes=new T.BufferAttribute(new Float32Array(max),1);
  geometry.setAttribute('position',coords);geometry.setAttribute('size',sizes);
  const stars=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float size;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(size*190./max(.5,-v.z),1.,62.);
      }`,
    fragmentShader:`void main(){
      vec2 q=abs(gl_PointCoord*2.-1.);
      float rays=1.-smoothstep(.05,1.,q.x+q.y+9.*q.x*q.y);
      gl_FragColor=vec4(1.,.97,.86,rays);
    }`
  }));
  stars.frustumCulled=false;parent.add(stars);
  let count=0;
  return {
    add(x,y,z,size){
      if(count>=max||size<.055)return;
      coords.setXYZ(count,x,y,z);sizes.setX(count++,size);
    },
    flush(){
      geometry.setDrawRange(0,count);stars.visible=!!count;
      if(count)coords.needsUpdate=sizes.needsUpdate=true;
      count=0;
    }
  };
}

const slam=160;
const smooth=T.MathUtils.smoothstep;
export function chestKick(age){
  return age<slam?0:.48*(1-smooth(age-slam,0,135));
}

// Fan of fading shafts, one ring and a single instanced batch of five-point stars.
function celebration(model,limited){
  const group=new T.Group(),points=[],colors=[];
  model.add(group);
  for(let i=0;i<12;i++){
    const a=i*2.4,h=1.1+.74*Math.cos(i*3.7),r=.6+.4*Math.sin(i*8);
    points.push(0,0,0);
    for(const edge of [-.2,.2])points.push(r*Math.sin(a+edge),h,r*Math.cos(a+edge));
    colors.push(1,.68,.14,0,0,0,0,0,0);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const light={side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};
  const rays=new T.Mesh(geo,new T.MeshBasicMaterial({...light,vertexColors:true}));
  rays.position.y=.71;
  const ring=new T.Mesh(new T.RingGeometry(.94,1,64),new T.MeshBasicMaterial({...light,color:0xffdb6b}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.075;
  const shape=new T.Shape();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,r=i%2?.52:1;
    if(i)shape.lineTo(r*Math.sin(a),r*Math.cos(a));else shape.moveTo(0,1);
  }
  shape.closePath();
  const count=limited?6:10;
  const stars=new T.InstancedMesh(new T.ExtrudeGeometry(shape,{depth:.12,bevelThickness:.1,bevelSize:.06,bevelSegments:1}),
    new T.MeshStandardMaterial({color:0xffce30,emissive:0xff9700,emissiveIntensity:.78,roughness:.23}),count);
  stars.frustumCulled=false;
  group.add(rays,ring,stars);
  const pose=new T.Object3D(),dust=glints(group,limited?42:90);
  return (ms,quiet,tier)=>{
    group.visible=!quiet&&ms>=0;
    if(!group.visible)return;
    const lunar=tier===2;
    ring.material.color.setHex(lunar?0x96fcff:0xffdb6b);
    stars.material.color.setHex(lunar?0xe4baff:0xffce30);
    stars.material.emissive.setHex(lunar?0xa832ff:0xff9700);
    rays.material.color.setHex(lunar?0xc977ff:0xffffff);
    const wave=1-(1-Math.min(1,ms/354))**3;
    ring.visible=wave<1;
    ring.scale.setScalar(.28+2.12*wave);ring.material.opacity=1-smooth(ms,58,354);
    rays.rotation.y=ms*(lunar?-.008:.0016);
    rays.material.opacity=.69*(1-smooth(ms,238,820));
    stars.count=0;
    for(let i=0;i<count;i++){
      const f=(ms-i%3*22)/(382+59*(i%5));
      if(f<0||f>=1)continue;
      const a=i*2.4+(lunar?f*3:0),r=(1.04+.25*(i%4))*(1-(1-f)**2);
      const x=r*Math.sin(a),y=.77+f*(3.74+.32*(i%3))-3.28*f*f,z=r*Math.cos(a);
      const size=(.105+.034*(i%3))*smooth(f,0,.23)*(1+.36*smooth(f,.63,.84))*(1-smooth(f,.84,1));
      pose.position.set(x,y,z);pose.rotation.set(-.38,a+f*4,f*5+i);
      pose.scale.setScalar(size);pose.updateMatrix();stars.setMatrixAt(stars.count++,pose.matrix);
      if(f>.8)for(let j=0;j<4;j++){
        const u=(f-.8)*5;
        dust.add(x+.29*u*Math.cos(j*1.57),y+.29*u*Math.sin(j*1.57),z,.53*Math.sin(Math.PI*u));
      }
    }
    stars.instanceMatrix.needsUpdate=true;
    for(let i=0;i<(limited?18:48);i++){
      const f=(ms-i%12*30)/580;
      if(f<=0||f>=1)continue;
      const a=i*2.4+f*.47,r=.16+(i%7)*.11+f*.32;
      dust.add(r*Math.sin(a),.73+f*(.75+.21*(i%6)),r*Math.cos(a),(.16+.14*Math.cos(9*f+i))*Math.sin(Math.PI*f));
    }
    dust.flush();
  };
}

// Paint only on damage or respawn. Each nearby chest has one camera-facing label.
function durability(root){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=56;
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const bar=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false}));
  bar.name='Chest health';bar.scale.set(1.55,.34,1);bar.position.y=1.99;
  root.add(bar);
  let last=-1,lastTier=-1;
  return (visible,hp,tier)=>{
    bar.visible=visible;
    if(!visible||hp===last&&tier===lastTier)return;
    lastTier=tier;
    const fraction=hp/(100+tier*50);
    last=hp;ctx.clearRect(0,0,256,56);
    const pill=(x,y,w,h,color)=>{
      ctx.beginPath();ctx.roundRect(x,y,w,h,Math.min(w,h)/2);ctx.fillStyle=color;ctx.fill();
    };
    pill(1,1,254,54,'#ffe09a');pill(4,4,248,48,'#10142f');
    pill(14,19,128,18,'#393354');
    pill(14,19,128*fraction,18,fraction>.5?'#55edff':fraction>.25?'#ffbf42':'#ff546a');
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='900 23px sans-serif';
    ctx.fillText(hp+' HP',195,36);map.needsUpdate=true;
  };
}

export function animateChest(root,ready,glow,beam,limited,fine=null){
  const model=new T.Group(),fallback=[...root.children];
  const shine=glow(model,0xffb328,2.6,0,.86,.23,0);
  const light=beam(model,0xffbc36,.51,1.75,.6);
  light.position.y+=.68;
  const lid=new T.Group(),lock=new T.Group();
  model.add(lid,lock);
  lid.position.set(0,.67,-.47);
  let celebrate,meter,ornament,finish=-1;
  const skins=[];
  ready.then(parts=>{
    if(!parts)return;
    const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.28});fine?.finish(material,{scale:1.5});
    for(const [i,parent] of [model,lid,lock].entries()){
      const geometry=parts.finishes[i];
      const mesh=new T.Mesh(geometry[0],material);
      skins.push({mesh,geometry});
      mesh.castShadow=!limited;mesh.receiveShadow=true;parent.add(mesh);
    }
    ornament=new T.Mesh(parts.Sunflight,material);
    ornament.visible=false;
    lid.add(ornament);
    skins.push({mesh:ornament,geometry:[parts.Sunflight,parts.Sunflight,parts.Eclipse]});
    root.parts=skins.map(s=>s.mesh);
    root.remove(...fallback);root.add(model);
  });
  root.pose=(age,t,quiet,near=0,hp=100,hitAge=Infinity,show=false,tier=0)=>{
    if(ornament&&tier!==finish){
      for(const {mesh,geometry} of skins)mesh.geometry=geometry[tier];
      finish=tier;ornament.visible=tier!==0;
      shine.material.color.setHex(tier===2?0xb96aff:0xffb328);
    }
    if(show&&!meter)meter=durability(root);
    meter?.(show&&age<0,hp,tier);
    const hit=quiet||age>=0||hitAge<0?0:1-smooth(hitAge,0,240);
    model.rotation.z=hit?hit*.16*Math.sin(hitAge*.052):0;
    model.position.y=hit?.095*Math.sin(hitAge*.03)*hit:0;
    const open=age>=0,ms=age-slam;
    const u=open?(quiet?1:smooth(age,85,slam)):0;
    const fade=open?1-smooth(age,800,1100):1;
    // Anchor the bottom to the floor. Distance drives the wind-up without predicting a pickup.
    const wobble=open||quiet?0:near*Math.sin(near*near*24+t*10);
    const spring=quiet||!open?0:-.24*smooth(age,0,58)+.47*smooth(age,58,104)-.29*smooth(age,104,slam)+.06*smooth(ms,56,164);
    root.rotation.z=.093*wobble;
    root.scale.set(fade*(1-.48*spring),fade*(1+spring-.058*Math.abs(wobble)),fade*(1-.48*spring));
    lock.position.set(0,.59-.26*u,.53+.11*Math.sin(Math.PI*u));
    lock.rotation.z=open&&!quiet?smooth(age,0,93)*Math.PI/4:0;
    // Hold just the lid through impact, then settle back on the hinge.
    const settle=Math.max(0,ms-56);
    lid.rotation.x=quiet?-1.83*u:-2.08*u+.25*smooth(settle,0,120)+.22*Math.sin(settle*.03)*Math.exp(-settle/137);
    if(ornament&&tier){
      // Sun wings unfurl on contact. The eclipse crest levitates and spins the seal.
      const pulse=quiet?0:open?Math.sin(Math.PI*smooth(age,0,420)):hit*.32;
      ornament.scale.x=1+(tier===1?.23:.09)*pulse;
      ornament.position.y=tier===2&&!quiet?.047+.034*Math.sin(t*3)+pulse*.18:0;
      if(tier===2)lock.rotation.z+=pulse*Math.PI*2;
    }
    shine.material.opacity=open?u*(quiet?.5:.8+chestKick(age)):quiet?.09:.1+.07*Math.sin(t*3)+near*.25+hit*.85;
    light.visible=open&&u>0;
    light.material.uniforms.uPower.value=u*(quiet?.26:.54);
    if(!celebrate&&ms>=0&&!quiet)celebrate=celebration(model,limited);
    celebrate?.(ms,quiet,tier);
  };
}
