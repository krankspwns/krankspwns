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
  return {age,bend,plunge:p.dive?.kind==='spear',up:up*reset,draw:back*(1-snap),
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
  // Lean away on the draw and point the free hand at the target.
  torso?.joint.rotateX(.51*lean-.2*draw);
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
  left?.joint.rotateX(-1.42*turn+.88*reach);
  if(grounded&&back&&front){
    front.joint.position.z+=.1*plant;
    back.joint.position.z-=.085*plant;
    front.joint.rotateX(-.46*plant+.27*reach);
    back.joint.rotateX(.38*plant+.24*reach);
  }
}
const identity=new T.Quaternion();

// Camera space, in metres. Lift the spear away from the waist first, so the
// subsequent draw toward the shoulder shortens a visible length of forearm.
const sleeveAxis=new T.Vector3(0,0,1),elbow=new T.Vector3(),elbowTarget=new T.Vector3(),armAim=new T.Quaternion(),elbowRotation=new T.Quaternion();
export function firstPersonThrow(right,left,cast,aspect){
  const {age}=cast;
  const raise=ease(-1000,-620,age),coil=ease(-650,-285,age);
  const drive=ease(-138,12,age),follow=ease(0,170,age);
  const blend=ease(-1000,-821,age)*(1-ease(105,440,age));
  const width=Math.min(1.19,aspect/1.78);
  const x=(.235-.061*raise+.118*coil-.169*drive-.065*follow)*width;
  const y=-.16+.218*raise+.081*coil-.155*drive-.125*follow;
  const z=-.42-.19*raise+.307*coil-.48*drive+.11*follow;
  // Keep the grip behind the upper right edge throughout the plunge charge.
  // Push through the frame only on the final throwing stroke.
  const tuck=cast.plunge?ease(-1000,-835,age)*(1-drive):0;
  right.position.lerp(elbow.set(x,y,z).lerp(elbowTarget.set(
    (.53+.167*coil)*width,.337+.312*coil,-.325+.24*coil
  ),tuck),blend);
  if(age<0){
    // Aim the plunge inward so the back of the shaft clears the lens.
    if(cast.plunge)
      right.rotation.set(-1.41-.48*tuck-.13*coil-.06*drive,.12+.17*tuck+.077*coil-.04*drive,-1.56,'YXZ');
    else right.rotation.set(-1.41+.10*raise-.30*coil+.06*drive,.12-.29*raise+.078*coil+.12*drive,-1.56,'YXZ');
  }else{
    right.pose('open');
    right.rotation.set(.16-.39*blend,.2+.18*blend,-.16-.78*blend);
  }
  const guide=raise*(1-drive);
  left.position.x+=.142*guide-.075*drive*blend;
  left.position.y+=.171*guide-.065*drive*blend;
  left.position.z-=.31*guide;
  left.rotation.z-=.42*guide;
  // The elbow folds down beside the player, then trails the wrist at release.
  elbow.set(.49*width,-.32+.14*coil-.16*drive,-.06).sub(right.position).normalize();
  armAim.setFromUnitVectors(sleeveAxis,elbow);
  right.arm.quaternion.slerp(armAim.premultiply(elbowRotation.copy(right.quaternion).invert()),blend);
}

// Time the head of the hammer to reach the floor on the landing tick.
// The elbow stays below the grip throughout the high guard.
const hammerAxis=new T.Vector3(1,0,0),hammerPose=new T.Quaternion(),hammerAngles=new T.Euler(0,0,0,'YXZ');
export function firstPersonDive(right,left,age,aspect){
  // Set the elbow before raising the hammer. The short overlap keeps
  // the grip moving smoothly as the shoulder takes over.
  const fold=ease(-1380,-1010,age);
  const lift=ease(-1130,-420,age);
  const swing=ease(-310,8,age)**1.5,snap=ease(-168,12,age);
  const guard=fold*(1-swing);
  const bounce=ease(40,172,age)*(1-ease(172,335,age));
  const blend=ease(-1380,-1220,age)*(1-ease(128,530,age));
  const width=Math.min(1.2,aspect/1.78);
  // Lift vertically with the idle grip locked. Start the wrist rotation
  // only as the hammer comes down, keeping the head clear during charge.
  right.position.lerp(elbow.set(
    .29+(.095*width-.29)*swing+(.526*width-.29)*guard,
    -.19+.112*fold+.64*lift-.78*swing+.073*bounce,
    -.56+guard*(.067+.18*lift)-.188*Math.sin(Math.PI*swing)-.04*swing
  ),blend);
  hammerAngles.set(-.42-1.77*snap+.31*bounce,.08,-1.73+.17*swing);
  right.quaternion.slerp(hammerPose.setFromEuler(hammerAngles),blend);
  right.flex(guard);
  // Interpolate orientations rather than aiming at a moving point close
  // to the wrist, where a small change can turn the sleeve abruptly.
  elbow.set(.49*width,-.28,-.05).sub(right.position).normalize();
  armAim.setFromUnitVectors(sleeveAxis,elbow);
  const forward=hammerPose.setFromAxisAngle(hammerAxis,Math.PI/2+.12+.92*lift);
  forward.slerp(armAim,swing);
  right.arm.quaternion.slerp(forward.premultiply(elbowRotation.copy(right.quaternion).invert()),fold*blend);
  left.position.x+=blend*(.084*fold-.135*lift-.054*swing);
  left.position.y+=blend*(.105*fold-.12*lift-.076*swing);
  left.position.z-=blend*(.235*lift-.18*swing);
  left.rotation.z-=.45*lift*blend;
}
