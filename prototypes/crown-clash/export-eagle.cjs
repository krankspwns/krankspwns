// Sample the legacy illustrated attack entirely offline. The local page has
// no 3D module and serves only the repository's eagle texture.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const eagle=read('public/models/crown/eagle.webp');
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url.pathname==='/models/crown/eagle.webp')return route.fulfill({contentType:'image/webp',body:eagle});
      return route.abort();
    });
    await page.goto('http://localhost/');
    for(const name of ['attack-art','attack-cast'])
      await page.addScriptTag({content:read('src/'+name+'.js').toString()});
    await page.evaluate(()=>{AttackCast.warm('eagle',1);});
    await page.waitForFunction(()=>AttackCast.loaded('eagle',1),null,{timeout:5000});
    for(let tier=1;tier<=3;tier++){
      const png=await page.evaluate(tier=>{
        const sheet=document.createElement('canvas');
        sheet.width=sheet.height=2048;
        const c=sheet.getContext('2d');
        AttackCast.enter('eagle',1);
        const bank=[0,250,320,380][tier];
        for(let i=0;i<30;i++){
          const k=Math.min(1,i/15),b=Math.min(1,Math.max(0,(i-15)/6)),exit=Math.max(0,(i-21)/8);
          const dive=Math.max(0,Math.min(1,(k-.58)/.36)-b*2);
          const flap=k*Math.PI*3.5+b*bank*.021+exit*9;
          AttackCast.bird(c,196+i%6*336,232+Math.floor(i/6)*352,.93,0,flap,dive,tier,k*1050+b*bank+exit*480);
        }
        const length=[0,310,350,400][tier],width=[0,13,15,18][tier];
        for(let j=0;j<2;j++)for(let i=0;i<4;i++){
          const color=tier===3?(j?[140,240,255]:[255,232,125]):tier===2?[255,195,80]:[220,240,255];
          c.save();c.translate(208+i*416-length/2,1792+j*128);
          BattleArt.stroke(c,length,width*1.15,length*.09,(i+1)/4,color);c.restore();
        }
        c.fillStyle='white';c.strokeStyle='white';c.lineWidth=4;
        c.beginPath();c.arc(1792,1888,120,0,Math.PI*2);c.stroke();
        c.beginPath();c.arc(1984,1824,58,0,Math.PI*2);c.fill();
        c.save();c.translate(1984,1920);c.fill(new Path2D('M60 0 Q0 -19.2 -48 0 Q0 19.2 60 0Z'));c.restore();
        c.lineWidth=3;
        c.stroke(new Path2D('M1930 1984 L1960 1976 L1958 1988 L1986 1980 L1981 1993 L2013 1983 L2038 1984 M1986 1980 L1997 1968 L2004 1971 L2016 1962'));
        return sheet.toDataURL().split(',')[1];
      },tier);
      const file=path.join(__dirname,'Native/Resources/Crown/eagle-'+tier+'.png');
      const data=Buffer.from(png,'base64');
      if(process.argv.includes('--check')){
        const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
        assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different eagle pixels');
      }else fs.writeFileSync(file,data);
      console.log('Eagle poses, talons and feathers',tier,browser.version(),data.length);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
