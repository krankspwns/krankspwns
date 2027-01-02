const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try {
 const page=await b.newPage();
 page.on('console',m=>console.log(m.text().slice(0,180)));
 await page.route('**/build-classic',r=>r.fulfill({contentType:'text/html',body:'<script src="/vault/map.js"></script>'}));
 await page.goto((process.env.BASE_URL||'http://localhost:3000')+'/build-classic');
 const chunks=[];
 await page.exposeFunction('appendChunk',s=>chunks.push(Buffer.from(s,'base64')));
 const result=await page.evaluate(async()=>{
 const T=await import('/vendor/three-0.170.0.module.min.js');
 const {scenery}=await import('/vault/scenery.js');
 const scene=new T.Scene(),renderer=new T.WebGLRenderer();
 const kit=scenery(scene,renderer,false,false,true,true,false);
 await kit.maps.ready();if(!await kit.comparison.ready)throw Error("Missing landmarks");kit.comparison.show(true);
 const eye=new T.Vector3(0,48,85),aim=new T.Vector3();
 kit.update({t:1,dt:.016,eye,aim,focus:aim,left:300000,run:true,tricks:[0,1,2,3]});
 scene.updateMatrixWorld(true);
 const list=[];
 scene.traverseVisible(o=>{if(o.isMesh&&o!==kit.sky)list.push(o)});
 const nodes=[{name:'Classic',parent:-1,pos:[0,0,0]}],meshes=[],textures=[],ids=new Map(),parts=[];
 function texture(map){
   if(!map?.image||map.isDataTexture)return -1;
   if(ids.has(map.image))return ids.get(map.image);
   const c=document.createElement('canvas');c.width=map.image.width;c.height=map.image.height;
   c.getContext('2d').drawImage(map.image,0,0);
   const out=Uint8Array.from(atob(c.toDataURL().split(',')[1]),s=>s.charCodeAt(0));
   ids.set(map.image,textures.length);textures.push(out);return textures.length-1;
 }
 for(const o of list){
   const g=o.geometry,a=g.attributes,m=o.material,u=m.uniforms;
   const grass=!!a.tip,flow=!!u?.low,wind=grass||!!m.windDepth;
   if((!a.normal&&!grass)||o.name==='Spore trails'||!a.position.count)continue;
   const copies=o.isInstancedMesh?o.count:1;
   if(!copies)continue;
   const n=a.position.count,k=g.index?.count||n;
   const data=new Float32Array(n*12*copies),idx=new Uint32Array(k*copies);
   const p=new T.Vector3(),color=new T.Color(),uv=new T.Vector2(),mat=new T.Matrix4(),norm=new T.Matrix3();
   const base=m.color||u?.low?.value||new T.Color(1,1,1);
   m.map?.updateMatrix();
   let j=0;
   for(let t=0;t<copies;t++){
     if(o.isInstancedMesh){o.getMatrixAt(t,mat);mat.premultiply(o.matrixWorld)}
     else mat.copy(o.matrixWorld);
     norm.getNormalMatrix(mat);
     const mirrored=mat.determinant()<0;
     const tint=base.clone();
     if(o.instanceColor)tint.multiply(new T.Color().fromBufferAttribute(o.instanceColor,t));
     for(let i=0;i<n;i++){
       p.fromBufferAttribute(a.position,i);
       if(flow){const fall=1-a.uv.getY(i);p.z+=.48*Math.sin(fall*Math.PI);p.x*=1+.7*fall}
       p.applyMatrix4(mat).toArray(data,j);j+=3;
       if(grass)p.set(0,1,0);
       else p.fromBufferAttribute(a.normal,i).applyMatrix3(norm).normalize();
       p.toArray(data,j);j+=3;
       color.copy(tint);
       if(grass)color.copy(u.uRoot.value).lerp(u.uTip.value,a.tip.getX(i));
       else if(a.color&&m.vertexColors)color.multiply(new T.Color().fromBufferAttribute(a.color,i));
       color.toArray(data,j);j+=3;
       data[j++]=grass?a.tip.getX(i):1;
       uv.set(0,0);
       if(a.uv)uv.fromBufferAttribute(a.uv,i);
       if(m.map){uv.applyMatrix3(m.map.matrix);if(!m.map.flipY)uv.y=1-uv.y}
       data[j++]=uv.x;data[j++]=uv.y;
     }
     for(let i=0;i<k;i++)idx[t*k+i]=t*n+(g.index?g.index.getX(i):i);
     if(mirrored)for(let h=t*k;h<(t+1)*k;h+=3)[idx[h],idx[h+1]]=[idx[h+1],idx[h]];
   }
   if(!data.every(Number.isFinite))throw Error('invalid vertices');
   const style=flow?2:grass?3:wind?1:0;
   const node=nodes.length;
   nodes.push({name:o.name||(flow?'Cascade':wind?'Foliage':'Architecture'),parent:0,pos:[0,0,0]});
   meshes.push({node,skin:false,count:n*copies,tri:k*copies,texture:texture(m.map),metal:m.metalness||0,glow:m.isMeshBasicMaterial?1:0,style,twoSided:m.side===T.DoubleSide,shadow:o.castShadow});
   parts.push(data,idx);
 }
 const header=JSON.stringify({nodes,meshes,textures:textures.map(t=>t.length)});
 const bytes=new Uint8Array(await new Blob([header,'\n',...textures,...parts]).arrayBuffer());
 for(let i=0;i<bytes.length;i+=131072){
   const raw=bytes.subarray(i,i+131072);
   let s='';
   for(let k=0;k<raw.length;k+=16384)s+=String.fromCharCode(...raw.subarray(k,k+16384));
   await window.appendChunk(btoa(s));
 }
 return {map:vaultMap.VERSION,bytes:bytes.length,meshes:meshes.length,triangles:meshes.reduce((a,b)=>a+b.tri/3,0)};
 });
 const raw=Buffer.concat(chunks);
 if(raw.length!==result.bytes||result.map!==43||result.triangles<600000)throw Error(JSON.stringify(result));
 const dir=path.resolve(__dirname,'../Unity6/Assets/Resources');
 fs.writeFileSync(path.join(dir,'classic.bytes'),zlib.gzipSync(raw));
 console.log(result);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
