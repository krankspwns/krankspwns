// Saves what the shared roster files leave out: bump and glow maps, shine, cloth, see-through parts,
// each rig's real resting pose, its own moves, and the 14 wearable accessories with their fit.
// Run from anywhere: node Tools/avatars/finish.cjs [avatar ...]. Needs Playwright Chromium.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const web=path.resolve(__dirname,'../../../../public'),out=path.resolve(__dirname,'../../Unity6/Assets/Resources/Roster');
const catalog=JSON.parse(fs.readFileSync(path.join(web,'models/avatars/manifest.json')));
const only=process.argv.slice(2),pick=l=>l.map(a=>a.id).filter(id=>!only.length||only.includes(id));
const pack=(head,blobs)=>zlib.gzipSync(Buffer.concat([Buffer.from(JSON.stringify(head)+'\n'),...blobs]),{level:9});
const open=file=>{const d=zlib.gunzipSync(fs.readFileSync(file)),end=d.indexOf(10);return [JSON.parse(d.subarray(0,end)),d.subarray(end+1)]};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader']});
  const fresh=async()=>{
    const page=await browser.newPage();
    await page.route('http://roster.local/**',r=>{
      const key=new URL(r.request().url()).pathname;
      if(key==='/avatars3d/model-index.js')return r.abort();
      if(key==='/extract')return r.fulfill({contentType:'text/html',body:'<html></html>'});
      if(!/^\/(vendor|avatars3d|models)\/[a-zA-Z0-9_.\/-]+$/.test(key)||key.includes('..'))return r.abort();
      return r.fulfill({path:path.join(web,key)});
    });
    await page.goto('http://roster.local/extract');
    await page.evaluate(()=>{
      window.b64=u8=>{let s='';for(let i=0;i<u8.length;i+=32768)s+=String.fromCharCode(...u8.subarray(i,i+32768));return btoa(s)};
      window.floats=a=>b64(new Uint8Array(Float32Array.from(a).buffer));
      // Base colour is already in the shared file. These maps hold data or light, so detail matters more than alpha.
      window.pictures=()=>{const list=[],ids=new Map();return {list,add(t,data){
        if(!t?.image)return -1;const key=t.image;if(ids.has(key))return ids.get(key);
        const c=document.createElement('canvas');c.width=t.image.width;c.height=t.image.height;c.getContext('2d').drawImage(t.image,0,0);
        ids.set(key,list.length);list.push({data,body:c.toDataURL('image/jpeg',.95).split(',')[1]});return list.length-1}}};
    });
    return page;
  };
  const save=(name,head,blobs)=>{const file=path.join(out,name+'.bytes');fs.writeFileSync(file,pack(head,blobs));return fs.statSync(file).size};
  const buffers=l=>l.map(x=>Buffer.from(x,'base64'));
  let cloth;
  const avatar=async(page,id)=>{
    const got=await page.evaluate(async({id,worn})=>{
      const T=await import('/vendor/three-0.170.0.module.min.js'),{character,standAt,fitAccessory}=await import('/avatars3d/studio.js');
      const model=await character(id);standAt(model,1.6);
      const root=model.scene;root.updateMatrixWorld(true);
      const order=[],index=new Map();(function walk(o){index.set(o,order.length);order.push(o);o.children.forEach(walk)})(root);
      const nodes=order.map(o=>({name:o.name||'Part',at:o.position.toArray(),turn:o.quaternion.toArray(),size:o.scale.toArray()}));
      const maps=pictures(),streams=[],parts=[];let sheet=null;
      root.traverseVisible(o=>{
        if(!o.isMesh)return;const m=o.material,a=o.geometry.attributes;
        const part={node:index.get(o),count:a.position.count,first:new T.Vector3().fromBufferAttribute(a.position,0).applyMatrix4(o.matrixWorld).toArray(),
          rough:m.roughness,metal:m.metalness,emit:m.emissive.clone().multiplyScalar(m.emissiveIntensity).toArray(),glow:maps.add(m.emissiveMap,false),
          bump:maps.add(m.normalMap,true),depth:m.normalMap?m.normalScale.x:0,both:m.side===T.DoubleSide,clear:!!m.transparent,cloth:-1,laid:false,scarf:[],fade:false};
        if(m.roughnessMap||m.metalnessMap||m.aoMap||m.alphaTest)throw Error(id+' uses a map this exporter does not know');
        // The shared file keeps one see-through value per part. Blush and mist also fade across the surface.
        if(m.transparent&&m.vertexColors&&a.color?.itemSize===4){part.fade=true;streams.push(floats(Array.from({length:a.color.count},(_,i)=>a.color.getW(i))))}
        const kind=m.customProgramCacheKey();
        if(kind==='cloth'||kind==='scarf'){
          const s={uniforms:{},vertexShader:'',fragmentShader:''};m.onBeforeCompile(s);sheet=s.uniforms.clothSheet.value;
          if(kind==='scarf')part.scarf=s.uniforms.scarf.value.toArray();
          else if(a.cloth){
            const z=a.cloth.getZ(0),same=Array.from({length:a.cloth.count},(_,i)=>a.cloth.getZ(i)).every(v=>v===z);
            if(z>99&&same)part.cloth=z-100;else{part.laid=true;streams.push(floats(a.cloth.array))}
          }
        }
        parts.push(part);
      });
      const clips=[];
      for(const name of ['Idle','Walk','Jog','Run','Celebrate']){
        const c=model.animations.find(c=>c.name===name);if(!c)continue;
        const tracks=[];
        for(const t of c.tracks){
          const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(t.name),node=T.PropertyBinding.findNode(root,nodeName);
          if(!node)continue;
          tracks.push({node:index.get(node),kind:['position','quaternion','scale'].indexOf(propertyName),keys:t.times.length});
          streams.push(floats(t.times),floats(t.values));
        }
        clips.push({name,length:c.duration,stride:c.stride||0,tracks});
      }
      const T3=await import('/avatars3d/glb-loader.js'),fits=[];
      for(const info of worn){
        const extra=await T3.loadGLB(T,'/models/accessories/'+info.id+'.glb'),head=root.getObjectByName('Headpiece');
        if(head)head.visible=true;
        fitAccessory(model,id,info,extra);const s=extra.scene;
        fits.push({name:info.id,node:index.get(s.parent),at:s.position.toArray(),turn:s.quaternion.toArray(),size:s.scale.toArray(),bare:!!head&&!head.visible});
        s.removeFromParent();
      }
      return {head:{nodes,parts,clips,fits,headpiece:order.findIndex(o=>o.name==='Headpiece'),maps:maps.list.map(m=>({data:m.data,size:atob(m.body).length}))},maps:maps.list.map(m=>m.body),streams,
        sheet:sheet&&b64(new Uint8Array(sheet.image.data.buffer))};
    },{id,worn:catalog.accessories});
    // The two files must describe the same model, part by part.
    const [shared,body]=open(path.join(out,id+'.bytes'));let at=shared.textures.reduce((a,b)=>a+b,0);
    if(shared.nodes.length!==got.head.nodes.length||shared.meshes.length!==got.head.parts.length)throw Error(id+' differs from the shared file');
    shared.nodes.forEach((n,i)=>{if(n.name!==got.head.nodes[i].name)throw Error(id+' node '+i)});
    shared.meshes.forEach((m,i)=>{
      const p=got.head.parts[i];if(m.node!==p.node||m.count!==p.count)throw Error(id+' part '+i);
      p.first.forEach((v,k)=>{if(Math.abs(v-body.readFloatLE(at+4*k))>1e-4)throw Error(id+' part '+i+' moved')});
      at+=4*(m.count*(m.skin?20:12)+m.tri);
    });
    for(const p of got.head.parts)delete p.first;
    cloth??=got.sheet;
    return [id,save(id+'-finish',got.head,[...buffers(got.maps),...buffers(got.streams)])];
  };
  const wearable=async(page,id)=>{
    const got=await page.evaluate(async id=>{
      const T=await import('/vendor/three-0.170.0.module.min.js'),{loadGLB}=await import('/avatars3d/glb-loader.js');
      const {scene}=await loadGLB(T,'/models/accessories/'+id+'.glb');scene.updateMatrixWorld(true);
      const maps=pictures(),streams=[],parts=[];
      scene.traverseVisible(o=>{
        if(!o.isMesh)return;const g=o.geometry,a=g.attributes,m=o.material,data=[],n3=new T.Matrix3().getNormalMatrix(o.matrixWorld),v=new T.Vector3(),c=new T.Color(),uv=new T.Vector2();
        for(let i=0;i<a.position.count;i++){
          data.push(...v.fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld).toArray(),...v.fromBufferAttribute(a.normal,i).applyMatrix3(n3).normalize().toArray());
          c.copy(m.color);if(m.vertexColors&&a.color)c.multiply(new T.Color().fromBufferAttribute(a.color,i));
          data.push(...c.toArray(),m.opacity);uv.set(0,0);if(a.uv)uv.fromBufferAttribute(a.uv,i);data.push(uv.x,1-uv.y);
        }
        const ids=Uint32Array.from({length:g.index?.count||a.position.count},(_,i)=>g.index?g.index.getX(i):i);
        if(o.matrixWorld.determinant()<0)for(let i=0;i<ids.length;i+=3)[ids[i],ids[i+1]]=[ids[i+1],ids[i]];
        streams.push(floats(data),b64(new Uint8Array(ids.buffer)));
        parts.push({count:a.position.count,tri:ids.length,base:maps.add(m.map,false),rough:m.roughness,metal:m.metalness,emit:m.emissive.clone().multiplyScalar(m.emissiveIntensity).toArray(),
          glow:maps.add(m.emissiveMap,false),bump:maps.add(m.normalMap,true),depth:m.normalMap?m.normalScale.x:0,both:m.side===T.DoubleSide,clear:!!m.transparent,cloth:-1,scarf:[]});
      });
      return {head:{parts,maps:maps.list.map(m=>({data:m.data,size:atob(m.body).length}))},maps:maps.list.map(m=>m.body),streams};
    },id);
    return [id,save('worn-'+id,got.head,[...buffers(got.maps),...buffers(got.streams)])];
  };
  try{
    const jobs=[...pick(catalog.avatars).map(id=>p=>avatar(p,id)),...pick(catalog.accessories).map(id=>p=>wearable(p,id))];let total=0;
    await Promise.all([0,1,2,3].map(async()=>{const page=await fresh();while(jobs.length){const [id,size]=await jobs.shift()(page);total+=size;console.log(id,size)}}));
    if(cloth)fs.writeFileSync(path.join(out,'cloth.bytes'),zlib.gzipSync(Buffer.from(cloth,'base64'),{level:9}));
    console.log((total/1e6).toFixed(1)+' MB');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
