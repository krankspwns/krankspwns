const {chromium}=require('playwright'),fs=require('fs'),zlib=require('zlib');(async()=>{
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log('PAGE',e.message.slice(0,400)));p.on('console',m=>/warn|error/.test(m.type())&&!/GL Driver|KHR/.test(m.text())&&console.log(m.text().slice(0,300)));
await p.addInitScript(()=>{Object.defineProperty(navigator,'hardwareConcurrency',{value:8});Object.defineProperty(navigator,'deviceMemory',{value:8})});
await p.goto('http://127.0.0.1:3399/_t/items.html');await p.waitForFunction(()=>document.title==='ready',null,{timeout:90000});
const out=await p.evaluate(async()=>{
 step([0,5,20],[0,2,0],42,0);
 const items={},shapes=[],looks=[],ids=new Map(),lk=new Map(),note=[];
 const B=(A)=>{const u=new Uint8Array(A.buffer,A.byteOffset,A.byteLength);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
 const shape=g=>{if(ids.has(g))return ids.get(g);const P=g.attributes.position,N=g.attributes.normal,C=g.attributes.color,W=g.attributes.wear,n=P.count;
  const p=new Float32Array(n*3),q=new Int8Array(n*4),c=new Uint8Array(n*4).fill(255),w=new Uint8Array(n*4);
  for(let i=0;i<n;i++){p.set([P.getX(i),P.getY(i),P.getZ(i)],i*3);if(N)q.set([N.getX(i),N.getY(i),N.getZ(i)].map(x=>Math.round(x*127)),i*4);if(C)c.set([C.getX(i),C.getY(i),C.getZ(i)].map(x=>Math.round(Math.sqrt(Math.min(1,Math.max(0,x)))*255)),i*4);if(W)w.set([Math.round(W.getX(i)*255),Math.round(W.getY(i)*255)],i*4)}
  const ix=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:n},(_,i)=>i);
  ids.set(g,shapes.length);shapes.push({n,t:ix.length,d:[p,q,c,w,ix].map(B)});return shapes.length-1};
 const look=m=>{if(lk.has(m))return lk.get(m);const k=m.type.includes('Standard')?m.customProgramCacheKey():'',f=/hd-prop-([a-z]+)([\d.]+)/.exec(k),gd=/hd-guardian-(\w+)/.exec(k);
  const L={type:gd?(gd[1]==='true'?'darkplate':'goldplate'):f?f[1]:m.type.includes('Standard')?'plain':m.type==='MeshBasicMaterial'?'lit':'shader',scale:f?+f[2]:1,tint:m.color?m.color.toArray():[1,1,1],metal:m.metalness??0,rough:m.roughness??1,emit:m.emissive?m.emissive.clone().multiplyScalar(m.emissiveIntensity).toArray():[0,0,0],vc:!!m.vertexColors,two:m.side===2,alpha:m.transparent?m.opacity:1,add:m.blending===2,flat:!!m.flatShading,map:!!m.map};
  if(L.type==='shader'){const s=m.fragmentShader;L.type=/float side=sign/.test(s)?'goldeneye':/float head=length\(t\)/.test(s)?'goldcore':/slit=pow/.test(s)?'darkeye':/float facet=abs/.test(s)?'core':/uPower/.test(s)?'beam':/heart=exp/.test(s)?'portal':'other';
   if(L.type==='core'||L.type==='goldcore'){const v=/HOME/.test(s)?null:s;L.src=s.match(/vec2 q=\(vP\.xy-(vec2\([^)]*\))\)\/([\d.]+)/)?.slice(1);L.cols=[...s.matchAll(/(?:deep=|mid=|hot=)(vec3\([^)]*\))/g)].map(x=>x[1]);L.faces=s.match(/\*([\d.]+)\/6\.2831853\)-\.5\)\*2/)?.[1]}
   if(L.type==='portal')L.tint=m.uniforms.uTint.value.toArray();
   if(L.type==='beam'){L.tint=m.uniforms.uColor.value.toArray();L.alpha=m.uniforms.uPower.value}}
  lk.set(m,looks.length);looks.push(L);return looks.length-1};
 const save=(name,root)=>{root.updateMatrixWorld(true);const nodes=[],parts=[],halos=[];
  const go=(o,parent)=>{const i=nodes.length;nodes.push({name:o.name||'',parent,p:o.position.toArray(),r:[o.rotation.x,o.rotation.y,o.rotation.z],order:o.rotation.order,s:o.scale.toArray(),ud:o.userData.axis?{axis:o.userData.axis,sign:o.userData.sign}:undefined,hide:o.visible?undefined:1});
   if(o.isSprite)halos.push({node:i,tint:o.material.color.toArray(),alpha:o.material.opacity,size:o.scale.x});
   else if(o.isInstancedMesh){const M=new T.Matrix4(),q=new T.Quaternion(),a=new T.Vector3(),z=new T.Vector3(),e=new T.Euler();for(let k=0;k<o.count;k++){o.getMatrixAt(k,M);M.decompose(a,q,z);e.setFromQuaternion(q);parts.push({node:nodes.length,shape:shape(o.geometry),look:look(o.material),cast:0});nodes.push({name:o.name+k,parent:i,p:a.toArray(),r:[e.x,e.y,e.z],order:'XYZ',s:z.toArray()})}}
   else if(o.isMesh&&o.geometry.attributes.position?.count&&(!o.geometry.index||o.geometry.index.count))parts.push({node:i,shape:shape(o.geometry),look:look(o.material),cast:o.castShadow?1:0})
   for(const c of o.children)go(c,i)};
  go(root,-1);items[name]={nodes,parts,halos}};
 // The browser flags the animated groups by order; name them so Unity can find them.
 const chest=make.chest();await new Promise(f=>setTimeout(f,400));
 for(const tier of [0,1,2]){chest.children[0].name='model';for(const c of chest.children[0].children)if(c.isGroup)c.name=Math.abs(c.position.z+.47)<.01&&Math.abs(c.position.y-.67)<.01?'lid':'lock';chest.pose(-1,0,true,0,100+50*tier,Infinity,false,tier);save('chest'+tier,chest)}
 const pod=make.crate();await new Promise(f=>setTimeout(f,300));pod.core.name='core';pod.core.position.set(0,.84,0);save('crate',pod);
 save('crown',make.crown());save('royal',make.crown(true));save('sack',(()=>{const s=make.sack();s.coins.name='coins';return s})());
 for(const k of ['hammer','spear','bomb','hook','medkit','rocket','magnet','bubble','banana','mine'])save(k,make.gear(k));
 save('net',netLauncher(make.finery));
 {const m=make.mine();const [ring,beacon,body]=m.children;ring.name='ring';beacon.name='beacon';body.name='body';save('trap',m)}
 {const m=make.station(),[body,field]=m.children,[core,w0,w1]=body.children;body.name='body';field.name='field';core.name='core';w0.name='wing0';w1.name='wing1';core.children[1].name='mint';const plus=core.children.find(c=>c.isGroup);plus.name='plus';plus.children[0].name='halo';plus.children[1].name='mint';['tint','node','wave','edge'].forEach((n,i)=>field.children[i].name=n);save('station',m)}
 {const g=new T.Group(),light=make.lit(0xfff0b8);g.add(make.finery.parcel(make,light));save('parcel',g)}
 for(const [n,royal] of [['gate',false],['gate3',true]]){const g=make.finery.gate(make,royal);g.children.at(-1).name='well';make.beam(g,royal?0xffba30:0xab54ff,1.4,1.8,.48);save(n,g)}
 {const w=new T.Group();make.spearWake(w);save('wake',w)}
 note.push(JSON.stringify(gu.map(o=>o.children.map(c=>c.type))));
 make.gems(4);step([0,5,20],[0,2,0],42,0);const gems=[];scene.traverse(o=>{if(o.isInstancedMesh&&o.material.uniforms?.uSide&&o.instanceMatrix.count===4)gems.push(o)});
 const cuts=gems.map(o=>{const t=new T.Color();o.getColorAt(0,t);return {shape:shape(o.geometry),tint:t.toArray(),sides:o.material.uniforms.uSide.value.flatMap(v=>v.toArray())}});
 gu.forEach((o,i)=>{o.visible=true;const m=o.asset.scene,chest=m.getObjectByName('Chest'),head=m.getObjectByName('Helmet');chest.parent.name='spine';let k=0,c=0;for(const s of [-1,1])m.getObjectByName('Leg '+s).parent.name='hip '+s;
  for(const n of chest.children){if(n.isSprite)n.name='glow';else if(n.isMesh&&!n.name){if(n.geometry.attributes.position.count===12)n.name='crack'+c++;else if(n.children.length===1){n.children[0].name='seam'+k;n.name='socket'+k++}}}
  for(const n of head.children)if(n.isSprite)n.name='eyeglow';save(['golden','obsidian'][i],m)});
 const m=vaultMap,xz=p=>[p.x,p.z];return {items,shapes,looks,cuts,places:{crates:m.crates.map(xz),drops:m.drops.map(xz),passages:m.passages.map(xz)}}});
await b.close();
const blob=[];let at=0;for(const s of out.shapes){s.at=at;for(const d of s.d){const x=Buffer.from(d,'base64');blob.push(x);at+=x.length}delete s.d}
const head=Buffer.from(JSON.stringify(out)),n=Buffer.alloc(4);n.writeInt32LE(head.length);const gz=zlib.gzipSync(Buffer.concat([n,head,...blob]),{level:9});fs.writeFileSync('items.bytes',gz);fs.writeFileSync('items.json',head);
console.log('size',gz.length,'shapes',out.shapes.length,'cuts',out.cuts.length,out.cuts.map(c=>c.sides.length/4));
out.looks.forEach((l,i)=>console.log(i,JSON.stringify(l)));
for(const [k,v] of Object.entries(out.items))console.log(k,'nodes',v.nodes.length,'parts',v.parts.length,'halos',v.halos.length,'verts',v.parts.reduce((a,p)=>a+out.shapes[p.shape].n,0),v.nodes.filter(n=>n.name).map(n=>n.name).join('|').slice(0,260));
})().catch(e=>{console.log('FAIL',e.message.slice(0,900));process.exit(1)});
