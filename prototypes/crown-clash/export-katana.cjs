// Sample the legacy illustrated attack entirely offline. The local page has
// no 3D module and serves only the repository's katana texture.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const katana=read('public/models/crown/katana.webp');
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url.pathname==='/models/crown/katana.webp')return route.fulfill({contentType:'image/webp',body:katana});
      return route.abort();
    });
    await page.goto('http://localhost/');
    for(const name of ['attack-art','attack-cast'])
      await page.addScriptTag({content:read('src/'+name+'.js').toString()});
    await page.evaluate(()=>{AttackCast.warm('katana',1);});
    await page.waitForFunction(()=>AttackCast.loaded('katana',1),null,{timeout:5000});
    for(let tier=1;tier<=3;tier++){
      const png=await page.evaluate(tier=>{
        const sheet=document.createElement('canvas');
        sheet.width=sheet.height=2048;
        const c=sheet.getContext('2d');
        AttackCast.enter('katana',1);
        for(let i=0;i<10;i++){
          const k=i/9,draw=k<.5?4*k**3:1-4*(1-k)**3;
          BattleArt.katana(c,202+i%2*800,160+Math.floor(i/2)*240,1,0,draw,tier,420+k*560);
        }
        for(let i=0;i<8;i++)
          BattleArt.katana(c,184+i%4*512,1280+(i>>2)*152,.9,0,1,tier,i*84);
        for(let i=0;i<12;i++)
          BattleArt.cut(c,256+i%4*512,1555+(i>>2)*176,0,192,(i+.5)/12,tier);
        const ink=['','#ffacc8','#ff9360','#b7faff'][tier];
        c.save();c.translate(1824,512);c.rotate(Math.PI/2);
        c.fillStyle=BattleArt.gradient(c,-500,0,500,0,ink+'00',ink,'#fff',ink,ink+'00');
        c.fill(new Path2D('M-500 0 L0 -2 L500 0 L0 2Z'));
        BattleArt.gleam(c,0,0,12,ink);c.restore();
        return sheet.toDataURL().split(',')[1];
      },tier);
      const file=path.join(__dirname,'Native/Resources/Crown/katana-'+tier+'.png');
      const data=Buffer.from(png,'base64');
      if(process.argv.includes('--check')){
        const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
        assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different katana pixels');
      }else fs.writeFileSync(file,data);
      console.log('Katana poses, swipes and fault',tier,browser.version(),data.length);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
