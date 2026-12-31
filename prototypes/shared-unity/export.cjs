const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), zlib=require('node:zlib');
const catalog=require('../../public/models/avatars/manifest.json');
const gear=process.argv.includes('--gear'),check=process.argv.includes('--check');
const selection=(gear?catalog.accessories:catalog.avatars).map(a=>a.id);
const out=path.join(__dirname,'Runtime/Resources',gear?'Gear':'Roster');
(async()=>{
  if(!check)fs.mkdirSync(out,{recursive:true});
  for(const item of selection){
    const [body,accessory]=item.split('+');
    if(!/^[a-z0-9_-]+(\+[a-z0-9_-]+)?$/.test(item)||!(gear?catalog.accessories:catalog.avatars).some(a=>a.id===body)||
       accessory&&!catalog.accessories.some(a=>a.id===accessory))throw Error('Unknown roster entry');
  }
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();

    await page.route('http://roster.local/**',async r=>{
      const key=new URL(r.request().url()).pathname;
      if(key==='/avatars3d/model-index.js')return r.abort();
      if(key==='/extract')return r.fulfill({contentType:'text/html',body:'<html></html>'});
      if(!/^\/(vendor|avatars3d|models)\/[a-zA-Z0-9_.\/-]+$/.test(key))return r.abort();
      return r.fulfill({path:path.resolve(__dirname,'../../public'+key)});
    });
    await page.goto('http://roster.local/extract');
    let pieces=[];
    await page.exposeFunction('appendChunk',chunk=>pieces.push(Buffer.from(chunk,'base64')));
    for(const name of selection){
      pieces=[];
      const info=await page.evaluate(async ({key,gear})=>{
        const [id,accessory]=key.split('+');
        const T=await import('/vendor/three-0.170.0.module.min.js');
        const {character,standAt}=await import('/avatars3d/studio.js');
        let root;
        if(gear){
          const {loadGLB}=await import('/avatars3d/glb-loader.js');
          const {scene}=await loadGLB(T,'/models/accessories/'+id+'.glb');
          const bounds=new T.Box3().setFromObject(scene,true);
          const sphere=bounds.getBoundingSphere(new T.Sphere());
          if(!(sphere.radius>0))throw Error('Empty accessory '+id);
          scene.position.sub(sphere.center);
          root=new T.Group();root.add(scene);
          root.scale.setScalar(1.6/sphere.radius);
        }else{
          const model=await character(id,accessory);
          standAt(model,1.6);
          root=model.scene;
        }
        root.updateMatrixWorld(true);
        const nodes=[],meshes=[],textures=[],index=new Map(),chunks=[],texIds=new Map();
        function walk(o,parent){
          const pos=new T.Vector3().setFromMatrixPosition(o.matrixWorld);
          index.set(o,nodes.length);
          nodes.push({name:o.name||'Part',parent,pos:pos.toArray()});
          for(const c of o.children)walk(c,index.get(o));
        }
        walk(root,-1);
        function texture(t){
          if(!t?.image)return -1;
          if(texIds.has(t.image))return texIds.get(t.image);
          const c=document.createElement('canvas');c.width=t.image.width;c.height=t.image.height;
          c.getContext('2d').drawImage(t.image,0,0);
          const bytes=Uint8Array.from(atob(c.toDataURL().split(',')[1]),s=>s.charCodeAt(0));
          texIds.set(t.image,textures.length);textures.push(bytes);return textures.length-1;
        }
        root.traverseVisible(o=>{
          if(!o.isMesh)return;
          const g=o.geometry,a=g.attributes,m=o.material;
          if(Array.isArray(m)||o.isInstancedMesh)throw Error('Unsupported '+o.name);
          const count=a.position.count,tri=g.index?.count||count;
          const skin=!!o.isSkinnedMesh;
          const data=new Float32Array(count*(skin?20:12)),idx=new Uint32Array(tri);
          const p=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(o.matrixWorld),col=new T.Color(),uv=new T.Vector2();
          m.map?.updateMatrix();
          let j=0;
          for(let i=0;i<count;i++){
            p.fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld).toArray(data,j);j+=3;
            p.fromBufferAttribute(a.normal,i).applyMatrix3(nm).normalize().toArray(data,j);j+=3;
            col.copy(m.color);if(m.vertexColors&&a.color)col.multiply(new T.Color().fromBufferAttribute(a.color,i));
            col.toArray(data,j);j+=3;data[j++]=m.opacity;
            uv.set(0,0);if(a.uv)uv.fromBufferAttribute(a.uv,i);
            if(m.map){uv.applyMatrix3(m.map.matrix);if(!m.map.flipY)uv.y=1-uv.y}
            data[j++]=uv.x;data[j++]=uv.y;
            if(skin){
              for(let k=0;k<4;k++)data[j++]=index.get(o.skeleton.bones[a.skinIndex.getComponent(i,k)]);
              for(let k=0;k<4;k++)data[j++]=a.skinWeight.getComponent(i,k);
            }
          }
          for(let i=0;i<tri;i++)idx[i]=g.index?g.index.getX(i):i;
          if(o.matrixWorld.determinant()<0)for(let i=0;i<tri;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];
          meshes.push({node:index.get(o),count,tri,skin,texture:texture(m.map),metal:m.metalness||0,glow:m.name==='Energy'?1:0});
          chunks.push(data,idx);
        });
        const meta=JSON.stringify({nodes,meshes,textures:textures.map(t=>t.length)});
        const bytes=new Uint8Array(await new Blob([meta,'\n',...textures,...chunks]).arrayBuffer());
        for(let i=0;i<bytes.length;i+=32768)await window.appendChunk(btoa(String.fromCharCode(...bytes.subarray(i,i+32768))));
        return [nodes.length,meshes.length,textures.length,bytes.length];
      },{key:name,gear});
      const bytes=Buffer.concat(pieces);
      if(!info[1]||bytes.length!==info[3])throw Error(name);
      if(!gear){
        const {nodes,meshes}=JSON.parse(bytes.subarray(0,bytes.indexOf(10)));
        const [id]=name.split('+');
        const required=[...catalog.avatars.find(a=>a.id===id).sockets,'Head','Hips','Torso','Leg_L','Leg_R','Arm_R','Arm_L'];
        const absent=required.filter(n=>!nodes.some(o=>o.name===n));
        if(absent.length||!meshes.some(m=>m.skin||m.node>0))throw Error(name+' missing rig or '+absent);
        if(nodes.some((o,i)=>o.parent>=i||!o.pos.every(Number.isFinite)))throw Error('Bad hierarchy');
      }
      const file=path.join(out,name+'.bytes');
      if(check){
        if(!zlib.gunzipSync(fs.readFileSync(file)).equals(bytes))throw Error('Changed asset '+name);
      }else fs.writeFileSync(file,zlib.gzipSync(bytes,{level:6}));
      console.log(name,info,fs.statSync(file).size);
    }
    if(gear){
      const file=path.join(__dirname,'Runtime/GearCatalog.cs');
      const source=['// Generated from the legacy accessory manifest by export.cjs --gear.',
        'static class GearCatalog {','    public static readonly (string id,string name)[] Items={',
        ...catalog.accessories.map(a=>'        ('+JSON.stringify(a.id)+','+JSON.stringify(a.name)+'),'),
        '    };','    public static int Wrap(int index)=>(index%Items.Length+Items.Length)%Items.Length;','}',''].join('\n');
      if(check){
        if(fs.readFileSync(file,'utf8')!==source)throw Error('Changed accessory catalog');
      }else fs.writeFileSync(file,source);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
