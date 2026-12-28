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
// to ground. The same UVs travel with the cloth as it folds over players.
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
      uniforms:{fade:{value:0}},
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;uniform float fade;
        void main(){
          vec2 uv=st*12.;
          vec2 edge=abs(fract(uv+.5)-.5);
          vec2 hem=min(st,1.-st)*12.;
          float rim=min(hem.x,hem.y);
          float knot=length(edge);
          float d=min(min(edge.x,edge.y),min(knot*.59,rim*.49));
          float aa=clamp(.5*fwidth(d),.006,.08);
          float rope=1.-smoothstep(.078-aa,.078+aa,d);
          float face=1.-smoothstep(.047-aa,.047+aa,d);
          float braid=.5+.5*cos((uv.x+uv.y)*31.416);
          vec3 cord=mix(vec3(.52,.31,.12),vec3(1.,.91,.55),braid);
          cord=mix(cord,vec3(.01,.65,.66),step(knot,.098));
          if(rim<.14)cord=mix(vec3(.85,.17,.01),vec3(1.,.68,.06),braid);
          vec3 c=mix(vec3(.009,.013,.021),cord,face);
          float dissolve=1.-smoothstep(0.,.32,fade*1.32-min(1.,rim*.2+.12*braid));
          gl_FragColor=vec4(c,rope*dissolve);
          #include <colorspace_fragment>
        }`
    });
    const shell=new T.Mesh(geo,mat),knots=new T.InstancedMesh(knotGeo,knotMat,96);
    shell.frustumCulled=knots.frustumCulled=false;
    scene.add(shell,knots);
    return {shell,knots,points:geo.attributes.position};
  }
  return (nets,players,now,gentle)=>{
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
            // Lay the square over the capture circle without pinching the
            // weave to a single pole. Tension follows the nearest shoulder.
            const side=u*Math.sqrt(1-v*v*.5),along=v*Math.sqrt(1-u*u*.5);
            const rx=n.dz*side+n.dx*along,rz=-n.dx*side+n.dz*along;
            const dx=rx*rules.radius,dz=rz*rules.radius;
            let top=.055,pull=0;
            for(const p of caught){
              const px=p.x-n.x,pz=p.z-n.z;
              const dist2=(px-dx)**2+(pz-dz)**2;
              const head=2.22+Math.max(0,(p.y||0)-(n.y-1.05));
              top=Math.max(top,head-.21*dist2-.84*Math.max(0,dist2-.72));
              pull=Math.max(pull,(px*rx+pz*rz)/rules.radius-.48);
            }
            const ripple=gentle?0:Math.sin(age*.021+u*5+v*6)*.045;
            const hem=Math.min(1,(1-edge)*5);
            // Keep enough cloth outside the gameplay limit for a full head
            // and shoulders, even when two players pull in opposite directions.
            const tension=Math.min(1.05,2.65*pull)+.17*corner;
            const rise=caught.length?Math.sin(Math.PI*catchTime)*(.92-.45*edge):0;
            const drape=.06+hem*(Math.max(top,caught.length?1.48-.82*edge:0)+ripple);
            x+=(n.x+dx+rx*tension-x)*wrap;
            z+=(n.z+dz+rz*tension-z)*wrap;
            y+=(n.y-1.05+drape-y)*wrap+rise;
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
      shell.material.uniforms.fade.value=fade;
      points.needsUpdate=knots.instanceMatrix.needsUpdate=knots.instanceColor.needsUpdate=true;
    }
  };
}
