import * as T from '/vendor/three-0.170.0.module.min.js';
import {loadGLB} from '/avatars3d/glb-loader.js';

// Keep the playable scene independent of the download. Each island's model
// travels with its terrace when the server deals a new garden layout.
export function installLandmarks(world,groups,base,proxies,renderer,limited,compare){
  let tick=()=>{},show=()=>{};
  const ready=loadGLB(T,'/models/vault/kingdom.glb').then(({scene})=>{
    const shell=new T.MeshStandardMaterial({vertexColors:true,metalness:.37,roughness:.33});
    const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    scene.traverse(m=>{
      if(!m.isMesh)return;
      m.material=m.material.name==='Energy'?light:shell;
      m.castShadow=m.receiveShadow=!limited;
    });
    const names=[
      ['Treasury','Sun dial','Bank diamond'],['Emerald arch'],
      ['Orrery','Astral core','Orbit 0','Orbit 1','Orbit 2'],
      ['Frozen gate'],['Foundry','Sunbreaker']
    ];
    const models=names.map((parts,i)=>{
      const group=new T.Group();
      for(const name of parts){
        const part=scene.getObjectByName(name);
        if(!part)throw new Error('Missing landmark '+name);
        group.add(part);
      }
      if(i){
        group.position.set(base.x+7.9,0,base.z+7.9);
        group.rotation.y=-3*Math.PI/4;
      }else group.position.z=-33;
      return group;
    });
    const gem=models[0].getObjectByName('Bank diamond'),height=gem.position.y;
    const core=models[2].getObjectByName('Astral core');
    const rings=[0,1,2].map(i=>models[2].getObjectByName('Orbit '+i));
    const hammer=models[4].getObjectByName('Sunbreaker'),rest=hammer.rotation.z;
    const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
    tick=time=>{
      const t=still?1:time;
      gem.position.y=height+.16*Math.sin(t*1.76);
      gem.rotation.y=t*.67;
      core.rotation.y=-t*.44;
      rings.forEach((ring,i)=>ring.rotation.set(.32+i*.86,t*.22+i*1.14,t*.35+i*.5,'YXZ'));
      hammer.rotation.z=rest+.042*Math.sin(t*1.45);
    };
    models.forEach((model,i)=>(i?groups[i-1]:world).add(model));
    show=enabled=>{
      models.forEach(m=>m.visible=enabled);
      proxies.forEach(m=>m.visible=!enabled);
      renderer.shadowMap.needsUpdate=true;
    };
    show(true);
    if(!compare){
      for(const m of proxies){
        m.removeFromParent();
        m.traverse(o=>o.geometry?.dispose());
      }
      proxies.length=0;
    }
    return true;
  }).catch(error=>{console.warn('Using basic Vault Rush scenery',error);return false});
  return {ready,update:t=>tick(t),show:enabled=>show(enabled)};
}
