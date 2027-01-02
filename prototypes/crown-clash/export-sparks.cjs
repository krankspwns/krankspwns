// node export-sparks.cjs: the web showdown's soft dot, painted puffs, blast and debris shapes (src/attack-art.js)
// in one 1024x512 sheet, Native/Resources/Crown/Strike/sparks.png. CrownSparks.cs tints them at run time:
// the blast keeps its rim colour in red, its heart in green and its white in blue.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),pub=path.join(root,'public'),{chromium}=require(path.join(root,'node_modules/@playwright/test'));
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
  const url=await p.evaluate(()=>{
    const B=BattleArt,c=document.createElement('canvas'),g=c.getContext('2d');c.width=1024;c.height=512;
    g.drawImage(B.blast([0,255,0],[255,0,0]),0,0);
    g.drawImage(B.puff([220,220,220],0),320,0);g.drawImage(B.puff([220,220,220],1),416,0);
    const dot=g.createRadialGradient(352,128,0,352,128,31);dot.addColorStop(0,'#fff');dot.addColorStop(.35,'rgba(255,255,255,.55)');dot.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=dot;g.fillRect(320,96,64,64);
    g.fillStyle='#fff';g.fillRect(392,104,48,48);
    const halo=g.createRadialGradient(584,72,0,584,72,64);halo.addColorStop(0,'#fff');halo.addColorStop(1,'#fff0');g.fillStyle=halo;g.fillRect(520,8,128,128);
    // Debris, 2 pixels to a unit, in cells of 96x64. White stands for the attack's own colour.
    const cell=(i,draw)=>{g.save();g.translate(368+i%6*96,i<6?224:288);g.scale(1.45,1.45);draw();g.restore();};
    cell(0,()=>{B.shape(g,'M-22 0 Q-12 -12 13 -8 L8 -4 17 -7 25 -3 Q9 6 4 5 L8 2 0 6 Q-16 7 -22 0','#d8d8d8');B.shape(g,'M-26 2 Q-8 -4 18 -3',null,'#ffffff',1.6);});
    cell(1,()=>{B.shape(g,'M-24 0 Q14 -16 10 0 Q6 10 -24 0','#41baff','#bcffff',1.3);B.shape(g,'M-8 -2 Q6 -8 6 -2Z','#fff');});
    ['#ff812a','#ff4034','#cc58ff','#55d9ff'].forEach((fire,n)=>cell(2+n,()=>{B.shape(g,'M-34 -7 Q-22 1 -4 -8 Q12 -10 14 0 Q13 11 -11 6 L-5 2 Q-22 5 -34 -7',fire);B.shape(g,'M-11 0 Q14 -12 9 2 Q4 10 -11 0','#ffed9c');}));
    cell(6,()=>{B.shape(g,'M-14 -5 L0 -12 11 -7 14 8 -6 12Z','#231927','#d27741');B.shape(g,'M-14 -5 L0 -12 11 -7 -2 -1Z','#f9a35d');});
    cell(7,()=>{g.fillStyle='#fff6df';g.fillRect(-9,-13,18,26);B.shape(g,'M0 -9 L6 0 0 9 -6 0Z','#d12951');});
    cell(8,()=>B.shape(g,'M-30 -3 Q4 -2 24 -9 L9 -3 24 -4 Q-7 5 -30 -3','#fff'));
    cell(9,()=>{B.shape(g,'M-29 0 L0 -3 12 0 0 3Z','#d8d8d8');B.shape(g,'M-8 0 L0 -1 10 0 0 1Z','#fff');});
    return c.toDataURL('image/png');
  });
  const out=path.join(__dirname,'Native/Resources/Crown/Strike/sparks.png');
  fs.writeFileSync(out,Buffer.from(url.split(',')[1],'base64'));console.log(fs.statSync(out).size,'bytes');
  await b.close();server.close();
})().catch(e=>{console.error(e);process.exit(1);});
