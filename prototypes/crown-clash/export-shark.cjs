// Sample the legacy illustrated fallback entirely offline. The local page has
// no 3D module and serves only the repository's shark texture.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const shark=read('public/models/crown/shark.webp');
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url.pathname==='/models/crown/shark.webp')return route.fulfill({contentType:'image/webp',body:shark});
      return route.abort();
    });
    await page.goto('http://localhost/');
    for(const name of ['attack-art','attack-cast'])
      await page.addScriptTag({content:read('src/'+name+'.js').toString()});
    await page.evaluate(()=>{AttackCast.warm('shark',1);});
    await page.waitForFunction(()=>AttackCast.loaded('shark',1),null,{timeout:5000});
    const png=await page.evaluate(()=>{
      const sheet=document.createElement('canvas');
      sheet.width=sheet.height=2048;
      const c=sheet.getContext('2d');
      AttackCast.enter('shark',1);
      const fins=[['#8aa2c0','#27374f'],['#b84050','#3d121a'],['#58e4ff','#151b45']];
      for(let tier=1;tier<=3;tier++){
        for(let jaw=0;jaw<4;jaw++)for(let i=0;i<8;i++){
          const x=i*256,y=((tier-1)*4+jaw)*160;
          c.save();c.beginPath();c.rect(x,y,256,160);c.clip();
          AttackCast.shark(c,x+128,y+80,2/3,0,1,jaw/3,0,tier,i*82,{});
          c.restore();
        }
        c.save();c.translate((tier-1)*128+64,2016);
        const ink=c.createLinearGradient(0,-58,0,0);
        fins[tier-1].forEach((v,i)=>ink.addColorStop(i,v));
        c.fillStyle=ink;c.fill(new Path2D('M-28 0 Q-2 -30 20 -58 Q11 -24 28 0Z'));
        c.strokeStyle='#d4fcff';c.lineWidth=2;
        c.stroke(new Path2D('M0 0 Q-30 -6 -61 -10 M0 0 Q-30 6 -61 10'));
        c.restore();
      }
      c.save();c.translate(460,1984);c.rotate(.09);
      BattleArt.shape(c,'M-6 -18 Q23 -9 15 9 L-3 18 1 9 -6 6 0 0 -6 -6 0 -10Z','#fffbea','#693f46',1);
      BattleArt.shape(c,'M6 -8 L12 0 6 8 1 0Z','#cc3557');c.restore();
      return sheet.toDataURL().split(',')[1];
    });
    const file=path.join(__dirname,'Native/Resources/Crown/shark.png');
    const data=Buffer.from(png,'base64');
    if(process.argv.includes('--check')){
      const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
      assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different shark pixels');
    }else fs.writeFileSync(file,data);
    console.log('96 shark poses',browser.version(),data.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
