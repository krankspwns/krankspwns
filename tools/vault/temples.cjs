// Run with a local dev server and pass its URL to regenerate the skyline atlas.
const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const page=await browser.newPage();
    await page.goto(new URL('/vault/map.js',process.argv[2]).href);
    await page.addScriptTag({url:'/vault/map.js'});
    const atlas=await page.evaluate(async()=>{
      const T=await import('/vendor/three-0.170.0.module.min.js');
      const {scenery}=await import('/vault/scenery.js');
      const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
      renderer.setSize(128,192);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
      const scene=new T.Scene(),kit=scenery(scene,renderer,true,true,true);
      kit.setTier(1);
      await kit.comparison.ready;
      const {far,temples}=kit.comparison;
      for(const o of scene.children)o.visible=o===far||o.isLight||o===kit.sun.target;
      scene.fog=null;
      const sheet=document.createElement('canvas');
      sheet.width=512;sheet.height=768;
      const ctx=sheet.getContext('2d'),camera=new T.OrthographicCamera(-8,8,12,-12,1,21);
      for(const [i,p] of temples.entries()){
        camera.position.set(0,p.y,0).lerp(p,1-11/Math.hypot(p.x,p.z));
        camera.lookAt(p);renderer.render(scene,camera);
        ctx.drawImage(renderer.domElement,i%4*128,Math.floor(i/4)*192);
      }
      return sheet.toDataURL('image/webp',.96).split(',')[1];
    });
    fs.writeFileSync('public/vault/tex/temples.webp',Buffer.from(atlas,'base64'));
  }finally{await browser.close()}
})();
