// Lighter triangle lists for HD pieces seen from far away. A list is only used where its largest error is
// smaller than a pixel on this screen, so the picture stays the same with far less work.
export const FAR=[.022,.045,.085]; // metres
// The plaza is cut into rings, so the far side can be light while the near side is whole.
const RINGS=[11,19];
export function parts(area,m){
  if(area!=='court'||m.name==='turf'||m.name==='cliff'||m.ids.length<9000)return [m.ids];
  const out=[...RINGS,0].map(()=>[]),w=m.wide,ids=m.ids;
  for(let t=0;t<ids.length;t+=3){
    const at=c=>(w[ids[t]*8+c]+w[ids[t+1]*8+c]+w[ids[t+2]*8+c])/3+m.mid[c],r=Math.hypot(at(0),at(2))/512,k=RINGS.findIndex(x=>r<x);
    out[k<0?RINGS.length:k].push(ids[t],ids[t+1],ids[t+2]);
  }
  return out.filter(l=>l.length).map(l=>new m.ids.constructor(l));
}
// Three streams of small steps, low bytes first: this is what gzip likes.
export function packFar(lists){
  const count=lists.reduce((s,l)=>s+(l?l.length:0),0),planes=Array.from({length:9},()=>new Uint8Array(count/3)),head=new Uint32Array(lists.length+1);head[0]=lists.length;let t=0;
  lists.forEach((l,i)=>{
    head[i+1]=l?l.length:0;let was=0;
    for(let j=0;l&&j<l.length;j+=3,t++)[l[j]-was,l[j+1]-l[j],l[j+2]-l[j]].forEach((d,c)=>{const z=d<0?-2*d-1:2*d;for(let k=0;k<3;k++)planes[c*3+k][t]=z>>(8*k);if(c===2)was=l[j]});
  });
  const out=new Uint8Array(head.byteLength+count*3);out.set(new Uint8Array(head.buffer));planes.forEach((p,k)=>out.set(p,head.byteLength+k*p.length));return out;
}
export function unpackFar(buf){
  const n=new DataView(buf).getUint32(0,true),head=new Uint32Array(buf,4,n),from=4+n*4,d=new Uint8Array(buf,from),T=d.length/9;let t=0;
  return Array.from(head,length=>{
    if(!length)return null;
    const l=new Uint32Array(length);let was=0;
    for(let j=0;j<length;j+=3,t++){
      const step=c=>{const z=d[c*3*T+t]|d[(c*3+1)*T+t]<<8|d[(c*3+2)*T+t]<<16;return z&1?-(z+1>>1):z>>1};
      was+=step(0);l[j]=was;l[j+1]=was+step(1);l[j+2]=was+step(2);
    }
    return l;
  });
}

// Every piece with the same finish shares one buffer and goes to the graphics chip in one request, which names the
// pieces in view, nearest first. The list for each piece depends on how far its box is and how fine this screen is.
// Pieces near the line of sight use the look that can open up; the rest use a plain one (`whole`), because a
// surface that may vanish stops phone graphics chips from skipping what is hidden behind it.
export function lighter(T,renderer,unit,sight){
  const bundles=[],eye=new T.Vector3(),back=new T.Matrix4(),clip=new T.Matrix4(),cone=new T.Frustum(),size=new T.Vector2(),byDistance=(a,b)=>a.far-b.far;
  // three.js draws anything marked as a batch from these lists of ranges; our own shaders ignore the rest of it.
  function layer(geometry,material,room,name,parent){
    const mesh=new T.Mesh(geometry,material);
    Object.assign(mesh,{isBatchedMesh:true,_multiDrawStarts:new Int32Array(room),_multiDrawCounts:new Int32Array(room),_multiDrawCount:0,_multiDrawInstances:null,_matricesTexture:null,_indirectTexture:null,_colorsTexture:null,colorTexture:null});
    mesh.scale.setScalar(unit);mesh.updateMatrix();mesh.matrixAutoUpdate=false;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.visible=false;mesh.name=name;parent.add(mesh);
    mesh.put=(from,count)=>{mesh._multiDrawStarts[mesh._multiDrawCount]=from*4;mesh._multiDrawCounts[mesh._multiDrawCount++]=count};
    return mesh;
  }
  const shell=(base,index)=>{const g=new T.BufferGeometry();for(const k in base.attributes)g.setAttribute(k,base.attributes[k]);g.setIndex(new T.BufferAttribute(index,1));g.boundingSphere=new T.Sphere(new T.Vector3(),1);return g};
  return {
    // `list`: [{wide,turned,tint,mid,slot,ids:[one list per piece]}], all with the same finish. `slot` counts pieces in file order.
    // Returns a group, which can be moved and turned like any mesh.
    bundle(list,open,whole,name){
      const parent=new T.Group();parent.name=name;
      const corners=list.reduce((n,m)=>n+m.wide.length/8,0),wide=new Int16Array(corners*8),turned=new Int8Array(corners*4),tint=new Uint8Array(corners*4),index=new Uint32Array(list.reduce((n,m)=>n+m.ids.reduce((k,l)=>k+l.length,0),0)),pieces=[];
      let at=0,put=0;
      for(const m of list){
        wide.set(m.wide,at*8);turned.set(m.turned,at*4);tint.set(m.tint,at*4);
        for(let k=at*8,e=k+m.wide.length;k<e;k+=8)for(let c=0;c<3;c++)wide[k+c]+=m.mid[c];
        for(const [k,ids] of m.ids.entries()){
          const low=[1e6,1e6,1e6],high=[-1e6,-1e6,-1e6],from=put;
          for(const i of ids){index[put++]=i+at;for(let c=0;c<3;c++){const v=wide[(i+at)*8+c];if(v<low[c])low[c]=v;if(v>high[c])high[c]=v}}
          pieces.push({slot:m.slot+k,box:new T.Box3(new T.Vector3(...low),new T.Vector3(...high)),corner:at,ranges:[[from,ids.length]],far:0,level:0});
        }
        at+=m.wide.length/8;
      }
      const g=new T.BufferGeometry(),near=new T.InterleavedBuffer(wide,8);
      g.setAttribute('position',new T.InterleavedBufferAttribute(near,3,0));g.setAttribute('uv',new T.InterleavedBufferAttribute(near,2,3,true));g.setAttribute('uv1',new T.InterleavedBufferAttribute(near,2,5,true));g.setAttribute('normal',new T.BufferAttribute(turned,4,true));g.setAttribute('color',new T.BufferAttribute(tint,4,true));
      const full=shell(g,index),b={pieces,seen:[],base:g,parent,name,open:layer(full,open,pieces.length,name,parent),plain:whole&&layer(shell(g,index),whole,pieces.length,name+'-plain',parent),light:null,look:whole||open};
      if(b.plain)b.plain.geometry.setIndex(full.index); // one copy on the graphics chip
      bundles.push(b);parent.userData.bundle=b;return parent;
    },
    // The lighter lists arrive later: FAR.length for every piece, in the same order.
    lists(b,lists){
      const list=(p,k)=>lists[p.slot*FAR.length+k],index=new Uint32Array(b.pieces.reduce((n,p)=>FAR.reduce((m,_,k)=>m+(list(p,k)?.length||0),n),0));let put=0;if(!index.length)return;
      b.pieces.forEach(p=>FAR.forEach((_,k)=>{
        const l=list(p,k);if(!l){p.ranges.push(p.ranges.at(-1));return}
        const from=put;for(const v of l)index[put++]=v+p.corner;p.ranges.push([from,l.length,true]);
      }));
      b.light=layer(shell(b.base,index),b.look,b.pieces.length,b.name+'-light',b.parent);
    },
    look(camera){
      camera.updateMatrixWorld();renderer.getDrawingBufferSize(size);
      const pixels=size.y*camera.projectionMatrix.elements[5]/2,reach=sight.value.length()+1.1; // pixels: how tall one metre is, one metre away
      for(const b of bundles){
        const world=b.open.matrixWorld,layers=[b.open,b.plain,b.light];
        eye.copy(camera.position).applyMatrix4(back.copy(world).invert());cone.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(world));
        b.seen.length=0;for(const m of layers)if(m)m._multiDrawCount=0;
        for(const p of b.pieces)if(cone.intersectsBox(p.box)){p.far=p.box.distanceToPoint(eye)*unit;b.seen.push(p)}
        b.seen.sort(byDistance);
        for(const p of b.seen){
          let level=0;if(p.ranges.length>1)FAR.forEach((error,k)=>{if(p.far*(k+1===p.level?1.06:1)>error*pixels)level=k+1});
          p.level=level;const [from,count,light]=p.ranges[level],m=light?b.light:p.far>reach&&b.plain||b.open;
          if(!m._multiDrawCount)p.box.getCenter(m.geometry.boundingSphere.center); // where three.js sorts it
          m.put(from,count);
        }
        for(const m of layers)if(m)m.visible=m._multiDrawCount>0;
      }
    }
  };
}
