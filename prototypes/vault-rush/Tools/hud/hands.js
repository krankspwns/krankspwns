// Saves the web game's first-person hands, for every avatar, as Unity resources.
// node hands.js <web game address> <web game folder> <Assets/Resources/HD>
const {chromium}=require('playwright'),fs=require('fs'),zlib=require('zlib');const [,,url,web,out]=process.argv;
(async()=>{
const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('PAGE',e.message));
await p.route('**/vault/hands-open.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(web+'/public/vault/hands.js','utf8')+'\nexport {scales,over,plain,NAILS,DEFAULT};'}));
await p.goto(url+'/vault.html',{waitUntil:'domcontentloaded'});
const got=await p.evaluate(async()=>{
 const T=await import('/vendor/three-0.170.0.module.min.js'),{loadStageGLB}=await import('/avatars3d/glb-loader.js'),H=await import('/vault/hands-open.js');
 const {scene}=await loadStageGLB(T,'/models/vault/hands.glb');const shapes=[],ids={},raw=[];let low=9,high=-9;
 const B=A=>{const u=new Uint8Array(A.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
 const save=(name,g)=>{const P=g.attributes.position,N=g.attributes.normal,C=g.attributes.color,U=g.attributes.uv,n=P.count,p=new Float32Array(n*3),q=new Int8Array(n*4),c=new Uint8Array(n*4).fill(255),w=new Uint8Array(n*4);
  for(let i=0;i<n;i++){p.set([P.getX(i),P.getY(i),P.getZ(i)],i*3);q.set([N.getX(i),N.getY(i),N.getZ(i)].map(x=>Math.round(x*127)),i*4);if(C)c.set((name==='bracer'?[C.getX(i),C.getY(i),C.getZ(i)]:Array(3).fill(C.getX(i))).map(x=>Math.round(Math.sqrt(Math.min(1,x))*255)),i*4);
   if(U){const x=U.getX(i),y=U.getY(i);low=Math.min(low,x,y);high=Math.max(high,x,y);w.set([Math.round(Math.max(0,Math.min(1,x))*255),Math.round(Math.max(0,Math.min(1,y))*255)],i*4)}}
  const ix=Uint32Array.from(g.index.array);ids[name]=shapes.length;shapes.push({n,t:ix.length});raw.push(...[p,q,c,w,ix].map(B))};
 scene.traverse(m=>{if(m.isMesh){m.geometry.attributes.position.normalized=true;save(m.parent.name,m.geometry)}});save('bracer',H.hammerBracer().geometry);
 const sheet=document.createElement('canvas');sheet.width=sheet.height=2048;const G=sheet.getContext('2d');let slot=0;const seen={};const tone=new T.Color();
 const piece=([name,paint,finish='soft'])=>{if(!(name in ids))return null;let at=-1,c=[1,1,1];
  if(typeof paint==='function'){const v=document.createElement('canvas');v.width=v.height=256;paint(v.getContext('2d'),256,256);const px=v.getContext('2d').getImageData(0,0,256,256).data;let same=true;for(let i=4;i<px.length&&same;i+=4)same=px[i]===px[0]&&px[i+1]===px[1]&&px[i+2]===px[2];
   if(same)c=tone.setRGB(px[0]/255,px[1]/255,px[2]/255,T.SRGBColorSpace).toArray();
   else{const key=v.toDataURL();at=seen[key]??=(G.drawImage(v,slot%8*256,(slot>>3)*256),slot++);if(slot>64)throw Error('Too many sleeves')}}else c=tone.setHex(paint).toArray();
  return [ids[name],finish,at,...c.map(x=>+x.toFixed(4))]};
 const people={};
 for(const [name,o] of [...Object.entries(H.WARDROBE),['',H.DEFAULT]]){
  const look={arm:o.arm.map(piece).filter(Boolean),bare:o.arm.length===1};
  // One painted palm serves all three poses.
  const skin=o.scaled?piece([o.shape+'-fist',H.over(H.plain(o.hand),H.scales(...o.scaled)),o.finish]):null;
  for(const pose of H.POSES){const list=[skin?[ids[o.shape+'-'+pose],...skin.slice(1)]:piece([o.shape+'-'+pose,o.hand,o.finish])];
   if(o.plates)list.push(piece(['plates-'+pose,...o.plates]));if(o.claws)list.push(piece(['claws-'+pose,o.claws,'sheen']));
   if(o.shape==='slim'&&H.NAILS[name])list.push(piece(['nails-'+pose,H.NAILS[name],'sheen']));if(o.talons)list.push(piece(['talons',...o.talons]));if(o.studs)list.push(piece(['studs',...o.studs]));
   if(o.shape==='glove')list.push(...(o.worn||[]).map(piece));look[pose]=list.filter(Boolean)}
  people[name]=look}
 return {head:{shapes,people,bracer:ids.bracer},raw,slot,low,high,sheet:sheet.toDataURL('image/png')}});
let at=0;const body=got.raw.map(x=>Buffer.from(x,'base64'));got.head.shapes.forEach((s,i)=>{s.at=at;for(let k=0;k<5;k++)at+=body[i*5+k].length});
const head=Buffer.from(JSON.stringify(got.head)),size=Buffer.alloc(4);size.writeInt32LE(head.length);
fs.writeFileSync(out+'/hands.bytes',zlib.gzipSync(Buffer.concat([size,head,...body]),{level:9}));fs.writeFileSync(out+'/sleeves.png',Buffer.from(got.sheet.split(',')[1],'base64'));
console.log(got.slot,'painted sleeves',Object.keys(got.head.people).length,'avatars','uv',got.low,got.high,fs.statSync(out+'/hands.bytes').size>>10,'KB',fs.statSync(out+'/sleeves.png').size>>10,'KB');await b.close()})();
