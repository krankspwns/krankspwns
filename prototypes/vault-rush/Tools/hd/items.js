// node items.js          treasure, gear and Guardians -> items.bytes
// node items.js suits    robot suits, summoning crystals and arrivals -> suits.bytes
// node items.js effects  sparks, springs, return cannons, garden signs -> effects.bytes and two scar pictures
const KIND=['suits','effects'].includes(process.argv[2])?process.argv[2]:'items';
const {chromium}=require('playwright'),fs=require('fs'),zlib=require('zlib');(async()=>{
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log('PAGE',e.message.slice(0,400)));p.on('console',m=>/warn|error/.test(m.type())&&!/GL Driver|KHR/.test(m.text())&&console.log(m.text().slice(0,300)));
await p.addInitScript(()=>{Object.defineProperty(navigator,'hardwareConcurrency',{value:8});Object.defineProperty(navigator,'deviceMemory',{value:8})});
// The web module keeps its builders to itself.
await p.route('**/vault/summons.js*',async q=>{const w=await q.fetch();q.fulfill({response:w,body:await w.text()+'\nexport {chassis,altar,arrival};'})});
for(const [file,names] of [['healing','sculpture,basin,bud,crest,cross,cut'],['dive-impact','fractures']])await p.route('**/vault/'+file+'.js*',async q=>{const w=await q.fetch();q.fulfill({response:w,body:await w.text()+'\nexport {'+names+'};'})});
await p.goto('http://127.0.0.1:3399/_t/items.html');await p.waitForFunction(()=>document.title==='ready',null,{timeout:90000});
const out=await p.evaluate(async KIND=>{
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
 if(KIND==='suits'){
  // The badge above each one is drawn by the HUD instead.
  const strip=o=>{for(const c of [...o.children])if(c.isSprite)o.remove(c)};
  const names=(o,list)=>list.forEach((n,i)=>o.children[i].name=n);
  for(const astral of [false,true]){
   const hold=new T.Group(),id='suit'+(+astral);summons.chassis(hold,make,astral);
   const [base,wave,skill,drop]=hold.children;
   names(base,['body','collar0','collar1','plate0','plate1','leg0','arm0','leg1','arm1']);base.children[0].children.find(o=>o.isGroup).name='rotor';
   for(const n of [6,8])base.children[n].children.filter(o=>o.isGroup).at(-1).name='burst'+(n===6?0:1);
   names(drop,['gate','ring','sparks']);drop.children[3].name='tube';
   save(id,base);save(id+'wave',wave);save(id+'skill',astral?skill:(()=>{const row=skill.children[0];row.position.set(0,0,0);row.scale.set(1,1,1);return row})());save(id+'drop',drop);
  }
  for(let type=0;type<4;type++){
   const hold=new T.Group();summons.altar(hold,make,type);const [root,ritual]=hold.children;strip(root);
   const [core,ghost,...rest]=root.children,cups=new T.Group();core.name='core';ghost.name='ghost';
   rest.forEach((o,i)=>{if(i%2)o.name='shard'+(i>>1);else cups.add(o)});make.cast(cups);cups.traverse(o=>o.castShadow=false);root.add(cups);
   // Hairline edges become slim bars.
   const lines=core.children.find(o=>o.isLineSegments),e=lines.geometry.attributes.position,a=new T.Vector3(),b=new T.Vector3(),bar=new T.CylinderGeometry(.006,.006,1,4,1),pale=make.lit(0xfff7de);core.remove(lines);
   const frame=new T.Group();core.add(frame);
   for(let i=0;i<e.count;i+=2){a.fromBufferAttribute(e,i).multiply(lines.scale);b.fromBufferAttribute(e,i+1).multiply(lines.scale);const m=new T.Mesh(bar,pale);m.position.copy(a).add(b).multiplyScalar(.5);m.scale.y=a.distanceTo(b);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());frame.add(m)}
   make.cast(frame);save('altar'+type,root);save('ritual'+type,ritual);
  }
  for(const slot of [0,1]){const hold=new T.Group();summons.arrival(hold,make,slot);const fx=hold.children[0].children.find(o=>o.isGroup);fx.children.find(o=>o.isGroup).name='cracks';fx.children.filter(o=>o.isMesh).forEach((o,i)=>o.name=i?'circle'+(i-1):'beam');save('arrive'+slot,fx)}
  return {items,shapes,looks,cuts:[],places:{}};
 }
 if(KIND==='effects'){
  // Loose shapes that Unity repeats many times a frame.
  const plain=make.lit(0xffffff),flat=(name,geo)=>{const g=new T.Group();g.add(new T.Mesh(geo,plain));save(name,g)},V=T.Vector2,tau=Math.PI*2;
  const spokes=[];for(let i=0;i<12;i++){const a=i*Math.PI/6+.09*Math.sin(i*3),x=Math.cos(a),y=Math.sin(a),r=i%3===0?1.13:i%2?.87:.66;spokes.push(.32*x-.048*y,.32*y+.048*x,0,.32*x+.048*y,.32*y-.048*x,0,x*r,y*r,0)}
  const raw=(p,i)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));if(i)g.setIndex(i);return g};
  const corners=[],tri=[];for(let arm=0;arm<2;arm++)for(let i=0;i<=36;i++){const u=i/36,a=u*8.4+arm*Math.PI+.15*Math.sin(i*2.1),radius=(.24+.06*Math.sin(i*2.7))*Math.sin(u*Math.PI),j=corners.length/3;for(const side of [-1,1]){const q=radius+side*.028*Math.sin(u*Math.PI);corners.push(q*Math.cos(a),q*Math.sin(a),1.2-u*1.47)}if(i)tri.push(j-2,j-1,j,j,j-1,j+1)}
  flat('~octa',new T.OctahedronGeometry(1));flat('~box',new T.BoxGeometry(1,1,1));flat('~ball',new T.IcosahedronGeometry(1,1));flat('~drum',new T.CylinderGeometry(1,1,1,8));flat('~cone',new T.ConeGeometry(1,1,8).rotateX(-Math.PI/2));
  flat('~spokes',raw(spokes));flat('~coil',raw(corners,tri));flat('~streak',raw([-.042,.04,0,-.035,.052,0,.03,.11,.28,-.027,.056,.005,-.022,.06,.005,.028,.095,.21]));
  flat('~hit',new T.RingGeometry(.82,1,40));flat('~edge',new T.RingGeometry(3.92,4,64));flat('~mark',new T.RingGeometry(3.45,3.82,4,1,0,.24));flat('~disc',new T.CircleGeometry(4,64));flat('~bullseye',new T.RingGeometry(.42,.57,24));
  flat('~halo',new T.TorusGeometry(1,.039,5,36));flat('~inlay',new T.TorusGeometry(1,.029,5,48));flat('~wave',new T.TorusGeometry(1,.032,6,72));flat('~hoop',new T.TorusGeometry(1,.022,6,48).rotateX(Math.PI/2));flat('~shock',new T.TorusGeometry(1,.048,6,32));flat('~crownring',new T.TorusGeometry(2.6,.048,6,72).rotateX(Math.PI/2));
  flat('~curtain',new T.CylinderGeometry(.76,1,1,32,1,true).translate(0,.5,0));flat('~cross',healing.cut(healing.cross,.06,.03));
  const place=new T.Shape();[[-.48,-1],[.48,-1],[.99,.56],[.62,.92],[-.62,.92],[-.99,.56]].forEach(([x,y],i)=>i?place.lineTo(x,y):place.moveTo(x,y));place.closePath();
  {const g=new T.Group();g.add(new T.Mesh(new T.ExtrudeGeometry(place,{depth:.12,bevelThickness:.045,bevelSize:.04,bevelSegments:2}),new T.MeshStandardMaterial({metalness:.48,roughness:.28})));save('plate',g)}
  // Healing springs.
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.35});kit.finery?.finish(metal,{scale:1.2});
  for(const k of ['basin','bud','crest']){const g=new T.Group();g.add(new T.Mesh(healing.sculpture(healing[k]),metal));save(k,g)}
  // Return cannon, crown beacon and one garden sign.
  const stage=new T.Scene();island.islandEffects(stage,make);const [seal,,,,cannon,,,,beacon]=stage.children;
  cannon.position.set(0,0,0);cannon.rotation.set(0,0,0);const tube=cannon.getObjectByName('Return cannon'),muzzle=tube.children.at(-1);tube.name='barrel';muzzle.children[0].name='trail';muzzle.children[1].name='ring';save('cannon',cannon);
  const flare=beacon.children[0];flare.position.set(0,0,0);flare.children.find(o=>o.isGroup).name='coronet';save('beacon',flare);
  const [spin,gate]=seal.children.filter(o=>o.isGroup);spin.name='spin';spin.children[0].name='light';gate.name='gate';for(const c of [...gate.children])if(c.isSprite)gate.remove(c);gate.children[0].name='trim';seal.position.set(0,0,0);gate.position.set(0,0,0);gate.rotation.set(0,0,0);save('seal',seal);
  {const g=new T.Group();make.beam(g,0xffc95c,.55,16,.5);save('shaft',g)}{const g=new T.Group();make.beam(g,0xffc95c,.4,14,.45);save('pillar',g)}
  // Jump mushrooms, near and far, and the diamond light at the centre.
  const pads={};scene.traverse(o=>{if(o.isInstancedMesh&&['Pedestals','Stems','Caps'].includes(o.name))(pads[o.name]||=[]).push(o)});
  for(const [n,list] of Object.entries(pads)){const size=o=>o.geometry.attributes.position.count;list.sort((a,b)=>size(b)-size(a));list.forEach((o,i)=>{const g=new T.Group();g.name='cap';g.add(new T.Mesh(o.geometry,o.material));g.children[0].name='body';save('pad'+n+(i?'Far':''),g)})}
  flat('~count',new T.RingGeometry(1.83,1.95,48).rotateX(-Math.PI/2));
  flat('~launch',new T.TorusGeometry(1,.033,5,40).rotateX(-Math.PI/2));
  {const g=new T.Group(),d=new T.Mesh(new T.OctahedronGeometry(),make.std(0x9ff8ff,.05,.1,{emissive:0x2bd8f0,emissiveIntensity:1.3,flatShading:true}));d.name='diamond';d.position.set(0,6.5,0);d.scale.set(.62,1.05,.62);d.castShadow=true;g.add(d);make.glow(g,0x6ff0ff,5,0,6.5,0,.65);const c=make.beam(g,0x7df3ff,1.35,6.2,.22);c.rotation.x=Math.PI;save('centre',g)}
  const scars=[false,true].map(ice=>dives.fractures(ice).image.toDataURL('image/png').split(',')[1]);
  return {items,shapes,looks,cuts:[],places:{},scars};
 }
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
 const m=vaultMap,xz=p=>[p.x,p.z];return {items,shapes,looks,cuts,places:{crates:m.crates.map(xz),drops:m.drops.map(xz),passages:m.passages.map(xz)}}},KIND);
await b.close();
if(out.scars){out.scars.forEach((x,i)=>fs.writeFileSync(['scar-fire.png','scar-ice.png'][i],Buffer.from(x,'base64')));delete out.scars}
const blob=[];let at=0;for(const s of out.shapes){s.at=at;for(const d of s.d){const x=Buffer.from(d,'base64');blob.push(x);at+=x.length}delete s.d}
const head=Buffer.from(JSON.stringify(out)),n=Buffer.alloc(4);n.writeInt32LE(head.length);const gz=zlib.gzipSync(Buffer.concat([n,head,...blob]),{level:9});fs.writeFileSync(KIND+'.bytes',gz);fs.writeFileSync(KIND+'.json',head);
console.log('size',gz.length,'shapes',out.shapes.length,'cuts',out.cuts.length,out.cuts.map(c=>c.sides.length/4));
out.looks.forEach((l,i)=>console.log(i,JSON.stringify(l)));
for(const [k,v] of Object.entries(out.items))console.log(k,'nodes',v.nodes.length,'parts',v.parts.length,'halos',v.halos.length,'verts',v.parts.reduce((a,p)=>a+out.shapes[p.shape].n,0),v.nodes.filter(n=>n.name).map(n=>n.name).join('|').slice(0,260));
})().catch(e=>{console.log('FAIL',e.message.slice(0,900));process.exit(1)});
