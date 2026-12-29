// The server owns acceleration. Match the visual pulse to the existing
// boost deadline so interpolation and duplicate snapshots cannot replay it.
import * as T from '/vendor/three-0.170.0.module.min.js';
const duration=1350;
function casting(outline,depth,bevel,round=2){
  const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,z)));
  return new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:round,steps:1}).rotateX(-Math.PI/2);
}
export function accelerators(world,batch,routes,fine=null){
  const plate=casting([[1.79,0],[1.18,1.19],[-1.16,1.19],[-1.67,.69],[-1.67,-.69],[-1.16,-1.19],[1.18,-1.19]],.065,.045,fine?4:2);
  const fin=casting([[-1.32,-.05],[-.93,-.15],[.83,-.15],[1.08,0],[.76,.15],[-.88,.15]],.19,.046,fine?5:2);
  const bolt=new T.CylinderGeometry(.08,.1,.055,fine?14:8),rib=new T.BoxGeometry(.075,.05,.10);
  const arrow=casting([[-.4,-.79],[-.11,-.79],[.42,0],[-.11,.79],[-.4,.79],[.01,0]],.096,.034,fine?5:2);
  const lens=casting([[-.27,-.72],[-.14,-.72],[.315,0],[-.14,.72],[-.27,.72],[.1,0]],.018,.016);
  const light=()=>new T.MeshBasicMaterial({toneMapped:false});
  function copies(geo,material,count){
    const mesh=new T.InstancedMesh(geo,material,routes.length*count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.count=0; // nothing is drawn until it has a place on a lane
    world.add(mesh);
    return mesh;
  }
  const metal=new T.MeshStandardMaterial({color:0xffad27,metalness:.52,roughness:.27});fine?.finish(metal,{scale:1.6});
  const brass=copies(arrow,metal,3);
  const glass=copies(lens,light(),3);
  const sparks=copies(new T.OctahedronGeometry(1),light(),20);
  const pose=new T.Object3D(),color=new T.Color(),white=new T.Color(0xffffff),cyan=new T.Color(0x08e7ff),gold=new T.Color(0xffee81);
  const tracks=routes.map(({pad,lane})=>{
    const angle=Math.atan2(-pad.z,pad.x),dx=Math.cos(angle),dz=-Math.sin(angle);
    function place(key,geo,c,x,y,z,w=1,h=1,d=1){
      batch.add(key,geo,c,pad.x+dx*x-dz*z,y,pad.z+dz*x+dx*z,w,h,d,angle);
    }
    place('enamel',plate,0x784022,0,.041,0);
    place('enamel',plate,0xffbc37,0,.091,0,.96,.86,.97);
    place('enamel',plate,0x073047,0,.132,0,.9,.7,.88);
    place('enamel',plate,0x086679,0,.154,0,.83,.58,.77);
    for(const side of [-1,1]){
      place('enamel',fin,0x0c4052,-.08,.055,side*1.13);
      place('enamel',fin,0xffba36,-.08,.196,side*1.13,.97,.67,.91);
      place('light',fin,0x36ffff,-.07,.319,side*1.13,.66,.16,.37);
      for(const x of [-.98,.75])place('enamel',bolt,0xffefaa,x,.34,side*1.13);
      // The HD plate is bolted down and has cooling ribs beside the arrows.
      if(fine){for(const x of [-1.42,-.7,0,.7,1.2])place('enamel',bolt,0xffd46e,x,.150,side*(x>1?.86:.90),.62,.9,.62);for(let k=0;k<9;k++)place('enamel',rib,0x0b5a6c,-1.0+k*.235,.196,side*.80)}
    }
    // Follow the lane, including its bend. Cache positions for the two
    // streams to keep the render loop free of curve and geometry allocations.
    const path=new T.CatmullRomCurve3(lane.slice(1).map(p=>new T.Vector3(p.x,0,p.z)));
    const samples=path.getSpacedPoints(64).map((p,i)=>{
      const v=path.getTangentAt(i/64);
      return {x:p.x,z:p.z,dx:v.x,dz:v.z};
    });
    return {pad,angle,dx,dz,samples,until:0};
  });
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  return function update(t,people,now,gentle,previewUntil){
    const still=gentle||reduce.matches;
    let n=0;
    for(const [index,track] of tracks.entries()){
      const {pad,angle,dx,dz,samples}=track;
      for(const p of people){
        const remaining=p.boost-now;
        if(remaining>900&&remaining<=duration&&p.cache+3500!==p.boost&&
          (pad.x-p.x)**2+(pad.z-p.z)**2<5.76)track.until=Math.max(track.until,p.boost);
      }
      const remaining=Math.max(track.until,index===0?previewUntil:0)-now;
      const age=1-Math.min(1,remaining/duration),active=age<1;
      pose.rotation.set(0,angle,0);
      pose.scale.setScalar(1);
      for(let j=0;j<3;j++){
        const x=(j-1)*.735-.06;
        const wave=still?0:Math.max(0,Math.cos(t*5.2-j*1.4))**3;
        const kick=active&&!still?Math.max(0,Math.sin((age-j*.064)*Math.PI*2))*(1-age):0;
        const i=index*3+j;
        pose.position.set(pad.x+dx*x,.236+.066*wave+.31*kick,pad.z+dz*x);
        pose.updateMatrix();brass.setMatrixAt(i,pose.matrix);
        pose.position.y+=.12;pose.updateMatrix();glass.setMatrixAt(i,pose.matrix);
        glass.setColorAt(i,color.copy(active?gold:cyan).lerp(white,active?.5:wave*.94));
      }
      if(still)continue;
      for(const s of [-1,1])for(let j=0;j<10;j++){
        if(!active&&j>=3)break;
        const f=active?age*1.52-j*.055:(t*.52-j*.12+2)%1;
        if(f<=0||f>=1)continue;
        const u=f*63,a=samples[Math.floor(u)],b=samples[Math.floor(u)+1],k=u%1;
        const glow=Math.sin(f*Math.PI);
        const w=s*(active?1.05+.26*Math.sin(j*7):1.53);
        const y=active?.29+glow*(.3+.62*(j%4)/3):.092;
        pose.position.set(a.x+(b.x-a.x)*k-a.dz*w,y,a.z+(b.z-a.z)*k+a.dx*w);
        pose.rotation.set(0,Math.atan2(-a.dz,a.dx),0);
        const size=active?.064:.034;
        pose.scale.set((active?.98:.46)*glow,size*glow,size*glow);
        pose.updateMatrix();sparks.setMatrixAt(n,pose.matrix);
        sparks.setColorAt(n++,active&&j%2?gold:cyan);
      }
    }
    brass.count=glass.count=routes.length*3;sparks.count=n;
    for(const mesh of [brass,glass,sparks]){
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  };
}
