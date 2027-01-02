// Reuse the legacy socket and headpiece rules. Only matrices are exported here.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {avatars,accessories}=require('../../public/models/avatars/manifest.json');
const resources=path.join(__dirname,'Runtime/Resources');
function asset(group,id){
  const bytes=zlib.gunzipSync(fs.readFileSync(path.join(resources,group,id+'.bytes')));
  const offset=bytes.indexOf(10)+1;
  return {bytes,offset,...JSON.parse(bytes.subarray(0,offset))};
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage();
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin!=='http://roster.local')return r.abort();
      if(u.pathname==='/extract')return r.fulfill({contentType:'text/html',body:'<html></html>'});
      if(!/^\/(vendor|avatars3d|models)\/[a-zA-Z0-9_./-]+$/.test(u.pathname)||u.pathname==='/avatars3d/model-index.js')return r.abort();
      return r.fulfill({path:path.resolve(__dirname,'../../public'+u.pathname)});
    });
    await page.goto('http://roster.local/extract');
    for(const info of accessories){
      const {bytes,offset,textures,meshes}=asset('Gear',info.id);
      let i=offset+textures.reduce((a,b)=>a+b,0);
      const vertices=[];
      for(const mesh of meshes){
        for(let k=0;k<mesh.count;k++,i+=48)
          for(let j=0;j<3;j++)vertices.push(bytes.readFloatLE(i+j*4));
        i+=mesh.tri*4;
      }
      await page.evaluate(async ({info,vertices})=>{
        const T=await import('/vendor/three-0.170.0.module.min.js');
        const {loadGLB}=await import('/avatars3d/glb-loader.js');
        const {scene}=await loadGLB(T,info.file);
        const sphere=new T.Box3().setFromObject(scene,true).getBoundingSphere(new T.Sphere());
        const normalize=new T.Matrix4().makeScale(1.6/sphere.radius,1.6/sphere.radius,1.6/sphere.radius)
          .multiply(new T.Matrix4().makeTranslation(...sphere.center.clone().negate().toArray()));
        (window.gear??=[]).push({scene,info,vertices,inverse:normalize.multiply(scene.matrix).invert()});
      },{info,vertices});
    }
    const rows=[];
    let worst=0,points=0;
    for(const {id} of avatars){
      const {nodes}=asset('Roster',id);
      const result=await page.evaluate(async ({id,nodes})=>{
        const T=await import('/vendor/three-0.170.0.module.min.js');
        const {character,standAt,fitAccessory}=await import('/avatars3d/studio.js');
        const model=await character(id);
        standAt(model,1.6);
        const root=model.scene,original=root.getObjectByName('Headpiece');
        root.updateMatrixWorld(true);
        // Sample the web mixer once per rig. Track the body and each socket
        // independently so head and back accessories use the same clip time.
        const sockets=[...new Set(window.gear.map(g=>g.info.socket))];
        const clips=[];
        for(const name of ['Idle','Walk','Celebrate','Jump']){
          const clip=model.animations.find(c=>c.name===name);
          model.mixer.clipAction(clip).reset().play();
          const frames=[];
          for(let frame=0;frame<17;frame++){
            model.mixer.setTime(clip.duration*frame/17);
            root.updateMatrixWorld(true);
            const bounds=new T.Box3().setFromObject(root,true);
            const matrices=Object.fromEntries(sockets.map(key=>[key,root.getObjectByName(key).matrixWorld.clone()]));
            frames.push({bounds,matrices});
          }
          clips.push(frames);
          model.mixer.stopAllAction();
        }
        root.updateMatrixWorld(true);
        const fits=[];
        let peak=0,points=0;
        for(const {scene,info,vertices,inverse} of window.gear){
          const item=scene.clone();
          if(original)original.visible=true;
          fitAccessory(model,id,info,{scene:item});
          item.updateWorldMatrix(true,true);
          const bone=nodes.find(n=>n.name===info.socket);
          const origin=new T.Vector3(...bone.pos);
          if(origin.distanceTo(item.parent.getWorldPosition(new T.Vector3()))>1e-5)throw Error(id+' stale socket');
          // Do not collapse the socket scale and the rotated item into one TRS.
          // A nonuniform socket (e.g. Dragon) would lose the resulting shear.
          function split(matrix){
            const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
            matrix.decompose(p,q,s);
            const pos=p.toArray().map(Math.fround),rot=q.toArray().map(Math.fround),scale=s.toArray().map(Math.fround);
            return {matrix:new T.Matrix4().compose(p.fromArray(pos),q.fromArray(rot).normalize(),s.fromArray(scale)),
              data:{pos:[pos[0],pos[1],-pos[2]],rot:[-rot[0],-rot[1],rot[2],rot[3]],scale}};
          }
          const mount=split(new T.Matrix4().makeTranslation(...origin.clone().negate().toArray()).multiply(item.parent.matrixWorld));
          const piece=split(item.matrix.clone().multiply(inverse));
          const test=new T.Matrix4().makeTranslation(...origin.toArray()).multiply(mount.matrix).multiply(piece.matrix);
          const a=new T.Vector3(),b=new T.Vector3();
          let index=0;
          item.traverseVisible(o=>{
            if(!o.isMesh)return;
            const xyz=o.geometry.attributes.position;
            for(let k=0;k<xyz.count;k++,index+=3){
              a.fromBufferAttribute(xyz,k).applyMatrix4(o.matrixWorld);
              b.fromArray(vertices,index).applyMatrix4(test);
              peak=Math.max(peak,a.distanceTo(b));points++;
            }
          });
          if(index!==vertices.length||!(peak<.0001))throw Error(id+' '+info.id+' fit error '+peak);
          const socketBind=item.parent.matrixWorld.clone().invert().multiply(new T.Matrix4().makeTranslation(...origin.toArray()));
          const attachment=socketBind.multiply(mount.matrix).multiply(piece.matrix);
          const originalFit=item.matrix.clone().multiply(inverse);
          function framing(frames){
            let low=0,high=1.6,radius=0;
            for(const {bounds,matrices} of frames){
              const {min,max}=bounds;
              low=Math.min(low,min.y);high=Math.max(high,max.y);
              radius=Math.max(radius,Math.hypot(Math.max(-min.x,max.x),Math.max(-min.z,max.z)));
              const fitted=matrices[info.socket].clone().multiply(attachment);
              const expected=matrices[info.socket].clone().multiply(originalFit);
              for(let k=0;k<vertices.length;k+=3){
                a.fromArray(vertices,k).applyMatrix4(fitted);
                b.fromArray(vertices,k).applyMatrix4(expected);
                peak=Math.max(peak,a.distanceTo(b));points++;
                low=Math.min(low,a.y);high=Math.max(high,a.y);
                radius=Math.max(radius,Math.hypot(a.x,a.z));
              }
            }
            const size=Math.min(2.16,3.32/(high-low),3.52/radius);
            return [Math.fround(size),Math.fround(-.35-size*(low+high)/2)];
          }
          const [size,y]=framing(clips.slice(0,3).flat());
          const [jumpSize,jumpY]=framing(clips[3]);
          if(!(peak<.0001))throw Error(id+' '+info.id+' motion error '+peak);
          fits.push({size,y,jumpSize,jumpY,avatar:id,item:info.id,socket:info.socket,hide:!!original&&!original.visible,
            mount:mount.data,piece:piece.data});
          item.removeFromParent();
        }
        return {fits,peak,points};
      },{id,nodes});
      rows.push(...result.fits);worst=Math.max(worst,result.peak);points+=result.points;
    }
    const file=path.join(resources,'GearFits.json');
    const data=JSON.stringify({rows})+'\n';
    if(process.argv.includes('--check')){
      if(fs.readFileSync(file,'utf8')!==data)throw Error('Stale GearFits.json');
    }else fs.writeFileSync(file,data);
    console.log({fits:rows.length,points,worst,hidden:rows.filter(r=>r.hide).length});
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
