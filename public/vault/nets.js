import * as T from '/vendor/three-0.170.0.module.min.js';

// Bake a flared brass muzzle, four launch rails and an illuminated spool
// into one vertex-coloured buffer. The hand socket is at the grip.
export function netLauncher(){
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
  o.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.29,metalness:.34})));
  return o;
}

// A single square of woven cord follows four weighted corners from muzzle
// to ground. The same UVs travel with the cloth as it gathers around the players.
export function netEffects(scene,rules){
  const pool=[],cols=24,rows=24;
  const knotGeo=new T.IcosahedronGeometry(1,0);
  const knotMat=new T.MeshStandardMaterial({roughness:.35,metalness:.28});
  const pose=new T.Object3D(),color=new T.Color();
  function build(){
    const geo=new T.PlaneGeometry(1,1,cols,rows);
    geo.attributes.position.setUsage(T.DynamicDrawUsage);
    const mat=new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
      uniforms:{fade:{value:0},wrap:{value:0}},
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;uniform float fade,wrap;
        void main(){
          vec2 q=2.*st-1.;
          float edge=max(abs(q.x),abs(q.y));
          float side=clamp((edge-2./3.)*3.,0.,1.);
          // Wrapped cords cross in diamonds. Keep the weave on the floor
          // faint enough to read the arena and the players' feet through it.
          vec2 circle=q*sqrt(1.-.5*q.yx*q.yx);
          float around=atan(circle.y,circle.x+.00001)*3.8197186;
          vec2 lattice=vec2(around+side*1.6,around-side*1.6);
          vec2 uv=st*11.;
          vec2 lines=abs(fract(uv+.5)-.5);
          vec2 wall=abs(fract(lattice+.5)-.5);
          float hem=(1.-edge)*6.;
          float border=min(hem,abs(edge-2./3.)*6.);
          float gathered=smoothstep(.3,.93,wrap);
          float high=smoothstep(.64,.68,edge)*gathered;
          float d=mix(min(lines.x,lines.y),min(wall.x,wall.y)*.74,high);
          float rim=mix(hem,border,gathered);
          d=min(d,rim*.46);
          float aa=clamp(.5*fwidth(d),.009,.095);
          float rope=1.-smoothstep(.082-aa,.082+aa,d);
          float face=1.-smoothstep(.052-aa,.052+aa,d);
          float braid=.5+.5*cos((uv.x+uv.y)*31.416);
          vec3 cord=mix(vec3(.08,.53,.64),vec3(.62,1.,.92),braid);
          if(rim<.16)cord=mix(vec3(.96,.36,.022),vec3(1.,.89,.34),braid);
          vec3 c=mix(vec3(.004,.016,.055),cord,face);
          float dissolve=1.-smoothstep(0.,.32,fade*1.32-min(1.,side*.8+.18*braid));
          float floorFade=mix(1.,.19,gathered*(1.-smoothstep(.62,.66,edge)));
          gl_FragColor=vec4(c,rope*dissolve*floorFade);
          #include <colorspace_fragment>
        }`
    });
    const shell=new T.Mesh(geo,mat),knots=new T.InstancedMesh(knotGeo,knotMat,96);
    shell.frustumCulled=knots.frustumCulled=false;
    scene.add(shell,knots);
    return {shell,knots,points:geo.attributes.position};
  }
  return (nets,players,now,gentle,actors)=>{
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
      const bodies=caught.map(p=>actors?.get(p.id)?.root.position||p);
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
            // The centre settles on the floor. The outer third becomes a
            // low flexible fence, keeping faces clear even with several players.
            const side=u*Math.sqrt(1-v*v*.5),along=v*Math.sqrt(1-u*u*.5);
            const rx=n.dz*side+n.dx*along,rz=-n.dx*side+n.dz*along;
            const radial=Math.hypot(rx,rz);
            const nx=rx/(radial||1),nz=rz/(radial||1);
            const wall=Math.max(0,edge*3-2);
            let pressure=0;
            for(const p of bodies){
              const px=(p.x-n.x)/rules.radius,pz=(p.z-n.z)/rules.radius;
              const direct=px*nx+pz*nz,cross=px*nz-pz*nx;
              pressure=Math.max(pressure,T.MathUtils.smoothstep(direct,.61,1)*Math.max(0,1-2*cross*cross));
            }
            const radiusAtEdge=rules.radius+.12+pressure*(.46+.14*wall);
            const dist=radiusAtEdge*Math.min(1,edge*1.5)-.09*Math.sin(wall*Math.PI);
            const rise=bodies.length?Math.sin(Math.PI*catchTime)*(.74+.56*edge):0;
            const lip=.91+.13*corner+.18*pressure+.14*spring;
            x+=(n.x+nx*dist-x)*wrap;
            z+=(n.z+nz*dist-z)*wrap;
            y+=(n.y-1.05+.055+(bodies.length?wall*lip:0)-y)*wrap+rise;
          }
          points.setXYZ((rows-k)*(cols+1)+j,x,y,z);
          if(corner!==1&&(!fade||j%3||k%3))continue;
          const id=knots.count++,seed=id*2.39996;
          const rise=gentle?0:fade;
          pose.position.set(x+rise*Math.sin(seed)*.55,y+rise*(1.36+.75*Math.sin(seed)+rise),z+rise*Math.cos(seed)*.55);
          pose.rotation.set(seed,rise*5,seed+rise*2);
          pose.scale.setScalar((corner===1?.125:.058)*(1-fade));
          pose.updateMatrix();knots.setMatrixAt(id,pose.matrix);
          knots.setColorAt(id,color.setHex(corner===1?0xf57a13:id%3?0x67faff:0xffbc35));
        }
      }
      shell.material.uniforms.wrap.value=wrap;
      shell.material.uniforms.fade.value=fade;
      points.needsUpdate=knots.instanceMatrix.needsUpdate=knots.instanceColor.needsUpdate=true;
    }
  };
}
