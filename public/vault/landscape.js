import {courtInstances} from './combat-work.js';
import * as T from '/vendor/three-0.170.0.module.min.js';
import {loadStageGLB} from '/avatars3d/glb-loader.js';

// Paint overlapping pairs of leaf strokes once. The same seamless,
// mipmapped shading texture works across all the island palettes.
function leafStrokes(){
  const tile=document.createElement('canvas');
  tile.width=tile.height=256;
  const ctx=tile.getContext('2d');
  ctx.fillStyle='#bcbcbc';ctx.fillRect(0,0,256,256);
  let seed=73;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<330;i++){
    const x=rand()*256,y=rand()*256,a=rand()*2.2-1.1,size=.5+rand()*.8;
    const tone=Math.floor(138+rand()*110);
    for(const u of [0,x<128?256:-256])for(const v of [0,y<128?256:-256]){
      if(x+u < -34||x+u>290||y+v < -34||y+v>290)continue;
      ctx.setTransform(size*Math.cos(a),size*Math.sin(a),-size*Math.sin(a),size*Math.cos(a),x+u,y+v);
      for(const side of [-1,1]){
        ctx.beginPath();ctx.moveTo(0,0);
        ctx.quadraticCurveTo(side*2,16,side*18,14);
        ctx.quadraticCurveTo(side*12,1,0,0);
        const c=tone+(side===1?0:-26);
        ctx.fillStyle='rgba('+c+','+c+','+c+',.82)';ctx.fill();
      }
    }
  }
  const map=new T.CanvasTexture(tile);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

// Record placements alongside their basic versions. Batch repeated pieces in
// the parent's coordinate system so islands can still move independently.
export function landscape({renderer,limited,compare,baker,swaps,sway,dissolve}){
  const sites=[],outerWall=[],court=[];
  let installed=false;
  function site(parent,colors){
    const basic=new T.Group(),model=new T.Group(),pieces=new Map();
    parent.add(basic);
    const batch=baker(basic);
    function place(name,x,y,z,yaw=0,w=1,h=w,d=w){
      if(!pieces.has(name))pieces.set(name,[]);
      pieces.get(name).push(new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,h,d)).setPosition(x,y,z));
    }
    function cliff(x,y,z,r,depth,seed){
      place('Crag',x,y,z,seed*.73,r/10,depth/14);
    }
    function tree(x,z,h,seed){
      for(const name of ['Boughs','Crown foliage'])place(name,x,0,z,seed*1.7,h/4.15);
    }
    const s={parent,basic,model,pieces,colors,place,batch,cliff,tree,streams:[]};
    sites.push(s);return s;
  }

  function show(on){
    if(!installed)return;
    for(const s of sites){s.model.visible=on;s.basic.visible=!on}
    renderer.shadowMap.needsUpdate=true;
  }
  async function load(){
    const {scene}=await loadStageGLB(T,'/models/vault/landscape.glb');
    scene.updateMatrixWorld(true);
    const cache=new Map();
    function parts(name){
      if(cache.has(name))return cache.get(name);
      const meshes=[];
      scene.getObjectByName(name)?.traverse(m=>{
        if(m.isMesh)meshes.push({geo:m.geometry.applyMatrix4(m.matrixWorld),lit:m.material.name==='Energy'});
      });
      if(!meshes.length)throw new Error('Missing landscape model '+name);
      cache.set(name,meshes);
      return meshes;
    }
    const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.83});
    const tile=new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.32});
    const lamp=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    const timber=dissolve(new T.MeshLambertMaterial({vertexColors:true}));
    const leaf=new T.MeshLambertMaterial({map:leafStrokes(),vertexColors:true});
    sway(leaf,'.94*smoothstep(1.,3.,position.y)','bough');
    dissolve(leaf);
    // Keep the soil and raised end caps rigid while the trailing leaves move.
    const garden=sway(new T.MeshStandardMaterial({vertexColors:true,roughness:.72,side:T.DoubleSide}),
      `max(smoothstep(.78,1.13,position.y)*(abs(position.x)>1.40 && position.y<.98 ? 0. : 1.),
        (abs(position.z)>.53 && abs(position.x)<1.4 && position.y>.4 && position.y<.78 ? .58 : 0.))`,'parterre');
    const ivy=sway(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),'.64','hanging');
    const materials={'Ivy cascade':ivy,Parterre:garden,Compass:tile,Paving:tile,'Prize steps':tile,Lookout:tile,Causeway:tile,'Grand stair':tile,Boughs:timber,'Crown foliage':leaf};
    const crowns=new Map();
    function tint(geo,palette){
      if(crowns.has(palette))return crowns.get(palette);
      const tinted=geo.clone(),attr=tinted.attributes.color;
      const uv=[],pos=tinted.attributes.position;
      const normal=tinted.attributes.normal,v=new T.Vector3();
      const [shade,mid,sun]=palette.map(hex=>new T.Color(hex)),c=new T.Color();
      for(let i=0;i<attr.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        uv.push(.51*x+.29*z,.49*y-.31*z+.08*x);
        // Angle foliage normals upward to pick up skylight on the shaded side.
        v.fromBufferAttribute(normal,i);v.y+=.68;v.normalize();
        normal.setXYZ(i,v.x,v.y,v.z);
        const k=Math.sqrt(attr.getX(i));
        if(k<.48)c.copy(shade).lerp(mid,k/.48).multiplyScalar(.72+k);
        else c.copy(mid).lerp(sun,(k-.48)/.52);
        c.multiplyScalar(1.28);
        attr.setXYZ(i,Math.min(1,c.r),Math.min(1,c.g),Math.min(1,c.b));
      }
      tinted.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      crowns.set(palette,tinted);
      return tinted;
    }
    const flow=parts('Spillway')[0].geo,foam=parts('Foam')[0].geo;
    const pos=flow.attributes.position,uv=[];
    for(let i=0;i<pos.count;i++)uv.push(.5+pos.getX(i)/4,1+pos.getY(i)/20);
    flow.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    function cascade(geo,palette){
      const tinted=geo.clone(),attr=tinted.attributes.color;
      const accent=new T.Color(palette[1]),leafColor=new T.Color();
      for(let i=0;i<attr.count;i++){
        leafColor.fromBufferAttribute(attr,i);
        if(leafColor.g<=leafColor.r)continue;
        const intensity=leafColor.g;
        leafColor.multiplyScalar(.44);
        leafColor.r+=accent.r*intensity*.75;leafColor.g+=accent.g*intensity*.75;leafColor.b+=accent.b*intensity*.75;
        attr.setXYZ(i,leafColor.r,leafColor.g,leafColor.b);
      }
      return tinted;
    }
    for(const s of sites){
      for(const [name,poses] of s.pieces){
        for(const {geo,lit} of parts(name)){
          const geometry=name==='Crown foliage'?tint(geo,s.colors):
            name==='Ivy cascade'&&s!==sites[0]?cascade(geo,s.colors):geo;
          const material=lit?lamp:materials[name]||stone;
          const mesh=new T.InstancedMesh(geometry,material,poses.length);
          if(material.windDepth)mesh.customDepthMaterial=material.windDepth;
          poses.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
          mesh.castShadow=!limited&&!lit&&name!=='Compass'&&name!=='Paving'&&name!=='Crag';
          mesh.receiveShadow=!limited&&!lit;
          // A viewer inside the central deck cannot see its outer face.
          if(s===sites[0]&&['Crag','Aqueduct','Ivy cascade'].includes(name))outerWall.push(mesh);
          if(s===sites[0]&&poses.length>1)court.push(courtInstances(mesh,poses,name==='Parterre'||name==='Crown foliage'||name==='Ivy cascade'?1.3:.02));
          s.model.add(mesh);
        }
      }
      if(s.streams.length){
        // One water and one foam draw per island, including its lower falls.
        const material=s.streams[0].material;
        const curtains=new T.InstancedMesh(flow,material,s.streams.length);
        const froth=new T.MeshBasicMaterial({color:material.uniforms.high.value,vertexColors:true});
        const lips=new T.InstancedMesh(foam,froth,s.streams.length);
        s.streams.forEach(({x,y,z,a,w,h},i)=>{
          const depth=Math.min(1,h/9);
          const pose=new T.Matrix4().makeRotationY(a).setPosition(x,y,z);
          curtains.setMatrixAt(i,pose.clone().scale(new T.Vector3(w/4,h/20,depth)));
          lips.setMatrixAt(i,pose.scale(new T.Vector3(w/4,Math.min(1,h/5),depth)));
        });
        s.model.add(curtains,lips);
      }
    }
    // Commit all replacements together only after validating every part.
    for(const s of sites)s.parent.add(s.model);
    installed=true;
    show(true);
    if(!compare){
      for(const s of sites){
        s.basic.removeFromParent();
        for(let i=swaps.length-1;i>=0;i--)if(swaps[i].mesh.parent===s.basic)swaps.splice(i,1);
        s.basic.traverse(o=>{o.geometry?.dispose();o.customDepthMaterial?.dispose()});
        s.basic.clear();
      }
      sites.length=0;
    }
    return true;
  }
  function update(eye){
    const visible=eye.y<0||eye.x*eye.x+eye.z*eye.z>(vaultMap.arenaRadius-2)**2;
    for(const mesh of outerWall)mesh.visible=visible;
  }
  return {site,show,update,filter(f,shadow){for(const compact of court)compact(f,shadow)},load:()=>load().catch(error=>{console.warn('Using basic terrain',error);return false})};
}
