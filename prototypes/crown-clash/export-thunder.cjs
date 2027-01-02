// Extract the legacy painted layers separately for continuous rotation in Unity.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:src/'+file+'.js'],{cwd:__dirname,encoding:'utf8'});
function section(file,start,end){
  const src=read(file),a=src.indexOf(start),b=src.indexOf(end,a);
  assert.ok(a>=0&&b>a);
  return src.slice(a,b);
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    await page.addScriptTag({content:section('arena','function arSeeded(str)','// plan the reveal')});
    await page.addScriptTag({content:read('attack-art').replace('return { dragonFire,','return { wheels, wheel, dragonFire,')});
    await page.addScriptTag({content:"const random=arSeeded('thunder'),rnd=(a,b)=>a+(b-a)*random();"+
      section('showdown','const jag = (','const api =')});
    const png=await page.evaluate(()=>{
      const sheet=document.createElement('canvas');
      sheet.width=sheet.height=2048;
      const c=sheet.getContext('2d');
      for(let tier=1;tier<=3;tier++){
        for(let i=0;i<3;i++){
          for(const step of BattleArt.wheel(tier,i)){}
          c.drawImage(BattleArt.wheels.get(tier*3+i),512*i,512*(tier-1),512,512);
        }
      }
      c.save();c.translate(1792,384);
      c.fillStyle='#0a071c';c.beginPath();c.arc(0,0,34,0,Math.PI*2);c.fill();
      const eye=new Path2D();eye.arc(0,0,34,0,Math.PI*2);BattleArt.gild(c,eye,2.4);
      c.restore();
      BattleArt.halo(c,1792,768,218,'#ffffff');
      BattleArt.gleam(c,1792,1280,104,'#ffffff');
      c.lineWidth=5;c.strokeStyle='white';c.beginPath();c.arc(1920,128,116,0,Math.PI*2);c.stroke();
      const shadow=c.createRadialGradient(1664,128,40,1664,128,116);
      shadow.addColorStop(0,'#070618c0');shadow.addColorStop(1,'#07061800');
      c.fillStyle=shadow;c.fillRect(1548,12,232,232);
      c.lineJoin='round';c.lineCap='round';
      for(let i=0;i<8;i++){
        for(let row=0;row<2;row++){
          c.save();c.translate(i*256,1536+256*row);c.beginPath();c.rect(3,3,250,250);c.clip();
          const points=jag(24,128,232,128,25);
          c.beginPath();c.moveTo(...points[0]);
          for(const p of points.slice(1))c.lineTo(...p);
          const w=row?7:3;
          for(const [width,alpha] of [[3.2,.16],[1.4,.5],[.5,1]]){
            c.globalAlpha=alpha;c.lineWidth=w*width;c.stroke();
          }
          c.restore();
        }
      }
      return sheet.toDataURL().split(',')[1];
    });
    const file=path.join(__dirname,'Native/Resources/Crown/thunder.png');
    const data=Buffer.from(png,'base64');
    if(process.argv.includes('--check')){
      const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
      assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different storm pixels');
    }else fs.writeFileSync(file,data);
    console.log('Nine wheels and sixteen lightning paths',browser.version(),data.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
