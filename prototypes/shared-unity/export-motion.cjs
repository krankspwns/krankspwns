const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), zlib=require('node:zlib');
const catalog=require('../../public/models/avatars/manifest.json');
const selection=catalog.avatars.map(a=>a.id);
const out=__dirname+'/Runtime/Resources/Motion';
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();

    await page.route('**/*',async r=>{
      if(new URL(r.request().url()).origin!=='http://roster.local')return r.abort();
      const key=new URL(r.request().url()).pathname;
      if(key==='/avatars3d/model-index.js')return r.abort();
      if(key==='/extract')return r.fulfill({contentType:'text/html',body:'<html></html>'});
      if(!/^\/(vendor|avatars3d|models)\/[a-zA-Z0-9_.\/-]+$/.test(key))return r.abort();
      return r.fulfill({path:path.resolve(__dirname,'../../public'+key)});
    });
    await page.goto('http://roster.local/extract');
    let tracks=0,poses=0,worst=0;
    for(const id of selection){
      const raw=zlib.gunzipSync(fs.readFileSync(out+'/../Roster/'+id+'.bytes'));
      const {nodes}=JSON.parse(raw.subarray(0,raw.indexOf(10)));
      const result=await page.evaluate(async ({id,nodes})=>{
        const T=await import('/vendor/three-0.170.0.module.min.js');
        const {character,standAt}=await import('/avatars3d/studio.js');
        const model=await character(id);
        standAt(model,1.6);
        const root=model.scene;
        root.updateMatrixWorld(true);
        const bones=[],data=[];
        let low=0,high=1.6,radius=0;
        root.traverse(b=>bones.push(b));
        const bind=bones.map((b,i)=>{
          const p=b.getWorldPosition(new T.Vector3());
          if(nodes[i]?.name!==(b.name||'Part')||p.distanceTo(new T.Vector3(...nodes[i].pos))>1e-5)
            throw Error(id+' stale rig '+i+' '+b.name);
          // The Unity mesh already contains rest rotation and scale.
          return b.matrixWorld.clone().invert().multiply(new T.Matrix4().makeTranslation(p.x,p.y,p.z));
        });
        const axes=bones.map(b=>b.getWorldQuaternion(new T.Quaternion()).normalize());
        const rest=bones.map((b,i)=>new T.Matrix4().makeTranslation(...nodes[i].pos));
        const vector=()=>new T.Vector3();
        let peak=0,tracks=0,poses=0,base;
        for(const name of ['Idle','Walk','Celebrate','Jump']){
          if(name==='Jump'){
            base=[low,high,radius,...data];
            data.length=0;
            low=radius=0;high=1.6;
          }
          const clip=model.animations.find(c=>c.name===name);
          const groups=new Map();
          for(const t of clip.tracks){
            const [joint,channel]=t.name.split('.');
            const i=bones.indexOf(root.getObjectByName(joint));
            if(i<0||!['position','quaternion','scale'].includes(channel))throw Error(id+' '+t.name);
            if(!groups.has(i))groups.set(i,[]);
            groups.get(i).push({channel,times:t.times,sampler:t.createInterpolant()});
          }
          data.push(clip.duration,groups.size);
          const playback=new Map();
          for(const [i,channels] of groups){
            const bone=bones[i],parent=nodes[i].parent;
            const left=parent<0?new T.Matrix4():bind[parent].clone().invert();
            const times=[...new Set(channels.flatMap(c=>Array.from(c.times)))].sort((a,b)=>a-b);
            const axis=axes[i];
            data.push(i,times.length,-axis.x,-axis.y,axis.z,axis.w);tracks++;
            const keys=[];
            for(const t of times){
              const value={position:bone.position.clone(),quaternion:bone.quaternion.clone(),scale:bone.scale.clone()};
              for(const c of channels)value[c.channel].fromArray(c.sampler.evaluate(t));
              const local=new T.Matrix4().compose(value.position,value.quaternion,value.scale);
              const p=vector(),q=new T.Quaternion(),s=vector();
              left.clone().multiply(local).multiply(bind[i]).multiply(new T.Matrix4().makeRotationFromQuaternion(axis)).decompose(p,q,s);
              q.normalize();
              const row=[t,p.x,p.y,-p.z,-q.x,-q.y,q.z,q.w,s.x,s.y,s.z].map(Math.fround);
              if(!row.every(Number.isFinite))throw Error(id+' invalid key '+bone.name);
              data.push(...row);
              keys.push({t:row[0],p:new T.Vector3(row[1],row[2],-row[3]),
                q:new T.Quaternion(-row[4],-row[5],row[6],row[7]),s:vector().fromArray(row,8)});
            }
            playback.set(i,keys);
          }
          // Compare reconstructed world transforms with the web mixer between keyframes.
          model.mixer.clipAction(clip).reset().play();
          for(let frame=0;frame<17;frame++){
            const time=clip.duration*frame/17;
            model.mixer.setTime(time);root.updateMatrixWorld(true);
            const bounds=new T.Box3().setFromObject(root,true);
            low=Math.min(low,bounds.min.y);
            high=Math.max(high,bounds.max.y);
            radius=Math.max(radius,Math.hypot(Math.max(-bounds.min.x,bounds.max.x),Math.max(-bounds.min.z,bounds.max.z)));
            const world=[];
            for(let i=0;i<bones.length;i++){
              const parent=nodes[i].parent,keys=playback.get(i);
              let local;
              if(keys){
                let k=0;
                while(k+1<keys.length&&keys[k+1].t<=time)k++;
                const a=keys[k],b=keys[k+1]||a,f=b===a?0:Math.max(0,(time-a.t)/(b.t-a.t));
                local=new T.Matrix4().compose(a.p.clone().lerp(b.p,f),a.q.clone().slerp(b.q,f),a.s.clone().lerp(b.s,f));
                local.multiply(new T.Matrix4().makeRotationFromQuaternion(axes[i].clone().invert()));
                poses++;
              }else local=parent<0?rest[i]:rest[parent].clone().invert().multiply(rest[i]);
              world.push(parent<0?local:world[parent].clone().multiply(local));
              const target=bones[i].matrixWorld.clone().multiply(bind[i]);
              const err=Math.max(...target.elements.map((v,j)=>Math.abs(v-world[i].elements[j])));
              if(!Number.isFinite(err)||err>.001)throw Error(id+' '+name+' '+bones[i].name+' '+err);
              peak=Math.max(peak,err);
            }
          }
          model.mixer.stopAllAction();
        }
        return {data:[...base,low,high,radius,...data],peak,tracks,poses};
      },{id,nodes});
      const output=Buffer.alloc(result.data.length*4);
      result.data.forEach((v,i)=>output.writeFloatLE(v,i*4));
      const file=path.join(out,id+'.bytes');
      if(process.argv.includes('--check')){
        if(!fs.readFileSync(file).equals(output))throw Error('Motion mismatch '+id);
      }else fs.writeFileSync(file,output);
      tracks+=result.tracks;poses+=result.poses;worst=Math.max(worst,result.peak);
    }
    console.log({models:selection.length,tracks,poses,worst});
  }finally{await browser.close();}
})();
