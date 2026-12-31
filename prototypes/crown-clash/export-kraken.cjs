// Sample the legacy illustrated attack entirely offline. The local page has
// no 3D module and serves only the repository's kraken texture.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const kraken=read('public/models/crown/kraken.webp');
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url.pathname==='/models/crown/kraken.webp')return route.fulfill({contentType:'image/webp',body:kraken});
      return route.abort();
    });
    await page.goto('http://localhost/');
    for(const name of ['attack-art','attack-cast'])
      await page.addScriptTag({content:read('src/'+name+'.js').toString()});
    const source=read('src/showdown.js').toString();
    const start=source.indexOf('function paintKrakenTentacle('),end=source.indexOf('function paintSkyGate(',start);
    assert.ok(start>=0&&end>start);
    await page.addScriptTag({content:source.slice(start,end)});
    await page.evaluate(()=>{AttackCast.warm('kraken',1);});
    await page.waitForFunction(()=>AttackCast.loaded('kraken',1),null,{timeout:5000});
    const png=await page.evaluate(()=>{
      const sheet=document.createElement('canvas');
      sheet.width=sheet.height=2048;
      const c=sheet.getContext('2d');
      AttackCast.enter('kraken',1);
      for(let tier=1;tier<=3;tier++){
        const row=tier-1;
        for(let i=0;i<8;i++){
          AttackCast.kraken(c,128+i*256,184+row*256,.9,1,tier,i*88);
          paintKrakenWaves(c,128+i*256,784+row*80,1,1,tier,i*88);
        }
        const x=192+384*row,y=1204,r=122+tier*16;
        const pool=c.createRadialGradient(x,y-2,.1*r,x,y-2,r);
        pool.addColorStop(0,['','rgba(4,24,38,.88)','rgba(38,4,16,.88)','rgba(10,4,34,.92)'][tier]);
        pool.addColorStop(.62,['','rgba(12,86,98,.46)','rgba(130,18,46,.46)','rgba(56,22,130,.52)'][tier]);
        pool.addColorStop(1,'transparent');
        c.fillStyle=pool;c.beginPath();c.ellipse(x,y,r,r*.56,0,0,Math.PI*2);c.fill();
        // Map the painted ridge, cups and highlights onto the moving curve in Unity.
        const points=Array.from({length:17},(_,i)=>[12+i*20,1376+row*64]);
        paintKrakenTentacle(c,points,18,tier,0);
      }
      c.lineWidth=5;c.strokeStyle='white';c.beginPath();c.arc(1408,1204,154,0,Math.PI*2);c.stroke();
      c.fillStyle='white';c.beginPath();c.arc(1728,1204,60,0,Math.PI*2);c.fill();
      return sheet.toDataURL().split(',')[1];
    });
    const file=path.join(__dirname,'Native/Resources/Crown/kraken.png');
    const data=Buffer.from(png,'base64');
    if(process.argv.includes('--check')){
      const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
      assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different kraken pixels');
    }else fs.writeFileSync(file,data);
    console.log('24 Kraken poses, 24 waves, three pools and tentacles',browser.version(),data.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
