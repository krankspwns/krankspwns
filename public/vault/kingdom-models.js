import {islandEffects} from './island-effects.js';
import * as T from '/vendor/three-0.170.0.module.min.js';
import {loadStageGLB} from '/avatars3d/glb-loader.js';

// Keep the playable scene independent of the download. Each island's model
// travels with its terrace when the server deals a new garden layout.
export function installLandmarks(world,groups,base,proxies,renderer,limited,compare,sway){
  let tick=()=>{},show=()=>{},rebuild=()=>{},remark=()=>{};
  const ready=loadStageGLB(T,'/models/vault/kingdom.glb').then(({scene})=>{
    const shell=new T.MeshStandardMaterial({vertexColors:true,metalness:.37,roughness:.33});
    const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    function green(key,weight){
      const material=sway(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),weight,key);
      // Light through thin leaves keeps the shade under the arch from going black.
      const wind=material.onBeforeCompile;
      material.onBeforeCompile=shader=>{
        wind(shader);
        shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n totalEmissiveRadiance+=.32*diffuseColor.rgb;');
      };
      return material;
    }
    // A single opaque draw avoids sorting transparent shards on phones.
    const frost=new T.MeshStandardMaterial({vertexColors:true,roughness:.19,metalness:.13});
    const shimmer={value:0};
    frost.onBeforeCompile=shader=>{
      shader.uniforms.uShimmer=shimmer;
      shader.vertexShader='varying vec3 vIce;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vIce=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.rgb*=vec3(.19,.63,1.);');
      shader.fragmentShader='varying vec3 vIce;uniform float uShimmer;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          float sweep=fract(dot(vIce,vec3(.034,.053,.026))-uShimmer*.148);
          float glint=1.-smoothstep(.0,.044,abs(sweep-.5));
          float top=smoothstep(4.,15.,vIce.y);
          totalEmissiveRadiance+=diffuseColor.rgb*(.23+.27*top)
            +vec3(.38,.94,1.)*(.31*edge+glint*(.12+.52*edge));
        `);
    };
    const effects=islandEffects(limited);
    const surfaces={
      Amethyst:effects.Amethyst,Magma:effects.Magma,
      Glacier:frost,
      'Vault gardens':green('vaultIvy','.9'),
      'Palm fans':green('palm','mix(.84,3.1,smoothstep(8.,12.,wp.y))'),
      'Pond flowers':green('pond','.40'),
      'Fir boughs':green('fir','1.05')
    };
    scene.traverse(m=>{
      if(!m.isMesh)return;
      m.material=m.material.name==='Energy'?light:shell;
      m.castShadow=m.receiveShadow=!limited;
    });
    const names=[
      ['Treasury','Sun dial','Bank diamond','Regalia','Escapement','Balconies','Vault gardens'],['Emerald arch','Palm fans','Pond flowers'],
      ['Orrery','Amethyst','Astral core','Orbit 0','Orbit 1','Orbit 2'],
      ['Frozen gate','Fir boughs','Glacier'],['Foundry','Magma','Sunbreaker']
    ];
    const models=names.map((parts,i)=>{
      const group=new T.Group();
      for(const name of parts){
        const part=scene.getObjectByName(name);
        if(!part)throw new Error('Missing landmark '+name);
        if(surfaces[name])part.traverse(m=>{if(m.isMesh){m.material=surfaces[name];m.customDepthMaterial=m.material.windDepth}});
        if(name==='Foundry'||name==='Astral core')part.traverse(m=>{
          if(m.isMesh&&m.material===shell)m.material=name==='Foundry'?effects.basalt:effects.globe;
        });
        group.add(part);
      }
      if(i){
        const {offset,lookout}=vaultMap.levels;
        group.position.set(base.x+offset,lookout.n*lookout.rise,base.z+offset);
        group.rotation.y=-3*Math.PI/4;
      }else group.position.set(0,2.15,-34.5);
      return group;
    });
    effects.install(models);
    const gem=models[0].getObjectByName('Bank diamond'),height=gem.position.y;
    const vault=models[0],dial=vault.getObjectByName('Sun dial');
    const teeth=vault.getObjectByName('Escapement'),crest=vault.getObjectByName('Regalia');
    const flare=new T.MeshBasicMaterial({color:0xffcc54,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const pulse=new T.Mesh(new T.RingGeometry(.95,1,80),flare);
    pulse.position.set(0,8.7,4.44);vault.add(pulse);
    // The event is keyed to the shared banking clock, including for spectators.
    const halo=new T.Mesh(new T.RingGeometry(1.77,1.92,64),new T.MeshBasicMaterial({color:0xffed84,side:T.DoubleSide}));
    halo.rotation.x=-Math.PI/2;halo.position.set(0,.74,6.8);vault.add(halo);
    // Soft light at the foot of the lock without a full-screen bloom pass.
    const pixels=new Uint8Array(64*64*4);
    for(let i=0;i<4096;i++){
      const d=Math.hypot((i%64)-31.5,Math.floor(i/64)-31.5)/32;
      pixels.set([255,255,255,255*Math.pow(Math.max(0,1-d),2)],i*4);
    }
    const map=new T.DataTexture(pixels,64,64);map.needsUpdate=true;
    const glow=(x,y,z,color,w,h)=>{
      const sprite=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,
        toneMapped:false,blending:T.AdditiveBlending}));
      sprite.position.set(x,y,z);sprite.scale.set(w,h,1);vault.add(sprite);return sprite;
    };
    const pool=glow(0,1.04,7.04,0xffac25,16,5);
    const shine=glow(0,3.15,7.5,0xedeeff,6,6);
    for(const side of [-1,1])glow(side*4.6,1.2,5.1,0xff9726,9,5);
    const core=models[2].getObjectByName('Astral core');
    const rings=[0,1,2].map(i=>models[2].getObjectByName('Orbit '+i));
    const hammer=models[4].getObjectByName('Sunbreaker'),rest=hammer.rotation.z;
    const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
    tick=(time,age,gentle,dt,people,dealt,tier)=>{
      effects.update(time,dt,still||gentle,people,dealt,tier);
      shimmer.value=still||gentle?0:time;
      const t=still?1:time;
      const u=still?1:Math.min(1,Math.max(0,age/1.6));
      const kick=Math.sin(Math.PI*u)*(1-u);
      dial.rotation.z=.075*Math.sin(t*.43)+kick*.74;
      teeth.rotation.z=-t*.088-kick*1.58;
      crest.position.z=kick*1.05;
      pulse.visible=u<1;pulse.scale.setScalar(2.8+u*7.8);flare.opacity=.88*(1-u);
      halo.scale.setScalar(1+.075*Math.sin(t*2.6)+kick*.32);
      gem.position.y=height+.25*Math.sin(t*1.76)+kick*1.48;
      gem.rotation.y=t*.67;
      shine.position.y=gem.position.y;
      shine.material.opacity=.48+.08*Math.sin(t*3)+kick*.65;
      pool.material.opacity=.83+.12*Math.cos(t*2)+kick;
      core.rotation.y=-t*.44;
      rings.forEach((ring,i)=>ring.rotation.set(.32+i*.86,t*.22+i*1.14,t*.35+i*.5,'YXZ'));
      hammer.rotation.z=rest+.042*Math.sin(t*1.45);
    };
    // The HD map brings its own vault. It turns on the same axles, so the motion below drives it too.
    rebuild=({still,layers,jewel})=>{
      jewel(gem);
      const drop=part=>part.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.visible=false}});
      for(const name of ['Treasury','Balconies','Vault gardens']){const part=vault.getObjectByName(name);drop(part);part.removeFromParent()}
      for(const [axle,name] of [[dial,'dial'],[teeth,'teeth'],[crest,'boss']]){
        drop(axle);
        for(const mesh of layers[name]||[]){mesh.position.sub(vault.position).sub(axle.userData.home);axle.add(mesh)}
      }
      world.add(still);renderer.shadowMap.needsUpdate=true;
    };
    // So do the gardens. Turning parts are handed over in the pose they were modelled in.
    const axles={core:[core],hammer:[hammer],...Object.fromEntries(rings.map((r,i)=>['orbit'+i,[r]]))};
    for(const a of Object.values(axles))a[1]=a[0].matrix.compose(a[0].position,a[0].quaternion,a[0].scale).clone();
    remark=(i,{still,layers,lava})=>{
      const model=models[i+1],drop=part=>part.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.visible=false}});
      for(const name of names[i+1]){
        const part=model.getObjectByName(name);
        if(name==='Magma'){if(lava)part.traverse(m=>{if(m.isMesh)m.material=lava});continue}
        drop(part);if(!Object.values(axles).some(a=>a[0]===part))part.visible=false;
      }
      model.updateMatrix();
      for(const [name,[axle,rest]] of Object.entries(axles)){
        const back=model.matrix.clone().multiply(rest).invert();
        for(const mesh of layers[name]||[]){mesh.updateMatrix();mesh.applyMatrix4(back);axle.add(mesh)}
      }
      groups[i].add(still);renderer.shadowMap.needsUpdate=true;
    };
    for(const axle of [dial,teeth,crest])axle.userData.home=axle.position.clone();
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
  return {ready,update:(...args)=>tick(...args),show:enabled=>show(enabled),rebuildVault:parts=>rebuild(parts),rebuildMark:(i,parts)=>remark(i,parts)};
}
