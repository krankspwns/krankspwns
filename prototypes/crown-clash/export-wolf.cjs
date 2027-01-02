// Sample the legacy illustrated attack entirely offline. The local page has
// no 3D module and serves only the repository's wolf texture.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const wolf=read('public/models/crown/wolf.webp');
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url.pathname==='/models/crown/wolf.webp')return route.fulfill({contentType:'image/webp',body:wolf});
      return route.abort();
    });
    await page.goto('http://localhost/');
    for(const name of ['attack-art','attack-cast'])
      await page.addScriptTag({content:read('src/'+name+'.js').toString()});
    const source=read('src/showdown.js').toString();
    const start=source.indexOf('function paintAnimeMoon('),end=source.indexOf('function paintSuitGlyph(',start);
    assert.ok(start>=0&&end>start);
    await page.addScriptTag({content:source.slice(start,end)});
    await page.evaluate(()=>{AttackCast.warm('wolf',1);});
    await page.waitForFunction(()=>AttackCast.loaded('wolf',1),null,{timeout:5000});
    for(let tier=1;tier<=3;tier++){
      const png=await page.evaluate(tier=>{
        const sheet=document.createElement('canvas');
        sheet.width=sheet.height=2048;
        const c=sheet.getContext('2d');
        AttackCast.enter('wolf',1);
        // Ten gallop poses, six lunge poses and four departure poses.
        // The runtime aims the jaw using the target's pitch.
        for(let i=0;i<20;i++){
          const k=i<10?i/9:i<16?(i-9)/6:(i-15)/4;
          const e=k<.5?4*k**3:1-4*(1-k)**3;
          const stride=i<10?-.12+1.4*k:i<16?1.28+.14*Math.min(1,k*3):1.42+.7*k;
          const bite=i<10?.56*e:i<16?Math.min(1,.56+2*k,(1-k)*7):0;
          AttackCast.wolf(c,216+i%5*400,150+Math.floor(i/5)*300,.95,0,Math.PI*2*stride,bite,tier,i*80);
        }
        for(let i=0;i<4;i++)paintAnimeMoon(c,256+i*512,1456,116,1,tier,i*330);
        c.lineWidth=4;c.strokeStyle='white';c.beginPath();c.arc(160,1872,154,0,Math.PI*2);c.stroke();
        const glow=c.createRadialGradient(448,1840,0,448,1840,125);
        glow.addColorStop(0,'white');glow.addColorStop(.22,'#ffffffbd');glow.addColorStop(1,'transparent');
        c.fillStyle=glow;c.fillRect(320,1712,256,256);
        c.save();c.translate(848,1800);c.fillStyle='white';
        c.shadowBlur=12;c.shadowColor='white';
        c.fill(new Path2D('M-240 0 Q-30 -32 240 0 Q50 32 -240 0Z'));c.restore();
        c.lineCap='round';c.lineJoin='round';c.lineWidth=4.5;c.shadowBlur=9;c.shadowColor='white';
        c.stroke(new Path2D('M1120 1840 L1180 1833 L1172 1851 L1238 1834 L1227 1849 L1328 1840 M1172 1851 L1192 1860 L1186 1867 L1224 1880 M1238 1834 L1254 1813 L1262 1818 L1280 1795'));
        return sheet.toDataURL().split(',')[1];
      },tier);
      const file=path.join(__dirname,'Native/Resources/Crown/wolf-'+tier+'.png');
      const data=Buffer.from(png,'base64');
      if(process.argv.includes('--check')){
        const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
        assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different wolf pixels');
      }else fs.writeFileSync(file,data);
      console.log('Wolf poses, moons and impact effects',tier,browser.version(),data.length);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
