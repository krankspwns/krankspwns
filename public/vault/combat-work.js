import * as T from '/vendor/three-0.170.0.module.min.js';

// GLB animation channels target named nodes. The primitive and its wrapper
// below each node are identity transforms. Borrow the node's world matrix
// without freezing any animated nodes, bones, gear or attachment sockets.
export function jointMatrices(asset,on){
  if(!asset?.primitives||!!asset.sharedTransforms===on)return;
  if(!on){
    for(const [object,matrix] of asset.sharedTransforms){
      object.matrixWorld=matrix;
      object.matrixAutoUpdate=object.matrixWorldAutoUpdate=true;
      object.matrixWorldNeedsUpdate=true;
    }
    asset.sharedTransforms=null;
    return;
  }
  const originals=asset.sharedTransforms=new Map(),identity=new T.Matrix4();
  function share(object){
    if(!object.parent||!object.matrixAutoUpdate||!object.matrixWorldAutoUpdate)return;
    object.updateMatrix();
    if(!object.matrix.equals(identity))return;
    originals.set(object,object.matrixWorld);
    object.matrixWorld=object.parent.matrixWorld;
    object.matrixAutoUpdate=object.matrixWorldAutoUpdate=false;
  }
  for(const {mesh} of asset.primitives){
    if(mesh.parent&&mesh.parent!==asset.scene&&!asset.nodes.includes(mesh.parent))share(mesh.parent);
    share(mesh);
  }
}

// Keep the original instance order and full geometry. A single aggregate
// sphere previously kept all four sides of the court active at once.
export function courtInstances(mesh,poses,padding){
  const geo=mesh.geometry;
  if(!geo.boundingBox)geo.computeBoundingBox();
  const boxes=poses.map(p=>geo.boundingBox.clone().applyMatrix4(p).expandByScalar(padding));
  mesh.computeBoundingSphere();
  const ids=poses.map((_,i)=>i);
  return (frustum,shadowPass)=>{
    let n=0,dirty=false;
    const all=!frustum||(shadowPass&&mesh.castShadow);
    for(let i=0;i<boxes.length;i++){
      if(!all&&!frustum.intersectsBox(boxes[i]))continue;
      if(ids[n]!==i){
        mesh.setMatrixAt(n,poses[i]);ids[n]=i;dirty=true;
      }
      n++;
    }
    mesh.count=n;
    if(dirty)mesh.instanceMatrix.needsUpdate=true;
  };
}

// The armoury shares geometry and materials between copies of an item.
// Keep independent hinge transforms and leave first-person equipment alone.
export function weaponBatches(scene){
  const pools=new Map(),hidden=[];
  return {
    begin(actors){
      for(const a of actors.values()){
        const gear=a.gear.userData.gear;
        if(!a.root.visible||!a.rig.visible||!a.gear.visible||!gear?.visible||!gear.userData.arsenal)continue;
        gear.updateWorldMatrix(true,true);
        for(const part of gear.children){
          if(!part.visible||!part.isMesh)continue;
          let pool=pools.get(part.geometry);
          if(!pool){
            pool={parts:[],mesh:null};pools.set(part.geometry,pool);
          }
          pool.parts.push(part);
        }
      }
      for(const [geo,pool] of pools){
        const parts=pool.parts;
        if(parts.length<2)continue;
        const src=parts[0];
        if(!pool.mesh){
          const m=pool.mesh=new T.InstancedMesh(geo,src.material,12);
          m.castShadow=src.castShadow;m.receiveShadow=src.receiveShadow;
          m.instanceMatrix.setUsage(T.DynamicDrawUsage);
          scene.add(m);
        }
        const m=pool.mesh;
        m.count=0;
        for(const part of parts){
          if(m.count>=12||part.material!==m.material||part.castShadow!==m.castShadow)continue;
          m.setMatrixAt(m.count++,part.matrixWorld);
          hidden.push(part);part.visible=false;
        }
        m.visible=m.count>0;
        m.instanceMatrix.needsUpdate=true;
        m.computeBoundingSphere();
      }
    },
    end(){
      for(const part of hidden)part.visible=true;
      hidden.length=0;
      for(const pool of pools.values()){
        if(pool.mesh)pool.mesh.visible=false;
        pool.parts.length=0;
      }
    }
  };
}

// Only weld identical corners, including normals, UV seams and baked tint.
// Hash collisions are harmless misses. Face order and winding never change.
export function indexedSurface(g){
  const {position:p,normal:n,color:c,uv:u}=g.attributes;
  if(g.index||!p||!n||!c||!u||p.count<192)return g;
  const ids=new (p.count>65535?Uint32Array:Uint16Array)(p.count);
  const sources=new Uint32Array(p.count),table=new Uint32Array(2048);
  const bits=new Uint32Array(p.array.buffer,p.array.byteOffset,p.array.length);
  let count=0;
  for(let i=0;i<p.count;i++){
    const x=i*3;
    const h=(bits[x]^Math.imul(bits[x+1],31)^Math.imul(bits[x+2],131))>>>0;
    const key=(h^(h>>>11)^(h>>>22))&2047;
    const id=table[key]-1;
    if(id>=0){
      const j=sources[id],y=j*3;
      if(bits[x]===bits[y]&&bits[x+1]===bits[y+1]&&bits[x+2]===bits[y+2]&&
        n.array[x]===n.array[y]&&n.array[x+1]===n.array[y+1]&&n.array[x+2]===n.array[y+2]&&
        c.array[x]===c.array[y]&&c.array[x+1]===c.array[y+1]&&c.array[x+2]===c.array[y+2]&&
        u.array[2*i]===u.array[2*j]&&u.array[2*i+1]===u.array[2*j+1]){
        ids[i]=id;continue;
      }
    }
    ids[i]=count;sources[count++]=i;table[key]=count;
  }
  if(count*44+ids.byteLength>=p.count*44)return g;
  const compact=new T.BufferGeometry();
  for(const [key,a] of Object.entries(g.attributes)){
    const out=new T.BufferAttribute(new Float32Array(count*a.itemSize),a.itemSize);
    for(let i=0;i<count;i++)out.copyAt(i,a,sources[i]);
    compact.setAttribute(key,out);
  }
  compact.setIndex(new T.BufferAttribute(ids,1));
  compact.boundingSphere=g.boundingSphere?.clone()??null;
  return compact;
}
