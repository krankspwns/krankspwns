import * as T from '/vendor/three-0.170.0.module.min.js';

// Static shrines have baked world coordinates, including UVs and vertex tint.
// Group only matching surfaces. Tier changes still update the source materials.
export function shrineBatches(parent,parts){
  const sets=new Map();
  for(const m of parts){
    if(!sets.has(m.material))sets.set(m.material,[]);
    sets.get(m.material).push(m);
  }
  const groups=[];
  for(const list of sets.values()){
    if(list.length<2)continue;
    const source=list[0],geometry=new T.BufferGeometry();
    for(const [key,attr] of Object.entries(source.geometry.attributes)){
      const data=new Float32Array(list.reduce((n,m)=>n+m.geometry.attributes[key].array.length,0));
      let i=0;
      for(const m of list){
        const a=m.geometry.attributes[key].array;
        data.set(a,i);i+=a.length;
      }
      geometry.setAttribute(key,new T.BufferAttribute(data,attr.itemSize));
    }
    const mesh=new T.Mesh(geometry,source.material);
    mesh.userData.baked=true;
    mesh.castShadow=source.castShadow;mesh.receiveShadow=source.receiveShadow;
    mesh.visible=false;parent.add(mesh);groups.push({list,mesh,source});
  }
  return on=>{
    for(const {mesh,list,source} of groups){
      mesh.visible=on;mesh.material=source.material;
      for(const m of list)m.visible=!on;
    }
  };
}

// Contact shadows, team rings and the animated vent rings. Copy each pose
// and current colour, then restore the source objects after the render.
export function fieldBatches(scene,shadowGeo,shadow,traps,pods,stations){
  const hidden=[],batches=[];
  function pool(geo,material,count){
    const mesh=new T.InstancedMesh(geo,material,count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);batches.push(mesh);
    return mesh;
  }
  const shadows=pool(shadowGeo,shadow,12);
  const plain=()=>new T.MeshBasicMaterial({toneMapped:false});
  const rings=pool(new T.RingGeometry(.71-.075,.71,48),plain(),12);
  const vents=traps[0].o.children.slice(0,3).map(m=>pool(m.geometry,plain(),4));
  // All supply columns share a radius and tint. Additive blending permits
  // both faces and every visible pickup to render in a single pass.
  const column=pods[0].column,beam=column.material.clone();
  beam.vertexShader='attribute float power;varying float strength;\n'+beam.vertexShader
    .replace('h=uv.y;', 'h=uv.y;strength=power;')
    .replace('modelViewMatrix*','modelViewMatrix*instanceMatrix*');
  beam.fragmentShader=beam.fragmentShader.replace('uniform float uPower;','varying float strength;').replace('uPower*','strength*');
  beam.forceSinglePass=true;
  const beams=pool(column.geometry.clone(),beam,pods.length);
  const power=new T.InstancedBufferAttribute(new Float32Array(pods.length),1);
  beams.geometry.setAttribute('power',power);
  const glows=pool(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:pods[0].aura.material.map,color:pods[0].aura.material.color,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false
  }),pods.length);
  const alpha=new T.InstancedBufferAttribute(new Float32Array(pods.length),1);
  glows.geometry.setAttribute('brightness',alpha);
  glows.material.onBeforeCompile=s=>{
    s.vertexShader='attribute float brightness; varying float strength;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nstrength=brightness;')
      .replace('#include <project_vertex>',`
        vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
        mvPosition.xy+=transformed.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader='varying float strength;\n'+s.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.a*=strength;');
  };
  const sample=stations[0],n=stations.length;
  const rims=pool(sample.rim.geometry,plain(),n),seals=pool(sample.sigil.geometry,plain(),n);
  const rails=pool(sample.rails[0].geometry,plain(),2*n);
  const decks=sample.decks.map(m=>pool(m.geometry,m.material,n));
  const bounds=new T.Sphere();
  function add(mesh,part,frustum){
    if(!part.visible||mesh.count>=mesh.instanceMatrix.count)return;
    part.updateWorldMatrix(true,false);
    bounds.center.setFromMatrixPosition(part.matrixWorld);bounds.radius=1.7;
    if(!frustum.intersectsSphere(bounds))return;
    mesh.setMatrixAt(mesh.count,part.matrixWorld);
    if(mesh===beams)power.setX(mesh.count,part.material.uniforms.uPower.value);
    else if(mesh===glows)alpha.setX(mesh.count,part.material.opacity);
    else if(mesh.material!==part.material)mesh.setColorAt(mesh.count,part.material.color);
    mesh.count++;
    part.visible=false;hidden.push(part);
  }
  return {
    begin(actors,frustum){
      for(const mesh of batches)mesh.count=0;
      for(const a of actors.values())if(a.root.visible){
        add(shadows,a.contact,frustum);add(rings,a.ring,frustum);
      }
      for(const station of stations){
        if(station.gate.visible){
          add(rims,station.rim,frustum);add(seals,station.sigil,frustum);
        }
        if(station.raft.visible){
          for(let i=0;i<decks.length;i++)add(decks[i],station.decks[i],frustum);
          for(const rail of station.rails)add(rails,rail,frustum);
        }
      }
      for(const pod of pods)if(pod.visible){
        add(beams,pod.column,frustum);add(glows,pod.aura,frustum);
      }
      if(glows.count)alpha.needsUpdate=true;
      if(beams.count)power.needsUpdate=true;
      for(const {o} of traps)if(o.visible)for(let i=0;i<3;i++)add(vents[i],o.children[i],frustum);
      for(const mesh of batches){
        mesh.visible=mesh.count>0;
        if(!mesh.visible)continue;
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
    },
    end(){
      for(const mesh of batches)mesh.visible=false;
      for(const part of hidden)part.visible=true;
      hidden.length=0;
    }
  };
}
