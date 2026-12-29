import * as T from '/vendor/three-0.170.0.module.min.js';
import {loadStageGLB} from '/avatars3d/glb-loader.js';

// All sockets and sliding sections share the original weapon's grip origin.
const joints={
  hammer:[['West','x',-1],['East','x',1]],spear:[['Tip','z',-1]],
  bomb:[['Fuse','y',1]],bubble:[['Orbit','roll',1]],banana:[],
  rocket:[['Jets','z',1]],hook:[['Claws','z',-1]],magnet:[['Poles','z',-1]],
  medkit:[['Top','y',1],['Base','y',-1]]
};
export async function loadArmoury(limited,fine=null){
  try{
    const {scene}=await loadStageGLB(T,'/models/vault/arsenal.glb');
    scene.updateMatrixWorld(true);
    const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.29});
    // The baked aqua and pink inlays stay luminous in shadow. Use the
    // existing vertex palette so a moving joint still costs one draw.
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec3 enamel = vColor.rgb;
        float aqua = smoothstep(.6,.85,min(enamel.g,enamel.b)-enamel.r);
        float rose = smoothstep(.25,.38,min(enamel.r,enamel.b)-enamel.g);
        totalEmissiveRadiance += enamel * (.84*aqua + .74*rose);
      `);
    };
    fine?.finish(material,{scale:3.4});
    const parts=new Map();
    for(const name of ['Pedestal','Cache',...Object.keys(joints).flatMap(k=>[k,...joints[k].map(([suffix])=>k+suffix)])]){
      scene.getObjectByName(name).traverse(m=>{
        if(m.isMesh)parts.set(name,m.geometry.applyMatrix4(m.matrixWorld));
      });
      if(!parts.has(name))throw Error('Missing part '+name);
      fine?.wear(name,parts.get(name));
    }
    function mesh(name){
      const m=new T.Mesh(parts.get(name),material);
      m.castShadow=!limited;m.receiveShadow=true;
      return m;
    }
    return {mesh,gear(kind){
      const o=new T.Group();o.userData.arsenal=true;o.add(mesh(kind));
      for(const [suffix,axis,sign] of joints[kind]){
        const part=mesh(kind+suffix);
        part.name='hinge';part.userData={axis,sign};
        if(axis==='roll')part.position.set(0,.05,-.07);
        o.add(part);
      }
      return o;
    }};
  }catch(e){console.warn('Using basic equipment',e);return null}
}

// Keep the strip in camera space. Its two edges follow the actual moving
// weapon, so looking around never leaves streaks stuck in the world.
export function swingTrail(parent){
  const width=8,points=new T.BufferAttribute(new Float32Array(width*6),3);
  const colors=[],indices=[];
  for(let i=0;i<width;i++){
    const k=(1-i/width)**2;
    colors.push(k,k,k,k*.09,k*.09,k*.09);
    const n=i*2;
    if(i)indices.push(n-2,n-1,n,n,n-1,n+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',points);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,vertexColors:true,side:T.DoubleSide,
    depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  parent.add(m);m.visible=false;m.frustumCulled=false;
  const tip=new T.Vector3(),matrix=new T.Matrix4();
  // Resample the swept edge in time. Eight render frames only span 29 ms
  // at 240 Hz, while the intended ribbon spans seven 60 Hz intervals.
  const times=new Float64Array(128),edges=new Float32Array(times.length*6);
  let n=0,last=0,previous='';
  function trace(hand,kind,swing,age,strong){
    const weapon=hand.userData.gear;
    if(!strong||!weapon||!swing||age<0||age>230||(kind!=='hammer'&&kind!=='spear')){
      n=0;m.visible=false;return;
    }
    if(swing!==last||previous!==kind||(n&&age-times[n-1]>120))n=0;
    last=swing;previous=kind;
    while(n&&times[n-1]>=age)n--;
    if(n===times.length){times.copyWithin(0,1);edges.copyWithin(0,6);n--}
    hand.updateMatrix();weapon.updateMatrix();matrix.multiplyMatrices(hand.matrix,weapon.matrix);
    // Third-person grips also inherit the animated torso transform.
    for(let node=hand.parent;node&&node!==parent;node=node.parent){
      node.updateMatrix();matrix.premultiply(node.matrix);
    }
    const hammer=kind==='hammer';
    times[n]=age;
    for(let i=0;i<2;i++){
      tip.set(hammer?0:i?.065:-.065,0,hammer?(i?-.48:-.87):(i?-1.13:-1.59)).applyMatrix4(matrix);
      tip.toArray(edges,n*6+i*3);
    }
    n++;
    const count=Math.min(n,width);
    let j=n-1;
    for(let i=0;i<count;i++){
      const at=Math.max(times[0],age-i*1000/60);
      while(j>0&&times[j-1]>=at)j--;
      const f=j?(times[j]-at)/(times[j]-times[j-1]):0;
      for(let k=0;k<6;k++){
        const b=j*6+k;
        points.array[i*6+k]=j?edges[b]+(edges[b-6]-edges[b])*f:edges[b];
      }
    }
    geo.setDrawRange(0,(count-1)*6);points.needsUpdate=true;
    m.material.color.setHex(hammer?0xffa331:0x4deaff);
    m.material.opacity=.74*(1-T.MathUtils.smoothstep(age,80,230));m.visible=count>=2;
  }
  trace.dispose=()=>{m.removeFromParent();geo.dispose();m.material.dispose()};
  return trace;
}
