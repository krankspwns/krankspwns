// Sample the legacy illustrated attack entirely offline. The local page has
// no 3D module and serves only the repository's cards texture.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const cards=read('public/models/crown/cards.webp');
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url.pathname==='/models/crown/cards.webp')return route.fulfill({contentType:'image/webp',body:cards});
      return route.abort();
    });
    await page.goto('http://localhost/');
    for(const name of ['attack-art','attack-cast'])
      await page.addScriptTag({content:read('src/'+name+'.js').toString()});
    const source=read('src/showdown.js').toString();
    function section(begin,end){
      const a=source.indexOf(begin),b=source.indexOf(end,a);
      assert.ok(a>=0&&b>a);
      return source.slice(a,b);
    }
    const art=section('function paintSuitGlyph(','function paintKrakenTentacle(');
    const palette=section("const ringCol = tier === 3 ? '195,130,255'",'const dropCards =');
    const ring=section('// Structured Geometric 4-Suit','// Smooth glowing curved');
    await page.addScriptTag({content:art+`
      function renderRing(g,tv,tier,suits){
        const CSt={ring:1},maxR=144,now=0;
        ${palette}
        ${ring}
      }`});
    await page.evaluate(()=>{AttackCast.warm('cards',1);});
    await page.waitForFunction(()=>AttackCast.loaded('cards',1),null,{timeout:5000});
    const png=await page.evaluate(()=>{
      const sheet=document.createElement('canvas');
      sheet.width=sheet.height=2048;
      const c=sheet.getContext('2d');
      AttackCast.enter('cards',1);
      const suits=['♠','♥','♦','♣'],ranks=['A','K','Q','J','10'];
      for(let tier=1;tier<=3;tier++){
        const row=tier-1;
        for(let i=0;i<8;i++)paintHeroTarot(c,128+i*256,128+row*256,1,0,tier,i*72);
        for(let i=0;i<4+tier*2;i++){
          const rank=tier===3&&i%5===0?'★':ranks[i%5];
          paintHoloCard(c,64+i*128,832+row*128,34+tier*2,48+tier*3,0,0,suits[i%4],rank,tier);
        }
        renderRing(c,{x:192+row*384,y:1344},tier,suits);
      }
      c.lineWidth=4;c.strokeStyle='white';c.beginPath();c.arc(1408,1344,154,0,Math.PI*2);c.stroke();
      const glow=c.createRadialGradient(1792,1344,0,1792,1344,125);
      glow.addColorStop(0,'white');glow.addColorStop(.22,'#ffffffbd');glow.addColorStop(1,'transparent');
      c.fillStyle=glow;c.fillRect(1664,1216,256,256);
      const colors=[[255,220,110],[255,185,70],[205,145,255],[148,248,255]];
      colors.forEach((color,row)=>{
        const tier=Math.min(3,row+1),length=340+tier*35;
        for(let i=0;i<4;i++){
          c.save();c.translate(i*512+256-length/2,1568+128*row);
          BattleArt.stroke(c,length,(12+tier*2)*1.15,length*.09,(i+1)/4,color);
          c.restore();
        }
      });
      return sheet.toDataURL().split(',')[1];
    });
    const file=path.join(__dirname,'Native/Resources/Crown/tarot.png');
    const data=Buffer.from(png,'base64');
    if(process.argv.includes('--check')){
      const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
      assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different tarot pixels');
    }else fs.writeFileSync(file,data);
    console.log('24 hero frames, 24 orbiting cards and three rings',browser.version(),data.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
