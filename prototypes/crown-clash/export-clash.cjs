// Sample the offline tie summons without an active attack rig.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    for(const name of ['attack-art','attack-cast'])
      await page.addScriptTag({content:read('src/'+name+'.js').toString()});
    const source=read('src/showdown.js').toString();
    const start=source.indexOf('function paintToriiGate('),end=source.indexOf('function paintAnimeMoon(',start);
    assert.ok(start>=0&&end>start);
    await page.addScriptTag({content:source.slice(start,end)});

    const duel=source.indexOf('function paintFuseAgent('),endDuel=source.indexOf('// while a strike',duel);
    assert.ok(duel>=0&&endDuel>duel);
    await page.addScriptTag({content:source.slice(duel,endDuel)});
    const png=await page.evaluate(()=>{
      const sheet=document.createElement('canvas');
      sheet.width=sheet.height=2048;
      const c=sheet.getContext('2d');
      const styles=['dragon','eagle','wolf','kitsune','katana','swords','ice','comet'];
      for(let i=0;i<8;i++)for(let j=0;j<10;j++){
        const x=256*i,y=192*j;
        c.save();c.beginPath();c.rect(x,y,256,192);c.clip();
        paintFuseAgent(c,styles[i],x+(i===0?184:128),y+96,0,1,j*105);
        c.restore();
      }
      c.translate(0,1920);
      c.strokeStyle='white';c.lineWidth=3;
      c.beginPath();c.arc(64,64,59,0,Math.PI*2);c.stroke();
      c.fillStyle='white';c.beginPath();c.arc(160,64,28,0,Math.PI*2);c.fill();
      c.stroke(new Path2D('M205 65 L245 54 L239 72 L278 59 L274 68 L318 61 M278 59 L284 42 L298 46 L307 28'));
      // Cuffed hands for platforms without colour emoji fonts.
      c.translate(416,64);c.lineJoin='round';c.lineWidth=4;c.strokeStyle='#673213';
      function shape(path,col){
        const p=new Path2D(path);c.fillStyle=col;c.fill(p);c.stroke(p);
      }
      shape('M-53 -16 L-23 -26 Q-9 -31 4 -20 L44 8 Q47 19 36 19 Q35 30 23 29 Q20 38 9 35 Q1 42 -10 33 L-53 11Z','#ffbb45');
      shape('M51 -15 L20 -27 Q5 -35 -10 -21 L-23 -8 Q-22 4 -9 -1 L4 -9 L39 16 L54 8Z','#ffe28a');
      for(let i=0;i<4;i++){
        c.save();c.translate(-30+i*10,10+i*6);c.rotate(.6);
        shape('M-6 0 A6 6 0 0 1 6 0 V8 A6 6 0 0 1 -6 8Z','#ffe28a');c.restore();
      }
      c.stroke(new Path2D('M36 19 L21 9 M23 29 L10 19 M9 35 L1 28'));
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        shape('M40 -25 L64 -30 L75 11 L51 18Z',side===1?'#58c4ee':'#9c80ff');c.restore();
      }
      return sheet.toDataURL().split(',')[1];
    });
    const file=path.join(__dirname,'Native/Resources/Crown/clash.png');
    const data=Buffer.from(png,'base64');
    if(process.argv.includes('--check')){
      const rgba=src=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:src,maxBuffer:18000000});
      assert.ok(rgba(data).equals(rgba(fs.readFileSync(file))),'Different clash pixels');
    }else fs.writeFileSync(file,data);
    console.log('Eight tie summons and handshake',browser.version(),data.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
