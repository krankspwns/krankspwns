// node export-fuse.cjs: the frames of the web's fusion (src/styles.css .atkf-p, .atkf-plus, .atkfuse) without their words,
// 3 pixels to a point with 40 points of glow around, in Native/Resources/Crown/Strike. CrownSeals.cs stretches their middles.
const path=require('node:path'),fs=require('node:fs'),root=path.resolve(__dirname,'../..'),{chromium}=require(path.join(root,'node_modules/@playwright/test'));
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true}),c=await b.newContext({viewport:{width:844,height:390},deviceScaleFactor:3}),p=await c.newPage();
 const css=fs.readFileSync(path.join(root,'src/styles.css'),'utf8').split('\n').filter(l=>/^\s*\.atk(f-p|f-plus|fuse)(\.t[23])?\s*\{/.test(l)).join('\n');
 for(const[name,cls,w,h]of[['plate','atkf-p',132,52],['badge','atkf-plus',42,42],['fuse','atkfuse',240,122]])for(const t of[2,3]){
  await p.setContent(`<style>${css} *{box-sizing:border-box} html,body{margin:0;background:transparent} #x{position:absolute!important;left:40px!important;top:40px!important;width:${w}px;height:${h}px;max-width:none!important;backdrop-filter:none!important}</style><div id=x class="${cls} t${t}"></div>`);
  await p.screenshot({path:path.join(__dirname,`Native/Resources/Crown/Strike/${name}-${t}.png`),clip:{x:0,y:0,width:w+80,height:h+80},omitBackground:true});}
 await b.close();console.log('6 frames');})().catch(e=>{console.error(e);process.exit(1);});
