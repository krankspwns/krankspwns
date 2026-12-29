import * as T from '/vendor/three-0.170.0.module.min.js';

// Bake a flared brass muzzle, four launch rails and an illuminated spool
// into one vertex-coloured buffer. The hand socket is at the grip.
export function netLauncher(fine=null){
  const positions=[],colors=[],shade=new T.Color();
  const indigo=0x24204a,teal=0x08a6aa,gold=0xffb539,ice=0x80ffff;
  function add(geo,color,x,y,z,tilt=0){
    geo.rotateZ(tilt).translate(x,y,z);
    const a=geo.attributes.position,index=geo.index;
    shade.setHex(color);
    for(let i=0;i<(index?index.count:a.count);i++){
      const j=index?index.getX(i):i;
      positions.push(a.getX(j),a.getY(j),a.getZ(j));
      colors.push(shade.r,shade.g,shade.b);
    }
    geo.dispose();
  }
  const tube=(r,back,len,z,c)=>add(new T.CylinderGeometry(r,back,len,16).rotateX(-Math.PI/2),c,0,.116,z);
  add(new T.BoxGeometry(.095,.25,.115).rotateX(-.22),indigo,0,-.016,0);
  add(new T.BoxGeometry(.105,.04,.13),gold,0,-.13,.025);
  tube(.108,.077,.18,.068,indigo);
  tube(.12,.12,.21,-.122,teal);
  tube(.168,.105,.155,-.292,indigo);
  for(const z of [.12,-.038,-.209,-.365])tube(z<-.3?.181:.128,z<-.3?.181:.128,.028,z,gold);
  for(let i=0;i<4;i++){
    const angle=i*Math.PI/2;
    const rail=(d,z,w,h,l,c)=>add(new T.BoxGeometry(w,h,l),c,d*Math.cos(angle),.116+d*Math.sin(angle),z,angle);
    rail(.126,-.156,.045,.08,.29,indigo);
    rail(.154,-.157,.018,.033,.2,ice);
    rail(.182,-.341,.052,.072,.13,teal);
    rail(.182,-.41,.049,.068,.025,gold);
  }
  tube(.151,.151,.012,-.384,indigo);
  for(const r of [.132,.068])add(new T.TorusGeometry(r,.009,5,24),ice,0,.116,-.393);
  for(let i=0;i<6;i++)add(new T.BoxGeometry(.258,.007,.006),teal,0,.116,-.391,i*Math.PI/6);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const o=new T.Group();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.29,metalness:.34});fine?.finish(material,{scale:3.4});
  o.add(new T.Mesh(geo,material));
  return o;
}

// A single square of woven cord follows four weighted corners from muzzle
// to ground. The same UVs travel with the cloth as it gathers around the players.
export function netEffects(scene,rules){
  const pool=[],cols=32,rows=32;
  const knotGeo=new T.IcosahedronGeometry(1,1);
  const knotMat=new T.MeshStandardMaterial({roughness:.35,metalness:.28});
  const pose=new T.Object3D(),color=new T.Color();
  function build(){
    const geo=new T.PlaneGeometry(1,1,cols,rows);
    geo.attributes.position.setUsage(T.DynamicDrawUsage);
    const mat=new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
      uniforms:{fade:{value:0}},
      vertexShader:`varying vec2 st;varying vec3 pos;
        void main(){st=uv;pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;varying vec3 pos;uniform float fade;
        void main(){
          // Two strands interlace at alternating crossings. Shade the round
          // cross section and twisted fibres in cloth space as it stretches.
          vec2 uv=st*8.;
          vec2 grid=vec2(uv.x+uv.y,uv.x-uv.y);
          vec2 d=fract(grid+.5)-.5;
          vec2 seam=min(st,1.-st);
          float rim=min(seam.x,seam.y)*8.;
          float over=mod(floor(grid.x+.5)+floor(grid.y+.5),2.);
          bool first=abs(d.x)<abs(d.y);
          if(max(abs(d.x),abs(d.y))<.06)first=over<.5;
          bool hem=rim<.11;
          float crossDist=hem?rim:(first?d.x:d.y);
          float along=hem?(uv.x+uv.y)*1.4:(first?grid.y:grid.x);
          float w=hem?.105:.049;
          float aa=clamp(fwidth(crossDist)*.55,.004,.2);
          float rope=1.-smoothstep(w-aa,w+aa,abs(crossDist));
          float knot=1.-smoothstep(.055,.088,length(d));
          float roundness=sqrt(max(0.,1.-pow(min(1.,abs(crossDist)/w),2.)));
          float twist=.88+.12*sin(along*37.7+crossDist*40.);
          vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
          float light=.65+.35*abs(dot(normal,normalize(vec3(.4,1.,.25))));
          vec3 flax=first?vec3(.98,.79,.44):vec3(.61,.93,.82);
          vec3 base=hem?vec3(1.,.35,.04):mix(flax,vec3(.06,.29,.29),knot);
          vec3 c=mix(vec3(.035,.028,.02),base,roundness*roundness*twist)*light;
          float lift=1.-smoothstep(0.,.55,fade*1.5-.55*st.y-.2*sin(along*2.));
          gl_FragColor=vec4(c,max(rope,knot)*lift);
          #include <colorspace_fragment>
        }`
    });
    const shell=new T.Mesh(geo,mat),knots=new T.InstancedMesh(knotGeo,knotMat,128);
    shell.frustumCulled=knots.frustumCulled=false;
    scene.add(shell,knots);
    return {shell,knots,points:geo.attributes.position};
  }
  return (nets,players,now,gentle,actors,guards=[])=>{
    for(let i=0;i<Math.max(nets.length,pool.length);i++){
      const n=nets[i],{shell,knots,points}=pool[i] ||= build();
      const fade=n?.until?Math.max(0,(now-n.until)/rules.fade):0;
      shell.visible=knots.visible=!!n&&fade<1;
      if(!shell.visible)continue;
      const age=now-n.at,closed=!!n.caught;
      const ageAtHit=closed?n.caught-n.at:age;
      const open=Math.min(1,Math.max(0,ageAtHit/135));
      const radius=rules.radius*(.07+.93*(1-(1-open)**2));
      const hitAge=closed?Math.max(0,now-n.caught):0;
      const catchTime=Math.min(1,hitAge/(n.ids?.length?315:215));
      const wrap=catchTime*catchTime*(3-2*catchTime);
      const caught=closed?players.filter(p=>n.ids.includes(p.id)&&p.netHit===n.caught&&!p.departed&&p.hp>0):[];
      const bodies=caught.map(p=>{
        const at=actors?.get(p.id)?.root.position||p;
        return {x:at.x,z:at.z,top:(p.y||0)+(p.robot?3.65:2.4),wide:!!p.robot};
      });
      if(closed)for(const g of guards){
        if(g.hp&&n.ids.includes('guardian:'+g.kind)&&g.netHit===n.caught)
          bodies.push({x:g.x,z:g.z,top:vaultMap.floor(g)+4.6+.45*(g.tier||0),wide:true});
      }
      const spring=gentle?0:Math.sin(hitAge*.025)*Math.exp(-hitAge*.005);
      knots.count=0;
      for(let j=0;j<=cols;j++){
        const u=2*j/cols-1;
        for(let k=0;k<=rows;k++){
          const v=2*k/rows-1;
          const edge=Math.max(Math.abs(u),Math.abs(v));
          const corner=Math.abs(u*v);
          // Weighted corners lead the slack centre. The sides bow inward
          // until the lines tighten. Bias the launch toward the muzzle.
          const slack=1-open;
          const across=radius*u*(.86+.14*v*v)+slack*.34;
          const forward=slack*.74+open*(.52*corner-.65*(1-edge));
          const height=n.y+radius*(.18+.62*v)-.15*open*(1-u*u);
          let x=n.x+n.dz*across+n.dx*forward;
          let z=n.z-n.dx*across+n.dz*forward;
          let y=height;
          if(closed){
            // A weighted hem falls first. The cloth spans the runners'
            // heads, sags between them and is pulled along by moving bodies.
            const side=u*Math.sqrt(1-.5*v*v),along=v*Math.sqrt(1-.5*u*u);
            const rx=n.dz*side+n.dx*along,rz=-n.dx*side+n.dz*along;
            const radial=Math.hypot(rx,rz)||1;
            let pull=0;
            for(const p of bodies){
              const px=p.x-n.x,pz=p.z-n.z;
              const out=(px*rx+pz*rz)/radial;
              const lateral=(px*rz-pz*rx)/radial;
              pull=Math.max(pull,Math.max(0,out-rules.radius+(p.wide?2.35:1.45))*Math.exp(-lateral*lateral*.4));
            }
            const span=rules.radius+.17+pull+.14*corner+.1*spring;
            const tx=n.x+rx*span,tz=n.z+rz*span;
            const base=vaultMap.floor({x:tx,z:tz})+.065;
            let roof=base;
            for(const p of bodies){
              const distance=Math.hypot(p.x-tx,p.z-tz);
              // Rounded head contact followed by a hanging skirt.
              const height=p.top-.17*distance*distance-1.18*Math.max(0,distance-(p.wide?1.55:.68));
              roof=Math.max(roof,height);
            }
            const fall=T.MathUtils.smoothstep(edge,.68,1);
            const sag=.06*Math.sin(7*u+3*v)*Math.cos(8*v-2*u);
            const ty=Math.max(base,roof+(spring*.16+sag)*(1-fall));
            const arc=Math.sin(catchTime*Math.PI)*(1.55-.74*edge);
            x+=(tx-x)*wrap;z+=(tz-z)*wrap;
            y+=(ty-y)*wrap+arc;
          }
          points.setXYZ((rows-k)*(cols+1)+j,x,y,z);
          if(corner!==1&&(!fade||j%4||k%4))continue;
          const id=knots.count++,seed=id*2.39996;
          const rise=gentle?0:fade;
          pose.position.set(x+rise*Math.sin(seed)*.55,y+rise*(1.36+.75*Math.sin(seed)+rise),z+rise*Math.cos(seed)*.55);
          pose.rotation.set(seed,rise*5,seed+rise*2);
          pose.scale.setScalar((corner===1?.125:.058)*(1-fade));
          pose.updateMatrix();knots.setMatrixAt(id,pose.matrix);
          knots.setColorAt(id,color.setHex(corner===1?0xf57a13:id%3?0x92e1ce:0xffbc35));
        }
      }

      shell.material.uniforms.fade.value=fade;
      points.needsUpdate=knots.instanceMatrix.needsUpdate=knots.instanceColor.needsUpdate=true;
    }
  };
}
