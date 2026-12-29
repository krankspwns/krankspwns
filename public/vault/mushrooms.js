import * as T from '/vendor/three-0.170.0.module.min.js';

const {PAD_COUNT,floor,distance}=vaultMap;
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const tau=2*Math.PI;

// Positive travel extends the spring. Negative travel loads it. The first
// few frames of the jump overlap compression so input never waits for VFX.
function travel(ms){
  if(ms<48)return -.6-.4*ease(0,48,ms);
  if(ms<161)return -1+2*ease(48,161,ms);
  const s=(ms-161)/1000;
  return Math.cos(s*24)*Math.exp(-s*7.8)*(1-ease(510,800,ms));
}

export function mushrooms(world,limited,fine=null){
  const drum=(top,bottom,h,n)=>new T.CylinderGeometry(top,bottom,h,n);
  function instances(name,geo,material,perPad){
    const mesh=new T.InstancedMesh(geo,material,PAD_COUNT*perPad);
    mesh.name=name;mesh.frustumCulled=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    world.add(mesh);
    return mesh;
  }
  const parts=[],normals=[],colors=[];
  function padPart(geo,tint){
    const g=geo.index?geo.toNonIndexed():geo,col=new T.Color(tint);
    parts.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);
    for(let i=0;i<g.attributes.position.count;i++)colors.push(col.r,col.g,col.b);
  }
  // Turned pedestal, fluted stem and rolled cap. Bake the highlight
  // gradient into the same instance as the spots so they squash together.
  function shell(profile,n=28){
    const geo=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n);
    const vertex=geo.attributes.position,attr=[];
    for(let i=0;i<vertex.count;i++){
      const col=new T.Color(profile[i%profile.length][2]);
      attr.push(col.r,col.g,col.b);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(attr,3));
    const g=geo.toNonIndexed();
    parts.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);colors.push(...g.attributes.color.array);
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.27,metalness:.12});
  function body(name,pivot,look=material){
    const geo=new T.BufferGeometry();
    for(const [key,data] of Object.entries({position:parts,normal:normals,color:colors})){
      geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
      data.length=0;
    }
    geo.translate(0,-pivot,0);
    return instances(name,geo,look,1);
  }
  let bases,stems,caps,light=null;const looks={};
  if(fine){carve(true);light=[bases,stems,caps];carve()}else{
    shell([[.79,0,0x944320],[.83,.048,0xffad26],[.81,.11,0xffed91],[.73,.145,0xffb443],
      [.65,.13,0xa94e1a],[.63,.12,0x168b8a],[0,.12,0x043d57]]);
    bases=body('Pedestals',0);
    shell([[.43,.11,0xffa331],[.47,.16,0xffdc75],[.38,.24,0xfff9ca],[.29,.5,0xffc86a],
      [.32,.61,0xf89538],[.36,.73,0xffed96]]);
    stems=body('Stems',.11);
    shell([[.16,.66,0xffc176],[.46,.68,0xffed96],[.82,.73,0xffe4ad],[.87,.78,0xfabba1]]);
    shell([[.84,.73,0x037388],[.91,.79,0x00b4c3],[.92,.88,0x08f2eb],[.84,1.03,0x00cedb],
      [.68,1.17,0x08adcd],[.46,1.26,0x02cde0],[.23,1.31,0x34f6eb],[0,1.325,0x9afffa]]);
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8;
      padPart(new T.SphereGeometry(1,6,4).scale(.034,.034,.237).rotateX(-.21).translate(0,.676,.58).rotateY(a),0xfff1b6);
    }
    for(const [count,r,y,tilt,size] of [[1,0,1.32,0,.163],[6,.518,1.24,.39,.136],[9,.817,1.047,.74,.089]]){
      for(let i=0;i<count;i++){
        const a=i*2*Math.PI/count+r*2;
        padPart(new T.SphereGeometry(1,10,5).scale(size,.035,size).rotateX(tilt).translate(0,y,r).rotateY(a),0xfffee7);
      }
    }
    caps=body('Caps',.73);
  }
  // The HD pad: same height and width, with a carved footing, a fluted stem, real gills and domed spots.
  // `far` is the one seen across the plaza, with an eighth of the triangles.
  function carve(far=false){
    const skin=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.27,metalness:.12}),n=far?22:limited?36:56,dome=(r,flat,w,h)=>new T.SphereGeometry(1,w,h,0,tau,0,tau*.31).scale(r,flat,r);
    const put=(geo,color)=>padPart(geo,color),ball=(r,flat,w=14,h=8)=>new T.SphereGeometry(1,w,h).scale(r,flat,r);
    // Footing: two stepped courses of stone, a gold rope and eight studs.
    shell([[.90,0,0x6b625c],[.92,.035,0x8f867e],[.88,.062,0x9b9187],[.82,.066,0x5a514d],[.815,.104,0x8f867e],[.79,.126,0xa79c90],[.72,.130,0x6a605a],[.66,.120,0x0d6a70],[.40,.122,0x0a4c5c],[0,.122,0x083848]],n);
    for(const [r,y,w] of [[.80,.128,.020],[.665,.128,.026]])put(new T.TorusGeometry(r,w,far?4:8,n).rotateX(-Math.PI/2).translate(0,y,0),0xffb338);
    for(let k=0;k<8;k++){const a=(k+.5)*tau/8;put(ball(.040,.030,far?6:10,far?3:6).translate(0,.074,.862).rotateY(a),0xffc24a);put(new T.OctahedronGeometry(1).scale(.045,.020,.085).translate(0,.134,.733).rotateY(a+tau/16),0x5ff7f0)}
    bases=body('Pedestals',0,looks.base||=fine.finish(skin(),{scale:2.4}));
    // Stem: ribbed, swelling at the foot, with a torn ring under the cap.
    const ribbed=(profile,m)=>{const geo=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),m),p=geo.attributes.position,c=[];
      for(let q=0;q<p.count;q++){const a=Math.atan2(p.getX(q),p.getZ(q)),h=p.getY(q),d=1+.030*Math.cos(a*16)+.022*Math.sin(a*3+h*7),t=new T.Color(profile[q%profile.length][2]).multiplyScalar(.90+.16*Math.cos(a*16));p.setX(q,p.getX(q)*d);p.setZ(q,p.getZ(q)*d);c.push(t.r,t.g,t.b)}
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals();const g=geo.toNonIndexed();parts.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);colors.push(...g.attributes.color.array)};
    ribbed([[.47,.11,0xc98a48],[.485,.15,0xeac383],[.43,.21,0xf6e2b8],[.355,.30,0xfff2d2],[.312,.42,0xfff0cc],[.30,.52,0xf6dcae],[.315,.60,0xe9bf86],[.35,.73,0xd9a468]],n);
    ribbed([[.315,.545,0xffe9c0],[.44,.505,0xf6d49a],[.475,.475,0xe2ad68],[.44,.498,0xb97f45],[.315,.53,0x9a6636]],n);
    stems=body('Stems',.11,looks.stem||=fine.finish(skin(),{kind:'cap',scale:3}));
    // Cap: dark well, radial gills, rolled lip, then a dome that is never quite round.
    shell([[.30,.735,0x7a3f3a],[.60,.765,0x8d4a40],[.86,.80,0x5f7f86]],n);
    const gills=far?0:limited?28:44;for(let k=0;k<gills;k++){const long=k%2,g=new T.BoxGeometry(.012,.075,long?.36:.50,1,1,3),p=g.attributes.position;
      for(let q=0;q<p.count;q++){const z=p.getZ(q)/(long?.36:.5)+.5;if(p.getY(q)<0)p.setY(q,-.0375+.055*(2*z-1)**2)}
      g.computeVertexNormals();put(g.translate(0,.742,long?.66:.585).rotateY(k*tau/gills),long?0xffd9ae:0xffe8c8)}
    ribbedCap([[.80,.735,0x047f92],[.875,.732,0x05a3b4],[.915,.765,0x06bcc8],[.925,.815,0x0ad6da],[.905,.90,0x08d9dd],[.85,1.00,0x06c6d6],[.76,1.10,0x08b4d2],[.64,1.185,0x06b2d4],[.49,1.25,0x04bcda],[.33,1.295,0x18d4e2],[.16,1.320,0x3af0ec],[0,1.327,0x7dfbf5]]);
    for(const [count,r,y,tilt,size] of [[1,0,1.318,0,.165],[6,.518,1.232,.39,.138],[9,.817,1.036,.80,.092],[7,.30,1.297,.18,.045],[11,.68,1.150,.60,.040],[13,.895,.90,1.25,.036]])
      for(let q=0;q<count;q++){const a=q*tau/count+r*2,z=size*(.88+.24*((q*.618+r)%1));
        if(far&&size<.06)continue;const round=far?8:size<.06?10:18;if(!far)put(dome(z*1.10,.018,round,2).rotateX(tilt).translate(0,y,r).rotateY(a),0xe9c9a4);put(dome(z,.052*Math.min(1,size*9),round,far?1:size<.06?3:4).rotateX(tilt).translate(0,y+.004,r).rotateY(a),0xfff7e4)}
    caps=body('Caps',.73,looks.cap||=fine.finish(skin(),{kind:'cap',scale:2}));
    function ribbedCap(profile){const geo=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n),p=geo.attributes.position,c=[];
      for(let q=0;q<p.count;q++){const a=Math.atan2(p.getX(q),p.getZ(q)),row=q%profile.length,edge=Math.max(0,1-row/6),d=1+edge*(.012*Math.sin(a*5+1)+.010*Math.sin(a*9)),t=new T.Color(profile[row][2]);p.setX(q,p.getX(q)*d);p.setZ(q,p.getZ(q)*d);p.setY(q,p.getY(q)+edge*.014*Math.sin(a*7+2));c.push(t.r,t.g,t.b)}
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals();const g=geo.toNonIndexed();parts.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);colors.push(...g.attributes.color.array)}
  }
  const shine=new T.MeshBasicMaterial({toneMapped:false,transparent:true,opacity:.9,depthWrite:false});
  const rings=instances('Launch rings',new T.TorusGeometry(1,.033,5,40).rotateX(-Math.PI/2),shine,3);
  const count=limited?12:24;
  const sparks=instances('Spore trails',new T.OctahedronGeometry(1),shine,count);
  const meshes=[bases,stems,caps,rings,sparks];
  const mint=new T.Color(0x00faff),gold=new T.Color(0xffab16),white=new T.Color(0xfffbd9);
  const pose=new T.Object3D(),tint=new T.Color();
  const heights=new Float32Array(PAD_COUNT);
  const fired=new Float64Array(PAD_COUNT).fill(-Infinity);
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  function place(mesh,x,y,z,w,h,color,angle=0,tilt=0){
    pose.position.set(x,y,z);pose.scale.set(w,h,w);
    pose.rotation.set(tilt,angle,0,'YXZ');pose.updateMatrix();
    mesh.setMatrixAt(mesh.count,pose.matrix);
    if(color)mesh.setColorAt(mesh.count,color);
    mesh.count++;
  }
  function burst(pad,y,age){
    const {x,z}=pad;
    for(let i=0;i<3;i++){
      const u=(age-58-i*53)/(i?405:535);
      if(u<0||u>=1)continue;
      const r=(.58+(i?.67:1.54)*(1-(1-u)**3))*(1-ease(.75,1,u));
      place(rings,x,y+(i?.56+u*(i===1?2.35:1.72):.14),z,r,1-u,i===1?gold:mint);
    }
    for(let j=0;j<count;j++){
      const u=(age-60-(j%5)*19)/(480+38*(j%6));
      if(u<0||u>=1)continue;
      const angle=j*2.4+.35*u;
      const r=.57+u*(.62+.22*(j%4));
      const height=.73+u*(4.1+.55*(j%7))-3.7*u*u;
      const size=Math.sin(u*Math.PI);
      place(sparks,x+Math.sin(angle)*r,y+height,z+Math.cos(angle)*r,
        (.059+.015*(j%3))*size,(j%3?.31:.14)*size,j%3===0?white:j%2?gold:mint,angle,.17+u*.42);
    }
  }
  // Just before drawing: pads out of sight are dropped, distant ones use the light model.
  const kept=light&&[bases,stems,caps].map(()=>({at:new Float32Array(PAD_COUNT*16),tint:new Float32Array(PAD_COUNT*3)}));let pads0=0;
  const cone=new T.Frustum(),toScreen=new T.Matrix4(),ball0=new T.Sphere(new T.Vector3(),2.2);
  jumpPads.view=camera=>{
    if(!light||!pads0)return;
    camera.updateMatrixWorld();cone.setFromProjectionMatrix(toScreen.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const near=[bases,stems,caps];for(const m of [...near,...light])m.count=0;
    for(let i=0;i<pads0;i++){
      const at=kept[0].at;ball0.center.set(at[i*16+12],at[i*16+13]+1,at[i*16+14]);if(!cone.intersectsSphere(ball0))continue;
      const set=ball0.center.distanceToSquared(camera.position)>13*13?light:near;
      set.forEach((m,k)=>{m.instanceMatrix.array.set(kept[k].at.subarray(i*16,i*16+16),m.count*16);if(k===2){tint.fromArray(kept[k].tint,i*3);m.setColorAt(m.count,tint)}m.count++});
    }
    for(const m of [...near,...light])if(m.count){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  };
  return jumpPads;
  function jumpPads(pads,people,now,gentle=false){
    for(const m of meshes)m.count=0;if(light)for(const m of light)m.count=0;pads0=0;
    if(!pads?.length){fired.fill(-Infinity);return}
    const still=gentle||reduce.matches;
    for(const [i,pad] of pads.entries()){
      const y=floor(pad);
      let load=0;
      for(const p of people){
        const d=distance(p,pad);
        // Older servers only send the timestamp. Use proximity on those
        // snapshots, then retain the timestamp independently of movement.
        if(p.bounce>0&&now-p.bounce<840&&(p.bouncePad==null?d<1.65:p.bouncePad===i)){
          fired[i]=Math.max(fired[i],p.bounce);
        }
        if(d<1.58&&p.y-y<.35&&p.vy<=0&&!p.out&&!p.departed){
          load=Math.max(load,1-ease(.8,1.58,d));
        }
      }
      const age=now-fired[i],active=age>=0&&age<840;
      const spring=still?0:active?travel(age):-.6*load;
      const stem=1+.74*spring,cap=1+.32*spring;
      heights[i]=.11+.62*stem+.63*cap;
      const pulse=active?1-ease(120,510,age):0;
      place(bases,pad.x,y,pad.z,1,1);
      place(stems,pad.x,y+.11,pad.z,1-.18*spring,stem);
      tint.setRGB(1+1.7*pulse,1+.41*pulse,1+.1*pulse);
      place(caps,pad.x,y+.11+.62*stem,pad.z,1-.18*spring,cap,tint);
      if(active&&!still)burst(pad,y,age);
    }
    rings.visible=rings.count>0;sparks.visible=sparks.count>0;
    if(light){pads0=bases.count;[bases,stems,caps].forEach((m,k)=>{kept[k].at.set(m.instanceMatrix.array.subarray(0,pads0*16));if(m.instanceColor)kept[k].tint.set(m.instanceColor.array.subarray(0,pads0*3))})}
    for(const m of meshes)if(m.count){
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
    return heights;
  }
}
