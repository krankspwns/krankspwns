// Reuse Vault Rush's actual rig, including the fist, open hand and guard poses.
// Copy geometry only on a pose change. Ordinary frames transmit matrices.
const canvas=document.getElementById('arms');
let active=false, fov=60, count=0;
const parts=[], matrices=[];
window.vaultHands={
  frame(heap,k){
    active=true;
    heap[k++]=fov;
    for(let i=0;i<count;i++){
      const geo=parts[i];
      heap[k++]=geo.id;
      heap[k++]=geo.attributes.position.count;
      heap[k++]=geo.index.count;
      heap.set(matrices[i].elements,k);
      k+=16;
    }
    return count;
  },
  mesh(i,floats,ints,p,n,t){
    const g=parts[i];
    const {position,normal}=g.attributes;
    for(let j=0;j<position.count;j++){
      floats[p++]=position.getX(j);floats[p++]=position.getY(j);floats[p++]=position.getZ(j);
      floats[n++]=normal.getX(j);floats[n++]=normal.getY(j);floats[n++]=normal.getZ(j);
    }
    ints.set(g.index.array,t);
  }
};
export function unarmed(camera,hands,right,left,p,maker){
  count=0;
  if(!active||!hands.visible||p.item||p.crown||p.hook||p.rocketUntil>Date.now()||
    p.used>Date.now()-650||maker.energy.z>0){canvas.style.opacity=0;return false;}
  fov=camera.fov;
  function collect(node){
    if(!node.isMesh||!node.geometry.index||count>=8)return;
    parts[count]=node.geometry;
    const mat=matrices[count]??=node.matrixWorld.clone();
    mat.multiplyMatrices(camera.matrixWorldInverse,node.matrixWorld);
    count++;
  }
  for(const hand of [right,left]){
    hand.children[0].traverseVisible(collect);
    hand.arm.children[0].traverseVisible(collect);
  }
  canvas.dataset.render=String(count);canvas.style.opacity=count?1:0;
  return count>0;
}
export async function loadHands(){
  const base='/vault-prototype/Build.';
  await new Promise((ok,fail)=>{
    const script=document.createElement('script');
    script.src=base+'loader.js';script.onload=ok;script.onerror=fail;document.head.append(script);
  });
  canvas.style.opacity=0;canvas.hidden=false;
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false});
  if(!gl)return;
  // Unity WebGL ends each frame with an alpha-only clear to opaque.
  // Preserve the camera's alpha on this dedicated overlay context only.
  const mask=gl.colorMask.bind(gl);
  gl.colorMask=(r,g,b,a)=>mask(r,g,b,a&&(r||g||b));
  canvas.addEventListener('webglcontextlost',()=>{active=false;canvas.hidden=true});
  await createUnityInstance(canvas,{
    dataUrl:base+'data',frameworkUrl:base+'framework.js',codeUrl:base+'wasm',
    productName:'Vault Rush Prototype',companyName:'Game Room',productVersion:'0.2',
    devicePixelRatio:1
  });
}
