// Sample the legacy illustrated attack entirely offline. The local page has
// no 3D module and serves only the repository's kitsune texture.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const kitsune=read('public/models/crown/kitsune.webp');
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url.pathname==='/models/crown/kitsune.webp')return route.fulfill({contentType:'image/webp',body:kitsune});
      return route.abort();
    });
    await page.goto('http://localhost/');
    for(const name of ['attack-art','attack-cast'])
      await page.addScriptTag({content:read('src/'+name+'.js').toString()});
    const source=read('src/showdown.js').toString();
    const start=source.indexOf('function paintToriiGate('),end=source.indexOf('function paintAnimeMoon(',start);
    assert.ok(start>=0&&end>start);
    await page.addScriptTag({content:source.slice(start,end)});
    await page.evaluate(()=>{AttackCast.warm('kitsune',1);});
    await page.waitForFunction(()=>AttackCast.loaded('kitsune',1),null,{timeout:5000});
    for(let tier=1;tier<=3;tier++){
      const png=await page.evaluate(tier=>{
        const sheet=document.createElement('canvas');
        sheet.width=sheet.height=2048;
        const c=sheet.getContext('2d');
        AttackCast.enter('kitsune',1);
        const unit=k=>Math.max(0,Math.min(1,k));
        for(let i=0;i<16;i++){
          const k=unit(i/11),stride=Math.PI*2*(-.12+1.5*unit(k/.72));
          const time=i<12?k*660:660+(i-11)*140;
          paintKitsune(c,272+i%4*512,164+(i>>2)*320,.875,.14,stride,tier,time,unit((k-.56)/.2),unit((k-.8)/.2));
        }
        for(let i=0;i<4;i++)paintToriiGate(c,256+i*512,1550,1,1,tier,i*300);
        for(let i=0;i<8;i++)paintFoxfire(c,64+128*i,1872,12+tier*1.5,tier,i*90,i*.5);
        c.lineWidth=5;c.strokeStyle='white';c.beginPath();c.arc(1152,1920,122,0,Math.PI*2);c.stroke();
        const glow=c.createRadialGradient(1408,1920,0,1408,1920,125);
        glow.addColorStop(0,'white');glow.addColorStop(.22,'#ffffffbd');glow.addColorStop(1,'transparent');
        c.fillStyle=glow;c.fillRect(1280,1792,256,256);
        return sheet.toDataURL().split(',')[1];
      },tier);
      const file=path.join(__dirname,'Native/Resources/Crown/kitsune-'+tier+'.png');
      const data=Buffer.from(png,'base64');
      if(process.argv.includes('--check')){
        const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
        assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different kitsune pixels');
      }else fs.writeFileSync(file,data);
      console.log('Kitsune poses, shrines and foxfire',tier,browser.version(),data.length);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
