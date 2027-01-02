// node export-faces.cjs: the web's own round portraits (src/avatars.js portraitArt: painting, violet disc,
// star, legend frame) at 192 pixels, sharp on a phone with three pixels to a point.
// Plain faces go to Runtime/Resources/Legacy/People, worn headpieces to Crown Clash's shop pictures.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),pub=path.join(root,'public'),{chromium}=require(path.join(root,'node_modules/@playwright/test'));
const people=path.join(__dirname,'Runtime/Resources/Legacy/People'),shop=path.join(root,'prototypes/crown-clash/Native/Resources/Legacy/Shop');
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.svg':'image/svg+xml'};
(async()=>{
  const server=http.createServer((q,r)=>{
    const f=path.resolve(pub,'.'+decodeURIComponent(new URL(q.url,'http://x').pathname));
    if(!f.startsWith(pub+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
    r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);
  }).listen(0,'127.0.0.1');
  await new Promise(r=>server.on('listening',r));
  const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage();
  await p.goto(`http://127.0.0.1:${server.address().port}/reckoning.html`);await p.waitForTimeout(800);
  const jobs=[];
  for(const f of fs.readdirSync(people))if(f.endsWith('.jpg'))jobs.push([people,f,f.slice(0,-4),'']);
  for(const f of fs.readdirSync(shop)){const m=/^worn-([a-z]+)-([a-z]+)\.jpg$/.exec(f);if(m)jobs.push([shop,f,m[1],m[2]]);}
  let n=0;const missed=[];
  for(const [dir,file,who,gear] of jobs){
    const data=await p.evaluate(async({who,gear})=>{
      if(!AVATARS.has(who))return null;
      let svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="192" height="192">${portraitArt(who,gear)}</svg>`;
      for(const href of new Set([...svg.matchAll(/href="([^"#]+)"/g)].map(m=>m[1]))){
        const bytes=await (await fetch(href)).blob();
        const url=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(bytes);});
        svg=svg.split(href).join(url);
      }
      const im=new Image();im.src=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));await im.decode();
      const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');
      g.fillStyle='#483c76';g.fillRect(0,0,192,192);g.imageSmoothingQuality='high';g.drawImage(im,0,0);
      return c.toDataURL('image/jpeg',.93).split(',')[1];
    },{who,gear});
    if(!data){missed.push(file);continue;}
    fs.writeFileSync(path.join(dir,file),Buffer.from(data,'base64'));n++;
  }
  console.log(n,'faces; not on the web:',missed.join(' ')||'none');await b.close();server.close();
})().catch(e=>{console.error(e);process.exit(1);});
