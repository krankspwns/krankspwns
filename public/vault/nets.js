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

// One deformable diamond mesh plus one instanced batch of weighted knots.
// Use the shared clock for the unfolding disc, capture and release phases.
export function netEffects(scene,rules){
  const pool=[],cols=32,rows=10;
  const knotGeo=new T.OctahedronGeometry(1);
  const knotMat=new T.MeshBasicMaterial({toneMapped:false});
  const pose=new T.Object3D(),color=new T.Color();
  function build(){
    const geo=new T.PlaneGeometry(1,1,cols,rows);
    geo.attributes.position.setUsage(T.DynamicDrawUsage);
    const mat=new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
      uniforms:{fade:{value:0},strain:{value:0}},
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;uniform float fade,strain;
        void main(){
          // Broader diamonds, with dark cord edges against pale stone. The
          // two strands alternate over/under at each brass binding.
          vec2 weave=vec2(st.x*11.+st.y*4.,st.x*11.-st.y*4.);
          vec2 edge=abs(fract(weave+.5)-.5);
          float d=min(edge.x,edge.y);
          float aa=clamp(.5*fwidth(d),.008,.042);
          float knot=length(edge);
          float rim=min(st.y,1.-st.y)*3.;
          float line=min(min(d,rim),knot*.59);
          float rope=1.-smoothstep(.073-aa,.073+aa,line);
          float face=1.-smoothstep(.041-aa,.041+aa,line);
          float dissolve=1.-smoothstep(.0,.34,fade*1.35-st.y);
          float twist=.5+.5*sin(weave.x*24.+weave.y*24.);
          vec3 cord=mix(vec3(.006,.21,.27),vec3(.08,.92,.83),.33+.5*twist+.16*step(edge.y,edge.x));
          vec3 brass=mix(vec3(.83,.22,.014),vec3(1.,.85,.28),twist);
          cord=mix(cord,brass,max(step(rim,.06),max(1.-smoothstep(.077,.096,knot),strain*.5)));
          vec3 c=mix(vec3(.008,.012,.04),cord,face);
          gl_FragColor=vec4(c,rope*dissolve*(gl_FrontFacing?.66:1.));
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
      const open=Math.min(1,.25+age/180);
      const wrap=closed&&n.ids.length?Math.min(1,(now-n.caught)/170):0;
      const radius=rules.radius*(open+(1-open)*wrap);
      const base=n.y-1.05;
      const caught=closed?players.filter(p=>n.ids.includes(p.id)&&p.netHit===n.caught&&!p.departed&&p.hp>0):[];
      let strain=0;
      knots.count=0;
      for(let j=0;j<=cols;j++){
        const a=j*Math.PI*2/cols,c=Math.cos(a),s=Math.sin(a);
        let pull=0;
        for(const p of caught){
          const dx=p.x-n.x,dz=p.z-n.z;
          const force=(dx*c+dz*s)/rules.radius;
          pull=Math.max(pull,Math.max(0,force-.39)*.94);
        }
        strain=Math.max(strain,pull);
        for(let k=0;k<=rows;k++){
          const v=k/rows,arc=v*1.571;
          const swing=gentle?0:Math.sin(age*.009+3*a)*.045;
          const r=(radius+.19+swing+pull*Math.sin(Math.PI*v))*Math.cos(1.57*v**3);
          const front=radius*(1-v);
          const x=n.x+(1-wrap)*n.dz*c*front+wrap*c*r;
          const z=n.z-(1-wrap)*n.dx*c*front+wrap*s*r;
          const y=base+(1-wrap)*(1.05+s*front*.55)+wrap*(.05+3.05*Math.sin(arc)+pull*.23);
          points.setXYZ((rows-k)*(cols+1)+j,x,y,z);
          if(j%2||j===cols||k%2||(!fade&&k>0))continue;
          const id=knots.count++,seed=id*2.39996;
          const rise=gentle?0:fade;
          pose.position.set(x+rise*Math.sin(seed)*.55,y+rise*(1.36+.75*Math.sin(seed)+rise),z+rise*Math.cos(seed)*.55);
          pose.rotation.set(seed,rise*5,seed+rise*2);
          pose.scale.setScalar((k?.058:.112)*(1-fade));
          pose.updateMatrix();knots.setMatrixAt(id,pose.matrix);
          knots.setColorAt(id,color.setHex(k&&id%3?0x67faff:0xffbc35));
        }
      }
      shell.material.uniforms.fade.value=fade;
      shell.material.uniforms.strain.value=strain;
      points.needsUpdate=knots.instanceMatrix.needsUpdate=knots.instanceColor.needsUpdate=true;
    }
  };
}
