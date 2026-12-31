// Rasterize the repository's scanner CSS, lot art, circuit paths and wire curves offline.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1024,height:1024}});
    const css=read('public/heist/style.css').toString();
    const start=css.indexOf('.scan-pad {'),end=css.indexOf('.memory-grid {',start);
    assert(start>=0&&end>start);
    const lot=read('public/grand-con/lots.webp').toString('base64');
    await page.setContent(`<style>
      *{box-sizing:border-box}body{margin:0}
      ${css.slice(start,end).replace('/grand-con/lots.webp','data:image/webp;base64,'+lot)}
      .scan-pad{width:688px;height:458px;background-color:#11252b}
      .scan-object{width:327px;height:327px}
      .scan-spot,.scanner{top:64px}
      canvas{position:absolute;inset:0}
    </style>
    <div class="scan-pad"><div class="scan-object"></div></div>
    <div class="scanner" style="left:768px"></div>
    <div class="scan-spot" style="left:896px"></div>
    <div class="scan-spot scanned" style="left:960px"></div>
    <canvas width="1024" height="1024"></canvas>`);
    await page.evaluate(async()=>{
      const img=new Image();
      img.src=getComputedStyle(document.querySelector('.scan-object')).backgroundImage.slice(5,-2);
      await img.decode();
      const c=document.querySelector('canvas').getContext('2d');
      // Top right contains the two base tiles, rotated at draw time.
      for(let i=0;i<2;i++){
        c.save();c.translate(864,212+i*164);c.scale(2.6,2.6);c.translate(-30,-30);
        c.strokeStyle='#e4c77a';c.lineWidth=9;c.lineCap='round';
        c.shadowColor='#e4c77a55';c.shadowBlur=10;
        c.stroke(new Path2D(i?'M30 2V30H58':'M2 30H58'));c.restore();
      }
      // Pair the tallest and shortest wire masks in each column.
      c.strokeStyle='white';c.lineWidth=6;
      for(let i=0;i<6;i++){
        const column=Math.min(i,5-i),x=column*340+6,y=488+(i<3?(5-i)*76+24:0);
        c.beginPath();c.moveTo(x,y);
        c.bezierCurveTo(x+164,y,x+164,y+76*i,x+328,y+76*i);c.stroke();
      }
    });
    const png=await page.screenshot({omitBackground:true});
    const file=path.join(__dirname,'Native/Resources/Museum/puzzles.png');
    if(process.argv.includes('--check')){
      const rgba=data=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:data,maxBuffer:5000000});
      assert(rgba(png).equals(rgba(fs.readFileSync(file))),'Puzzle pixels changed');
    }else fs.writeFileSync(file,png);
    console.log('Puzzle atlas',browser.version(),png.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
