// Sample the legacy illustrated attack entirely offline. The local page has
// no 3D module and serves only the repository's dragon texture.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const dragon=read('public/models/crown/dragon.webp');
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url.pathname==='/models/crown/dragon.webp')return route.fulfill({contentType:'image/webp',body:dragon});
      return route.abort();
    });
    await page.goto('http://localhost/');
    for(const name of ['attack-art','attack-cast'])
      await page.addScriptTag({content:read('src/'+name+'.js').toString()});
    await page.evaluate(()=>{AttackCast.warm('dragon',1);});
    await page.waitForFunction(()=>AttackCast.loaded('dragon',1),null,{timeout:5000});
    const lines=read('src/showdown.js').toString().split('\n');
    const piece=(a,b)=>lines.slice(a-1,b).join('\n');
    await page.addScriptTag({content:`
      function paint(g,tier,tt,D,head){
        const sy=0,sc=1,HEAD=1,LEN=340+60*tier,shown=[1],goal={x:285},hoverDoc={x:0};
        const sampleAll=ds=>ds.map(d=>({x:-d,y:0}));
        ${piece(2374,2380)}
        if(head){ ${piece(2515,2584)} }
        else { ${piece(2391,2514)} }
      }`});
    for(let tier=1;tier<=3;tier++){
      const png=await page.evaluate(tier=>{
        const sheet=document.createElement('canvas');
        sheet.width=sheet.height=2048;
        const c=sheet.getContext('2d');
        AttackCast.enter('dragon',1);
        function pose(x,y,w,h,cx,cy,s,t,emerge,coil,mouth,head){
          c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
          c.translate(x+cx,y+cy);c.scale(s,s);
          paint(c,tier,t,{x:0,y:0,ang:0,flame:mouth,mouth,emerge,coil},head);
          c.restore();
        }
        for(let i=0;i<16;i++){
          const k=Math.min(1,i/7),b=Math.min(1,Math.max(0,(i-7)/4)),exit=Math.max(0,(i-11)/4);
          const ease=k=>k<.5?4*k*k*k:1-4*(1-k)**3;
          const coil=(.62*ease(k)+.38*ease(b))*(1-exit*exit);
          pose(i%4*512,Math.floor(i/4)*416,512,416,370,208,.59,
            k*1150+b*500+exit*950,Math.min(1,(tier>=2?.35:.08)+k*1.45),coil,.1+.9*b,false);
        }
        for(let i=0;i<8;i++){
          pose(i*256,1664,256,224,128,112,1,250+i*70,1,1,.1+.9*i/7,true);
          BattleArt.dragonFire(c,176+i*240,1960,0,18,tier,110+i*40,1.55*i/7);
        }
        c.strokeStyle='white';c.lineWidth=3;
        c.beginPath();c.arc(1984,1952,58,0,Math.PI*2);c.stroke();
        c.fillStyle='white';c.beginPath();c.arc(1984,2030,14,0,Math.PI*2);c.fill();
        return sheet.toDataURL().split(',')[1];
      },tier);
      const file=path.join(__dirname,'Native/Resources/Crown/dragon-'+tier+'.png');
      const data=Buffer.from(png,'base64');
      if(process.argv.includes('--check')){
        const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
        assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different dragon pixels');
      }else fs.writeFileSync(file,data);
      console.log('Dragon body, jaws and fire',tier,browser.version(),data.length);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
