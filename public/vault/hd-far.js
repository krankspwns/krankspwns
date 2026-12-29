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

// Picks a list for each piece from how far its box is from the eye and how fine this screen is.
// Pieces near the line of sight use the look that can open up; the rest use a plain one (`whole`), because a
// surface that may vanish stops phone graphics chips from skipping what is hidden behind it.
export function lighter(T,renderer,unit,sight){
  const pieces=[],eye=new T.Vector3(),back=new T.Matrix4(),size=new T.Vector2();let reach=0;
  return {
    // `ids` are this mesh's own triangles; the lighter ones arrive later through `lists`.
    add(mesh,ids,whole=null){
      const g=mesh.geometry,p=g.attributes.position,box=new T.Box3(),v=new T.Vector3(),w=p.data.array,seen=new Uint8Array(p.count);
      box.makeEmpty();for(const i of ids)if(!seen[i]){seen[i]=1;box.expandByPoint(v.set(w[i*8],w[i*8+1],w[i*8+2]))}
      g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());
      const piece={mesh,box,shapes:[g],level:0,open:mesh.material,whole};pieces.push(piece);return piece;
    },
    lists(piece,lists){
      const full=piece.shapes[0],Type=full.index.array.constructor;let last=full;
      for(const l of lists){
        if(l){const g=new T.BufferGeometry();for(const k in full.attributes)g.setAttribute(k,full.attributes[k]);g.setIndex(new T.BufferAttribute(new Type(l),1));g.boundingBox=full.boundingBox;g.boundingSphere=full.boundingSphere;last=g}
        piece.shapes.push(last);
      }
    },
    look(camera){
      reach=sight.value.length()+1.1;renderer.getDrawingBufferSize(size);const pixels=size.y*camera.projectionMatrix.elements[5]/2; // how tall one metre is, one metre away
      for(let i=0;i<pieces.length;i++){
        const {mesh,box,shapes,open,whole}=pieces[i];if(shapes.length<2&&!whole)continue;
        eye.copy(camera.position).applyMatrix4(back.copy(mesh.matrixWorld).invert());const far=box.distanceToPoint(eye)*unit;
        if(whole)mesh.material=far>reach?whole:open;
        if(shapes.length<2)continue;
        let level=0;FAR.forEach((error,k)=>{if(far*(k+1===pieces[i].level?1.06:1)>error*pixels)level=k+1});
        if(level!==pieces[i].level){pieces[i].level=level;mesh.geometry=shapes[level]}
      }
    }
  };
}
