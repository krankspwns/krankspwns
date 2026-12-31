// The original sheet uses fractional 443.5px cells. Let Canvas sample them
// with the same source rectangles as public/heist/map.js.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    const results=await page.evaluate(async data=>{
      const img=new Image();
      img.src='data:image/webp;base64,'+data;
      await img.decode();
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=256;
      const c=canvas.getContext('2d'),sw=img.width/4,sh=img.height/2;
      for(let i=0;i<8;i++){
        const col=i%4,row=Math.floor(i/4);
        c.drawImage(img,col*sw,row*sh,sw,sh,col*64+8,row*64+10,48,43);
      }
      for(let i=0;i<4;i++){
        c.save();
        c.translate(i*64+32,160);
        c.lineWidth=4;
        c.beginPath();
        if(i===3){
          c.arc(0,0,26,0,2*Math.PI);
          c.strokeStyle='#9cf0c3';
          c.stroke();
        }else{
          c.fillStyle=i===2?'#b9b0e6':'#e7ca82';
          c.shadowColor=c.fillStyle;
          c.shadowBlur=10;
          c.arc(0,0,18,0,2*Math.PI);
          c.fill();
          c.shadowBlur=0;
          c.fillStyle='#182830';
          c.font='800 24px sans-serif';
          c.textAlign='center';
          c.fillText(['!','↗','Ⅱ'][i],0,8);
        }
        c.restore();
      }
      const png=()=>canvas.toDataURL().split(',')[1];
      const output={exhibits:png()};
      for(const radius of [110,260]){
        c.clearRect(0,0,256,256);
        const g=c.createRadialGradient(128,128,128*40/radius,128,128,128);
        g.addColorStop(0,'#020d1700');
        g.addColorStop(.7,'#020d1730');
        g.addColorStop(1,'#020d17cc');
        c.fillStyle=g;
        c.fillRect(0,0,256,256);
        output['vision'+radius]=png();
      }
      return output;
    },fs.readFileSync(path.join(__dirname,'../../public/grand-con/lots.webp'),'base64'));
    for(const [name,data] of Object.entries(results)){
      const file=path.join(__dirname,'Native/Resources/Museum',name+'.png');
      if(process.argv.includes('--check')){
        const same=await page.evaluate(async pair=>{
          async function pixels(src){
            const img=new Image();
            img.src='data:image/png;base64,'+src;
            await img.decode();
            if(img.width!==256||img.height!==256)throw Error('Unexpected image size');
            const canvas=document.createElement('canvas');
            canvas.width=canvas.height=256;
            const c=canvas.getContext('2d');
            c.drawImage(img,0,0);
            return c.getImageData(0,0,256,256).data;
          }
          const [a,b]=await Promise.all(pair.map(pixels));
          return a.every((v,i)=>v===b[i]);
        },[data,fs.readFileSync(file,'base64')]);
        assert.ok(same,'Different pixels for '+name);
      }else fs.writeFileSync(file,Buffer.from(data,'base64'));
      console.log(name,browser.version());
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
