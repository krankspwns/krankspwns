// Run from repo root after npm run build, with tools/serve.js running locally.
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), zlib=require('node:zlib');
const catalog=require('../../../public/models/avatars/manifest.json');
const selection=process.env.VAULT_ROSTER?.split(',').filter(Boolean);
const out=selection?path.resolve(__dirname,'../BenchRuns/roster'):path.resolve(__dirname,'../Unity6/Assets/Resources');
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  if(selection)for(const item of selection){
    const [body,accessory]=item.split('+');
    if(!/^[a-z0-9_-]+(\+[a-z0-9_-]+)?$/.test(item)||!catalog.avatars.some(a=>a.id===body)||
       accessory&&!catalog.accessories.some(a=>a.id===accessory))throw Error('Unknown roster entry');
  }
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();
    await page.route('**/extract',r=>r.fulfill({contentType:'text/html',body:'<html></html>'}));
    await page.goto((process.env.BASE_URL||'http://localhost:3000')+'/extract');
    let pieces=[];
    await page.exposeFunction('appendChunk',chunk=>pieces.push(Buffer.from(chunk,'base64')));
    for(const name of selection||['golden','court','vault','fox','panda','rabbit']){
      pieces=[];
      const info=await page.evaluate(async key=>{
        const [id,accessory]=key.split('+');
        const T=await import('/vendor/three-0.170.0.module.min.js');
        const {character,standAt}=await import('/avatars3d/studio.js');
        const {loadStageGLB}=await import('/avatars3d/glb-loader.js');
        const stage={golden:'golden',court:'landscape',vault:'kingdom'}[id];
        const model=stage?await loadStageGLB(T,'/models/vault/'+stage+'.glb'):await character(id,accessory);
        if(!stage)standAt(model,1.6);
        const root=model.scene;
        root.updateMatrixWorld(true);
        const nodes=[],meshes=[],textures=[],index=new Map(),chunks=[],texIds=new Map();
        const include={court:['Paving','Compass','Grand stair'],vault:['Treasury','Sun dial','Regalia','Bank diamond','Escapement','Balconies','Vault gardens']}[id];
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
          if(include){let up=o;while(up&&!include.includes(up.name))up=up.parent;if(!up)return}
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
      },name);
      const bytes=Buffer.concat(pieces);
      if(!info[1]||bytes.length!==info[3])throw Error(name);
      if(selection){
        const {nodes,meshes}=JSON.parse(bytes.subarray(0,bytes.indexOf(10)));
        const [id]=name.split('+');
        const required=[...catalog.avatars.find(a=>a.id===id).sockets,'Head','Hips','Torso','Leg_L','Leg_R','Arm_R','Arm_L'];
        const absent=required.filter(n=>!nodes.some(o=>o.name===n));
        if(absent.length||!meshes.some(m=>m.skin||m.node>0))throw Error(name+' missing rig or '+absent);
        if(nodes.some((o,i)=>o.parent>=i||!o.pos.every(Number.isFinite)))throw Error('Bad hierarchy');
      }
      const file=path.join(out,name+'.bytes');
      fs.writeFileSync(file,zlib.gzipSync(bytes,{level:6}));
      console.log(name,info,fs.statSync(file).size);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
