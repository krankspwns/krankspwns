import * as T from '/vendor/three-0.170.0.module.min.js';

const downloads=new Map();
function triangles(url){
  if(!downloads.has(url)){
    const request=fetch(url,{priority:'low'}).then(async res=>{
      if(!res.ok)throw Error('No reduced mesh');
      const data=new Uint16Array(await res.arrayBuffer()),parts=new Map();
      for(let i=0;i<data.length;){
        const key=data[i++],n=data[i++];
        if(!n||n%3||i+n>data.length)throw Error('Invalid triangle list');
        parts.set(key,data.subarray(i,i+n));
        i+=n;
      }
      return parts;
    }).catch(()=>{downloads.delete(url);return null});
    if(downloads.size>=18)downloads.delete(downloads.keys().next().value);
    downloads.set(url,request);
  }
  return downloads.get(url);
}

// Never replace the rig. Only swap the triangle list, keeping the animation,
// skin, equipment and hit effects attached. Original geometry owns disposal.
export function prepareDetail(asset){
  if(!asset?.detailURL)return;
  return asset.preparing??=triangles(asset.detailURL).then(parts=>{
    if(!parts||asset.retired)return;
    asset.levels=[];
    for(const {mesh,key} of asset.primitives){
      const high=mesh.geometry,indices=parts.get(key);
      if(!indices||indices.some(i=>i>=high.attributes.position.count))continue;
      const low=new T.BufferGeometry();
      for(const [name,attr] of Object.entries(high.attributes))low.setAttribute(name,attr);
      low.setIndex(new T.BufferAttribute(indices,1));
      high.addEventListener('dispose',()=>low.dispose());
      asset.levels.push({mesh,high,low});
    }
  });
}

export function detail(asset,distanceSq,threshold){
  if(!asset)return false;
  const far=distanceSq>(asset.reduced?threshold*.81:threshold);
  if(!asset.levels){
    if(far)prepareDetail(asset);
    return false;
  }
  if(far!==asset.reduced){
    for(const {mesh,high,low} of asset.levels)mesh.geometry=far?low:high;
    asset.reduced=far;
  }
  return far&&asset.levels.length>0;
}

// Each part keeps its own world transform (including lid, seal and wobble).
// Only identical opaque pieces share a batch. Glows and labels stay separate.
export function propBatches(scene,capacity){
  const pools=new Map(),hidden=[],clip=new T.Matrix4(),frustum=new T.Frustum();
  function collect(root){
    if(!root.visible||!root.parts)return;
    root.updateMatrixWorld(true);
    for(const part of root.parts){
      if(!part.visible||!frustum.intersectsObject(part))continue;
      let batch=pools.get(part.geometry);
      if(!batch){
        batch=new T.InstancedMesh(part.geometry,part.material,capacity);
        batch.castShadow=part.castShadow;batch.receiveShadow=part.receiveShadow;
        batch.frustumCulled=false;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
        batch.count=0;scene.add(batch);pools.set(part.geometry,batch);
      }
      if(batch.count===capacity)continue;
      batch.setMatrixAt(batch.count++,part.matrixWorld);
      part.visible=false;hidden.push(part);
    }
  }
  return {
    begin(camera,pods,chests){
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      pods.forEach(collect);chests.forEach(collect);
      for(const batch of pools.values()){
        batch.visible=batch.count>0;
        if(batch.visible)batch.instanceMatrix.needsUpdate=true;
      }
    },
    end(){
      for(const part of hidden)part.visible=true;
      hidden.length=0;
      for(const batch of pools.values()){batch.visible=false;batch.count=0}
    }
  };
}
