// Sample the legacy illustrated attack entirely offline. The local page has
// no 3D module and serves only the repository's ninja texture.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const ninja=read('public/models/crown/ninja.webp');
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url.pathname==='/models/crown/ninja.webp')return route.fulfill({contentType:'image/webp',body:ninja});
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
    await page.addScriptTag({content:section('const starBlades =','function wake(')+
      section('function paintNinja(','function paintMeteor(')});
    await page.evaluate(()=>{AttackCast.warm('ninja',1);});
    await page.waitForFunction(()=>AttackCast.loaded('ninja',1),null,{timeout:5000});
    const png=await page.evaluate(()=>{
      const sheet=document.createElement('canvas');
      sheet.width=sheet.height=2048;
      const c=sheet.getContext('2d');
      AttackCast.enter('ninja',1);
      for(let i=0;i<8;i++){
        for(let tier=1;tier<=3;tier++){
          const x=i%4*512,y=((tier-1)*2+(i>>2))*288;
          c.save();c.beginPath();c.rect(x,y,512,288);c.clip();
          paintNinja(c,x+256,y+144,1,1,470+i*30,tier,1);
          c.restore();
        }
        c.save();c.translate(96+192*(i%4),1792+128*(i>>2));
        AttackCast.frame(c,'ninja',i,186);
        c.restore();
      }
      c.save();c.translate(960,1856);
      c.strokeStyle='white';c.lineWidth=3;c.shadowBlur=10;c.shadowColor='white';
      for(const r of [90,55.8]){
        c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke();
      }
      for(let i=0;i<4;i++){
        c.rotate(Math.PI/2);c.beginPath();c.moveTo(80,0);c.lineTo(104,0);c.stroke();
      }
      c.restore();
      c.save();c.translate(1408,1856);c.fillStyle='white';
      c.fill(new Path2D('M-250 0 Q-12 -28 250 0 Q12 28 -250 0Z'));
      c.restore();
      return sheet.toDataURL().split(',')[1];
    });
    const file=path.join(__dirname,'Native/Resources/Crown/ninja.png');
    const data=Buffer.from(png,'base64');
    if(process.argv.includes('--check')){
      const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
      assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different ninja pixels');
    }else fs.writeFileSync(file,data);
    console.log('24 ninja poses and eight blade frames',browser.version(),data.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
