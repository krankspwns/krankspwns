// Draws the shop's borders, accessories, table and card designs with the web
// client's own markup and styles, then saves them as PNG for the Unity table.
// Nothing is contacted: every request is answered from public/.
// Usage: node prototypes/crown-clash/export-shop.cjs
const {chromium}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const C=require('../../lib/catalog');
const pub=path.resolve(__dirname,'../../public'),out=path.join(__dirname,'Native/Resources/Legacy/Shop');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.CHROMIUM_PATH?undefined:'chrome',executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:3});
    await page.route('**/*',r=>{
      const key=decodeURIComponent(new URL(r.request().url()).pathname),file=path.resolve(pub,'.'+key);
      if(!file.startsWith(pub+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
      return r.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
    });
    await page.goto('http://shop.local/reckoning.html');
    await page.waitForFunction(()=>window.Platform&&window.AvatarArt);
    await page.evaluate(()=>{
      const style=document.createElement('style');
      style.textContent='html,body{background:transparent!important}body>*:not(#sheet){display:none!important}#sheet{position:fixed;left:40px;top:40px;display:block!important}#sheet *{animation:none!important;transition:none!important}#sheet:before,body:before,body:after,html:before{display:none!important}';
      document.head.append(style);
      const sheet=document.createElement('div');sheet.id='sheet';document.body.append(sheet);
      window.place=node=>{sheet.replaceChildren(node);};
    });
    const save=async(name,box)=>{
      await page.evaluate(()=>Promise.all([...document.querySelectorAll('#sheet image,#sheet img')].map(i=>new Promise(r=>{const m=new Image();m.onload=m.onerror=r;m.src=i.getAttribute('href')||i.src;}))));
      await page.waitForTimeout(40);
      await page.screenshot({path:path.join(out,name+'.png'),clip:box,omitBackground:true});
    };
    let n=0;
    for(const kind of ['table','deck'])for(const key of ['',...Object.keys(C.DESIGNS[kind])]){
      await page.evaluate(([k,d])=>{const w=document.createElement('div');w.className='shoppre';w.style.cssText='width:200px;height:84px;display:block;background:none;position:relative';w.append(window.Platform.designPreview(k,d));window.place(w);},[kind,key]);
      await save(kind+'-'+(key||'basic'),{x:36,y:36,width:208,height:96});n++;
    }
    // The back and the empty face of each card design, as the table draws them.
    for(const key of Object.keys(C.DESIGNS.deck))for(const side of ['back','face']){
      await page.evaluate(([d,side])=>{const c=document.createElement('div');c.className=side==='back'?'card back':'card s-S';c.dataset.ccDeck=d;c.style.cssText='width:85px;height:120px;margin:0;box-shadow:none;transform:none;position:relative';window.place(c);},[key,side]);
      await save('card-'+side+'-'+key,{x:40,y:40,width:85,height:120});n++;
    }
    // A border is the ring alone. The table draws the portrait over its middle.
    for(const key of Object.keys(C.BORDER_PRICE)){
      await page.evaluate(k=>{const s=document.createElement('span');s.className='pf-av pf-bd pf-bd-'+k;s.style.cssText='--s:72px;--ring-pad:5.5px;width:72px;height:72px;border-radius:50%;display:block;position:relative';s.append(document.createElement('i'));s.firstChild.style.cssText='display:block;width:100%;height:100%';window.place(s);},key);
      await save('bd-'+key,{x:28,y:28,width:96,height:96});n++;
    }
    // Drawn accessories are separate so they can sit on any character. The
    // fitted place for each character is written beside them.
    const art=fs.readFileSync(path.join(pub,'avatar-art.js'),'utf8');
    const {ACC,FIT,GEAR,KEYS}=new Function(art.slice(art.indexOf('const AVATAR_KEYS'),art.indexOf('function accFit'))+';return {ACC,FIT:PORTRAIT_FIT,GEAR:MODEL_GEAR,KEYS:CATALOG_AVATARS};')();
    for(const key of Object.keys(ACC)){
      await page.evaluate(body=>{const s=document.createElement('div');s.innerHTML='<svg viewBox="0 0 48 48" width="96" height="96" style="display:block">'+body+'</svg>';window.place(s);},ACC[key][1]);
      await save('acc-'+key,{x:40,y:40,width:96,height:96});n++;
    }
    fs.writeFileSync(path.join(out,'fit.txt'),Object.entries(FIT).map(([k,v])=>[k,v[0],v[1],v[2]??1].join(' ')).join('\n')+'\n');
    // Sculpted gear is part of the portrait picture on the web.
    for(const who of KEYS)for(const gear of GEAR){
      await page.evaluate(src=>{const s=document.createElement('div');s.innerHTML='<svg viewBox="0 0 48 48" width="43" height="43" style="display:block"><rect width="48" height="48" fill="#483c76"/><image href="'+src+'" width="48" height="48"/></svg>';window.place(s);},'/avatars/chibi/'+who+'-'+gear+'.webp');
      await page.evaluate(()=>Promise.all([...document.querySelectorAll('#sheet image')].map(i=>new Promise(r=>{const m=new Image();m.onload=m.onerror=r;m.src=i.getAttribute('href');}))));
      await page.screenshot({path:path.join(out,'worn-'+who+'-'+gear+'.jpg'),type:'jpeg',quality:82,clip:{x:40,y:40,width:43,height:43}});n++;
    }
    console.log('exported '+n+' shop pictures to '+path.relative(process.cwd(),out));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
