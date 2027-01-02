// node export-studio.cjs: records the web avatar studio (public/avatars3d/studio.js) for Unity.
// Runtime/Resources/Studio.bytes holds its reflections; Runtime/Resources/StudioSeats.txt holds, per avatar,
// where the web centres it and the resting turns its battle gestures start from. Reads only local files.
const {chromium}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const catalog=require('../../public/models/avatars/manifest.json'),out=path.join(__dirname,'Runtime/Resources');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROMIUM_PATH?undefined:'chrome',executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage();
    await page.route('**/*',async r=>{
      const u=new URL(r.request().url());
      if(u.origin!=='http://roster.local'||u.pathname==='/avatars3d/model-index.js')return r.abort();
      if(u.pathname==='/extract')return r.fulfill({contentType:'text/html',body:'<html></html>'});
      let file=path.resolve(__dirname,'../../public'+u.pathname);
      if(!/^\/(vendor|avatars3d|models)\/[a-zA-Z0-9_.\/-]+$/.test(u.pathname))return r.abort();
      // Hand out the studio's own reflection room instead of copying its numbers here.
      if(u.pathname==='/avatars3d/studio.js')return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(file,'utf8')+'\nexport { reflections };'});
      return r.fulfill({path:file});
    });
    await page.goto('http://roster.local/extract');
    const light=await page.evaluate(async()=>{
      const T=await import('/vendor/three-0.170.0.module.min.js'),{reflections}=await import('/avatars3d/studio.js');
      const renderer=new T.WebGLRenderer(),env=reflections(renderer).texture;
      const tall=env.image.height,mip=Math.log2(tall)-2;
      const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
        uniforms:{envMap:{value:env},rough:{value:0}},
        defines:{ENVMAP_TYPE_CUBE_UV:'',CUBEUV_TEXEL_WIDTH:1/(3*Math.max(2**mip,112)),CUBEUV_TEXEL_HEIGHT:1/tall,CUBEUV_MAX_MIP:mip.toFixed(1)},
        vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`varying vec2 at;uniform sampler2D envMap;uniform float rough;
          #include <common>
          #include <cube_uv_reflection_fragment>
          void main(){float a=at.x*6.2831853,b=(1.-at.y)*3.1415927;gl_FragColor=vec4(textureCubeUV(envMap,vec3(sin(b)*sin(a),cos(b),sin(b)*cos(a)),rough).rgb,1.);}`}));
      const scene=new T.Scene(),camera=new T.Camera();scene.add(quad);quad.frustumCulled=false;
      const shoot=(w,h,rough)=>{
        const target=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:false}),px=new Float32Array(w*h*4);
        quad.material.uniforms.rough.value=rough;renderer.setRenderTarget(target);renderer.render(scene,camera);
        renderer.readRenderTargetPixels(target,0,0,w,h,px);target.dispose();return px;
      };
      const half=[];
      for(let m=0;m<6;m++)for(const v of shoot(128>>m,64>>m,m/5))half.push(T.DataUtils.toHalfFloat(v));
      // The fully rough room as nine numbers a colour.
      const w=128,h=64,px=shoot(w,h,1),soft=Array.from({length:9},()=>[0,0,0]);
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const a=(i+.5)/w*2*Math.PI,b=(1-(j+.5)/h)*Math.PI,x=Math.sin(b)*Math.sin(a),y=Math.cos(b),z=Math.sin(b)*Math.cos(a);
        const area=2*Math.PI/w*Math.PI/h*Math.sin(b);
        const basis=[.282095,.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)];
        for(let k=0;k<9;k++)for(let c=0;c<3;c++)soft[k][c]+=px[(j*w+i)*4+c]*basis[k]*area;
      }
      return {soft:soft.flat(),half};
    });
    const file=Buffer.alloc(4+108+light.half.length*2);
    file.write('STU1');light.soft.forEach((v,i)=>file.writeFloatLE(v,4+i*4));light.half.forEach((v,i)=>file.writeUInt16LE(v,112+i*2));
    fs.writeFileSync(path.join(out,'Studio.bytes'),file);
    const rows=[];
    for(const {id} of catalog.avatars)rows.push(await page.evaluate(async id=>{
      const T=await import('/vendor/three-0.170.0.module.min.js');
      const {character,standAt,seatFrame}=await import('/avatars3d/studio.js');
      const model=await character(id),{center,span}=seatFrame(model);
      const box=model.standingBounds,size=1.6/(box.max.y-box.min.y);
      standAt(model,1.6);model.scene.updateMatrixWorld(true);
      const turns=['Head','Arm_L','Arm_R'].flatMap(n=>{
        const bone=model.scene.getObjectByName(n),q=new T.Quaternion();
        return [...bone.parent.getWorldQuaternion(q).normalize().toArray(),...bone.getWorldQuaternion(q).normalize().toArray()];
      });
      return [id,center.x*size,span*size,...turns].map(v=>typeof v==='number'?+v.toFixed(6):v).join(' ');
    },id));
    fs.writeFileSync(path.join(out,'StudioSeats.txt'),rows.join('\n')+'\n');
    console.log('light',file.length,'seats',rows.length,rows[0],rows.find(r=>r.startsWith('fox ')));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
