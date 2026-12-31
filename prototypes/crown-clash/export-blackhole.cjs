// Sample the legacy illustrated attack entirely offline. The local page has
// no 3D module and serves only the repository's blackhole texture.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const blackhole=read('public/models/crown/blackhole.webp');
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url.pathname==='/models/crown/blackhole.webp')return route.fulfill({contentType:'image/webp',body:blackhole});
      return route.abort();
    });
    await page.goto('http://localhost/');
    for(const name of ['attack-art','attack-cast'])
      await page.addScriptTag({content:read('src/'+name+'.js').toString()});
    const source=read('src/showdown.js').toString();
    function section(start,end){
      const a=source.indexOf(start),b=source.indexOf(end,a);
      assert.ok(a>=0&&b>a,'Legacy drawing section missing');
      return source.slice(a,b);
    }
    await page.addScriptTag({content:section('function paintBlackHole(','function paintUfo(')});
    await page.evaluate(()=>{AttackCast.warm('blackhole',1);});
    await page.waitForFunction(()=>AttackCast.loaded('blackhole',1),null,{timeout:5000});
    const png=await page.evaluate(()=>{
      const sheet=document.createElement('canvas');
      sheet.width=sheet.height=2048;
      const c=sheet.getContext('2d');
      AttackCast.enter('blackhole',1);
      for(let tier=1;tier<=3;tier++)for(let frame=0;frame<8;frame++){
        const i=(tier-1)*8+frame;
        paintBlackHole(c,168+i%6*336,168+Math.floor(i/6)*336,43,frame/2.2,1,tier);
      }
      c.strokeStyle='white';
      for(let i=0;i<2;i++){
        c.lineWidth=i?6:8;
        c.beginPath();c.arc(256+512*i,1600,244,0,Math.PI*2);c.stroke();
      }
      const glow=c.createRadialGradient(1152,1472,0,1152,1472,125);
      glow.addColorStop(0,'white');glow.addColorStop(.25,'#ffffffb0');glow.addColorStop(1,'transparent');
      c.fillStyle=glow;c.fillRect(1024,1344,256,256);
      return sheet.toDataURL().split(',')[1];
    });
    const file=path.join(__dirname,'Native/Resources/Crown/blackhole.png');
    const data=Buffer.from(png,'base64');
    if(process.argv.includes('--check')){
      const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
      assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different blackhole pixels');
    }else fs.writeFileSync(file,data);
    console.log('24 black hole frames, two rings and glow',browser.version(),data.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
