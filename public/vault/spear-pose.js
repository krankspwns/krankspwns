import * as T from '/vendor/three-0.170.0.module.min.js';

const ease=(a,b,v)=>T.MathUtils.smoothstep(v,a,b);

// The release is a simulation event. Seeking to any snapshot gives the same
// coil, plant and follow-through without starting a second animation timer.
export function spearMotion(p,now,duration){
  const release=(p.dive?.kind==='spear'&&p.dive.release)||p.throwAt||(p.usedKind==='spear'&&p.used);
  if(!release||now-release>=480)return null;
  const age=now-release;
  const reset=1-ease(75,480,age);
  const bend=ease(-duration,-765,age)*reset;
  const up=ease(-790,-490,age);
  const back=ease(-550,-245,age);
  const snap=ease(-184,0,age);
  return {bend,up:up*reset,draw:back*(1-snap),
    lift:up*(1-ease(-58,215,age)),reach:snap*reset,
    plant:ease(-930,-565,age)*reset,
    // Weight transfers to the front foot before the elbow straightens.
    lean:ease(-285,32,age)*(1-ease(80,460,age)),
    turn:ease(-840,-310,age)*(1-ease(-245,-42,age)),
    finish:ease(0,160,age)*reset};
}

// Existing models have just one arm joint. Split its influence at the
// midpoint once, keeping the socket and gauntlet on the new forearm.
export function addElbow(scene,arm,palm){
  const elbow=new T.Bone();
  elbow.name='Elbow_R';
  const axis=palm.position.clone(),length2=axis.lengthSq();
  elbow.position.copy(axis).multiplyScalar(.5);
  const shift=new T.Matrix4().makeTranslation(-elbow.position.x,-elbow.position.y,-elbow.position.z);
  const point=new T.Vector3();
  const weight=(positions,i,local)=>ease(.38,.62,point.fromBufferAttribute(positions,i).applyMatrix4(local).dot(axis)/length2);
  const skins=new Map();
  scene.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    const old=m.skeleton,index=old.bones.indexOf(arm);
    if(index<0)return;
    if(!skins.has(old)){
      const inv=shift.clone().multiply(old.boneInverses[index]);
      skins.set(old,new T.Skeleton([...old.bones,elbow],[...old.boneInverses,inv]));
    }
    const skin=skins.get(old),local=old.boneInverses[index].clone().multiply(m.bindMatrix);
    const {position,skinWeight:w,skinIndex:j}=m.geometry.attributes;
    for(let i=0;i<position.count;i++){
      for(let k=0;k<4;k++){
        const amount=w.getComponent(i,k);
        if(!amount||j.getComponent(i,k)!==index)continue;
        const mix=weight(position,i,local);
        if(!mix)break;
        let slot=0;
        while(slot<4&&w.getComponent(i,slot)>0)slot++;
        if(mix===1||slot===4){
          if(mix>=.5)j.setComponent(i,k,old.bones.length);
        }else{
          j.setComponent(i,slot,old.bones.length);
          w.setComponent(i,slot,amount*mix);
          w.setComponent(i,k,amount*(1-mix));
        }
        break;
      }
    }
    j.needsUpdate=w.needsUpdate=true;
    m.bind(skin,m.bindMatrix);
    m.geometry.addEventListener('dispose',()=>skin.dispose());
  });
  // Rigid costumes have separate meshes parented to the shoulder.
  const pieces=[];
  arm.traverse(m=>{
    if(m.isMesh&&!m.isSkinnedMesh&&!palm.getObjectById(m.id))pieces.push(m);
  });
  for(const m of pieces){
    const local=new T.Matrix4();
    for(let node=m;node!==arm;node=node.parent){node.updateMatrix();local.premultiply(node.matrix)}
    const geo=m.geometry,pos=geo.attributes.position;
    const joints=new T.Uint16BufferAttribute(new Uint16Array(pos.count*4),4);
    const weights=new T.Float32BufferAttribute(new Float32Array(pos.count*4),4);
    for(let i=0;i<pos.count;i++){
      const f=weight(pos,i,local);
      joints.setY(i,1);weights.setXY(i,1-f,f);
    }
    geo.setAttribute('skinIndex',joints);geo.setAttribute('skinWeight',weights);
    const piece=new T.SkinnedMesh(geo,m.material);
    piece.name=m.name;piece.castShadow=m.castShadow;piece.receiveShadow=m.receiveShadow;
    piece.position.copy(m.position);piece.quaternion.copy(m.quaternion);piece.scale.copy(m.scale);
    const skin=new T.Skeleton([arm,elbow],[new T.Matrix4(),shift]);
    piece.bind(skin,local);
    geo.addEventListener('dispose',()=>skin.dispose());
    m.parent.add(piece);m.removeFromParent();
  }
  arm.add(elbow);
  palm.position.sub(elbow.position);elbow.add(palm);
  return elbow;
}

const axis=new T.Vector3(),target=new T.Vector3(),rotation=new T.Quaternion();
export function throwPose(a,cast,grounded){
  const [right,left,back,front,head,torso]=a.joints;
  if(!right||!a.palm)return;
  const arm=right.joint;
  const elbow=a.model.elbow ||= addElbow(a.model.scene,arm,a.palm);
  const {bend,up,draw,lift,turn,reach,finish,plant,lean}=cast;
  torso?.joint.rotateX(.51*lean-.1*draw);
  head?.joint.rotateX(-.28*lean);
  // Keep the elbow outside the head. It leads the hand for the first part
  // of the forward stroke, then the forearm straightens through release.
  axis.copy(elbow.position).normalize();
  target.set(-1.04+.67*reach+.52*finish,-1+1.42*up-.34*reach-.88*finish,
    -.36-.44*draw+1.52*reach).normalize();
  rotation.setFromUnitVectors(axis,target);
  arm.quaternion.slerp(rotation,bend);
  arm.position.y+=.065*lift;
  arm.position.x-=.054*lift;
  target.set(-.28+.26*reach,.28+1.25*lift-.44*reach-.95*finish,
    1-1.78*draw+.56*reach).normalize();
  rotation.setFromUnitVectors(axis,target);
  elbow.quaternion.copy(arm.quaternion).invert().multiply(rotation);
  elbow.quaternion.slerp(identity,1-bend);
  head?.joint.rotateY(.37*turn-.22*reach);
  head?.joint.rotateX(-.1*reach);
  left?.joint.rotateX(-.94*turn+.81*reach);
  if(grounded&&back&&front){
    front.joint.position.z+=.063*plant;
    back.joint.position.z-=.063*plant;
    front.joint.rotateX(-.4*plant+.27*reach);
    back.joint.rotateX(.38*plant+.24*reach);
  }
}
const identity=new T.Quaternion();
