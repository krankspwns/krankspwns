// ImageMagick decodes the repository's original eight-frame WebP.
// Render the two legacy tail paths and shared effects into one atlas.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
function output(name,data){
  const file=path.join(__dirname,'Native/Resources/Crown',name+'.png');
  if(process.argv.includes('--check')){
    const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:8000000});
    assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),name+' differs');
  }else fs.writeFileSync(file,data);
}
(async()=>{
  const webp=execFileSync('git',['show','HEAD:public/models/crown/meteors.webp'],{cwd:__dirname});
  output('meteors',execFileSync('convert',['webp:-','-strip','PNG32:-'],{input:webp,maxBuffer:8000000}));
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const png=await page.evaluate(()=>{
      const sheet=document.createElement('canvas');
      sheet.width=sheet.height=512;
      const c=sheet.getContext('2d');
      for(const [i,fire] of ['#ff812a','#ff4034','#cc58ff'].entries()){
        c.save();c.translate(52,64+i*128);c.scale(2,1.8);
        function tail(path,length,colors){
          const fill=c.createLinearGradient(0,0,length,0);
          colors.forEach((color,i)=>fill.addColorStop(i/2,color));
          c.fillStyle=fill;c.fill(new Path2D(path));
        }
        tail('M-21 -4 Q-20 -36 35 -29 L23 -22 108 -18 78 -11 198 -6 131 2 171 8 69 12 93 24 43 18 61 32 9 25 Q-22 23 -21 -4',198,[fire,fire+'aa',fire+'00']);
        tail('M-18 2 Q-19 -27 55 -20 L34 -11 162 -4 52 6 82 14 30 12 42 20 Q-18 23 -18 2',149,['#fffbd1','#ffb451',fire+'00']);
        c.restore();
      }
      const glow=c.createRadialGradient(64,448,0,64,448,62);
      glow.addColorStop(0,'#fff');glow.addColorStop(.45,'#ffffff77');glow.addColorStop(1,'#ffffff00');
      c.fillStyle=glow;c.fillRect(0,384,128,128);
      c.strokeStyle='white';c.lineWidth=3;c.beginPath();c.arc(192,448,60,0,2*Math.PI);c.stroke();
      return sheet.toDataURL().split(',')[1];
    });
    output('meteor-trails',Buffer.from(png,'base64'));
    console.log('Meteor frames and trails',browser.version());
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
