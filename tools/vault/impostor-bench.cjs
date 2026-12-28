// Run after npm run build against a local static server. Pass URL and output folder.
// Measures the scenery renderer only, with the same path and simulation clock.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const out=process.argv[3];
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const page=await browser.newPage();
    page.on('pageerror',error=>console.error(error));
    await page.goto(new URL('/vault/map.js',process.argv[2]).href);
    await page.addScriptTag({url:'/vault/map.js'});
    await page.evaluate(async()=>{
      const T=await import('/vendor/three-0.170.0.module.min.js');
      const {scenery}=await import('/vault/scenery.js');
      const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
      renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
      renderer.info.autoReset=false; // Include the cost of all offscreen passes.
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,2,.08,260);
      const kit=scenery(scene,renderer,true,true);
      kit.setTier(1);
      await kit.comparison.ready;
      await new Promise(resolve=>setTimeout(resolve,300));
      const gl=renderer.getContext(),pixel=new Uint8Array(4);
      const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      function draw(on,frame,i=0){
        const [a,b,c,d,e,f]=[[0,3,2,0,5,31],[4,5,0,33,5,33],[0,9,0,-31,4,31],[0,6,0,-31,4,-31],[4,5,-1,28,5,-28],[19,4,19,31,4,31]][i];
        camera.position.set(a+frame*.12,b,c);camera.lookAt(d,e,f);camera.updateMatrixWorld();
        renderer.info.reset();
        kit.update({t:1+frame/60,dt:1/60,eye:camera.position,aim:camera.position,focus:camera.position,left:210000,tricks:[0,1,2,3],run:true,gentle:false});
        const count=kit.impostors(camera,on);
        renderer.render(scene,camera);
        return [count,renderer.info.render.triangles,renderer.info.render.calls];
      }
      window.bench=(on,n)=>{
        renderer.setSize(640,320);
        for(let i=-3;i<0;i++)draw(on,i);
        sync();
        let triangles=0,calls=0;
        const start=performance.now();
        for(let i=0;i<n;i++){
          const [,tri,draws]=draw(on,i);
          triangles+=tri;calls+=draws;
        }
        sync();
        return {on,n,ms:performance.now()-start,triangles:triangles/n,calls:calls/n};
      };
      window.shot=(i,on)=>{
        renderer.setSize(960,480);
        draw(on,0,i);
        const stats=draw(on,0,i);
        return {stats,data:renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]};
      };
    });
    if(process.env.SHOTS){
      for(const i of [0,1,2,3,4,5])for(const on of [false,true]){
        const {stats,data}=await page.evaluate(([i,on])=>shot(i,on),[i,on]);
        fs.writeFileSync(path.join(out,i+'-'+on+'.jpg'),Buffer.from(data,'base64'));
        console.log(i,on,stats);
      }
    }else{
      const results=[];
      for(const on of [false,true,true,false]){
        const result=await page.evaluate(on=>bench(on,18),on);
        results.push(result);console.log(result);
        fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results));
      }
    }
  }finally{await browser.close()}
})();
