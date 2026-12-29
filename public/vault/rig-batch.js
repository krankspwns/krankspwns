import * as T from '/vendor/three-0.170.0.module.min.js';
import { clothShader } from '/avatars3d/fabric.js';

// Rigid GLB pieces have independent moving parents. Use one bone per piece
// so the original rig, sockets and animation clips remain authoritative.
const hidden=new T.Matrix4().makeScale(0,0,0);
// These vertices have exactly one influence. Avoid three unused matrix
// texture lookups per vertex. Keep standard weights for depth and aura passes.
function rigidShader(shader){
  shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>',`
    #ifdef USE_SKINNING
      mat4 boneMatX=getBoneMatrix(skinIndex.x);
      mat4 boneMatY=mat4(0.),boneMatZ=mat4(0.),boneMatW=mat4(0.);
    #endif
  `);
}
function palette(source,clothed){
  const material=new T.MeshStandardMaterial({vertexColors:true,side:source.side,roughness:1,metalness:1});
  material.onBeforeCompile=shader=>{
    rigidShader(shader);
    const vary='varying vec2 vFinish; varying vec3 vLight;';
    shader.vertexShader=vary+'attribute vec2 finish; attribute vec3 emission;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish; vLight=emission;');
    shader.fragmentShader=vary+'\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=vFinish.x;')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=vFinish.y;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vLight;');
    if(clothed)clothShader(shader);
  };
  if(clothed)material.customProgramCacheKey=()=>'rig-cloth';
  return material;
}

function combine(asset,parts,boss,mask=false){
  const first=parts[0],count=parts.reduce((n,p)=>n+p.geometry.attributes.position.count,0);
  const geo=new T.BufferGeometry();
  function buffer(name,size,Type=Float32Array,normalized=false){
    const attr=new T.BufferAttribute(new Type(count*size),size,normalized);
    geo.setAttribute(name,attr);
    return attr;
  }
  const pos=buffer('position',3),normal=!mask&&buffer('normal',3),color=!mask&&buffer('color',3);
  const index=buffer('skinIndex',4,Uint16Array),weight=buffer('skinWeight',4,Uint8Array,true);
  const finish=!mask&&!boss&&buffer('finish',2),light=!mask&&!boss&&buffer('emission',3);
  const cloth=!mask&&!boss&&parts.some(p=>p.geometry.attributes.cloth)&&buffer('cloth',3);
  // How worn each point is, on the HD map's Guardians.
  const wear=!mask&&parts.every(p=>p.geometry.attributes.wear)&&buffer('wear',2,Uint8Array,true);
  let v=0;
  parts.forEach((part,i)=>{
    const a=part.geometry.attributes,m=part.material,c=boss?new T.Color():m.color;
    for(let j=0;j<a.position.count;j++,v++){
      pos.copyAt(v,a.position,j);
      index.setX(v,i);weight.array[4*v]=255;
      if(mask)continue;
      normal.copyAt(v,a.normal,j);
      if(wear)wear.copyAt(v,a.wear,j);
      if(cloth){if(a.cloth)cloth.copyAt(v,a.cloth,j);else cloth.setZ(v,-1)}
      const tint=a.color;
      color.setXYZ(v,c.r*(tint?.getX(j)??1),c.g*(tint?.getY(j)??1),c.b*(tint?.getZ(j)??1));
      if(!boss){
        finish.setXY(v,m.roughness,m.metalness);
        light.setXYZ(v,m.emissive.r*m.emissiveIntensity,m.emissive.g*m.emissiveIntensity,m.emissive.b*m.emissiveIntensity);
      }
    }
  });
  // Both detail levels use the same vertex buffers. Only indices differ.
  const levels=[];
  function geometry(){
    const level=+!!asset.reduced;
    if(levels[level])return levels[level];
    const g=level?new T.BufferGeometry():geo;
    if(level)for(const [name,a] of Object.entries(geo.attributes))g.setAttribute(name,a);
    const ids=new (count>65535?Uint32Array:Uint16Array)(parts.reduce((n,p)=>n+p.geometry.index.count,0));
    let offset=0,k=0;
    for(const p of parts){
      for(const id of p.geometry.index.array)ids[k++]=offset+id;
      offset+=p.geometry.attributes.position.count;
    }
    g.setIndex(new T.BufferAttribute(ids,1));
    return levels[level]=g;
  }
  const bones=parts.map(()=>new T.Bone());
  const skeleton=new T.Skeleton(bones,bones.map(()=>new T.Matrix4()));
  const mesh=new T.SkinnedMesh(geometry(),mask?new T.MeshBasicMaterial():boss?first.material:palette(first.material,!!cloth));
  if(boss){
    const finish=mesh.material.onBeforeCompile;
    mesh.material.onBeforeCompile=(shader,renderer)=>{finish.call(mesh.material,shader,renderer);rigidShader(shader)};
  }
  mesh.bind(skeleton,new T.Matrix4());
  mesh.receiveShadow=first.receiveShadow;
  mesh.boundingSphere=new T.Sphere(new T.Vector3(),100);
  mesh.frustumCulled=false;mesh.visible=false;
  asset.scene.add(mesh);
  const restore=[];
  return {
    begin(shadows){
      mesh.geometry=geometry();
      mesh.castShadow=shadows&&first.castShadow;
      mesh.visible=true;
      for(let i=0;i<parts.length;i++){
        const p=parts[i];
        let node=p;
        while(node&&node!==asset.scene&&node.visible)node=node.parent;
        bones[i].matrixWorld=node===asset.scene?p.matrixWorld:hidden;
        if(p.visible){p.visible=false;restore.push(p)}
      }
    },
    end(){
      mesh.visible=false;
      for(const p of restore)p.visible=true;
      restore.length=0;
    },
    dispose(){
      mesh.removeFromParent();skeleton.dispose();
      for(const g of levels)g?.dispose();
      if(!boss)mesh.material.dispose();
    }
  };
}

// The mask ignores surface finishes. Batch the remaining rigid pieces
// (textures, translucent fabric, etc.) only while drawing the silhouette.
// The regular rig groups are already active, so exclude their hidden parts.
export function silhouette(asset){
  if(!asset.rigGroups)return null;
  if(asset.silhouette!==undefined)return asset.silhouette;
  const parts=asset.primitives.map(p=>p.mesh).filter(p=>p.visible&&!p.isSkinnedMesh&&p.geometry.index);
  return asset.silhouette=parts.length>1?combine(asset,parts,false,true):null;
}

function prepare(asset,boss){
  const groups=new Map();
  for(const {mesh:p} of asset.primitives){
    const m=p.material,g=p.geometry;
    if(p.isSkinnedMesh||!g.index||!g.attributes.normal||m.transparent||m.map||m.normalMap||m.emissiveMap||m.isShaderMaterial||
       (!boss&&!m.isMeshStandardMaterial))continue;
    // Guardians share live materials for damage flashes and charged attacks.
    const key=boss?m:m.side;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(p);
  }
  return [...groups.values()].filter(parts=>parts.length>1).map(parts=>combine(asset,parts,boss));
}

export function rigBatches(){
  const active=[],culled=[];
  return {
    warm(asset,boss){
      if(!asset?.primitives||asset.rigGroups)return false;
      asset.rigGroups=prepare(asset,boss);
      return true;
    },
    cull(asset){
      if(asset.scene.visible){culled.push(asset.scene);asset.scene.visible=false}
    },
    begin(asset,boss,shadows){
      if(!asset?.primitives)return;
      this.warm(asset,boss);
      for(const group of asset.rigGroups){active.push(group);group.begin(shadows)}
    },
    end(){
      for(const group of active)group.end();
      active.length=0;
      for(const scene of culled)scene.visible=true;
      culled.length=0;
    }
  };
}
