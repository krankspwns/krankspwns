// Render the public static floor only. Player and task data stay in the simulation.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const file=path.join(__dirname,'Native/Resources/Museum/floor.png');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    const page=await browser.newPage({offline:true});
    for(const script of ['world','map'])
      await page.addScriptTag({path:path.join(__dirname,'../../public/heist',script+'.js')});
    const result=await page.evaluate(()=>{
      const floor=MuseumMap.floor();
      return {width:floor.width,height:floor.height,png:floor.toDataURL().split(',')[1]};
    });
    assert.equal(result.width,1680);
    assert.equal(result.height,1080);
    const png=Buffer.from(result.png,'base64');
    if(process.argv.includes('--check')){
      const matches=await page.evaluate(async data=>{
        const img=new Image();
        img.src='data:image/png;base64,'+data;
        await img.decode();
        const floor=MuseumMap.floor(),{width:w,height:h}=floor;
        if(img.width!==w||img.height!==h)return false;
        const ctx=floor.getContext('2d');
        const before=ctx.getImageData(0,0,w,h).data;
        ctx.clearRect(0,0,w,h);
        ctx.drawImage(img,0,0);
        const after=ctx.getImageData(0,0,w,h).data;
        return before.every((v,i)=>v===after[i]);
      },fs.readFileSync(file,'base64'));
      assert.ok(matches,'Museum floor pixels differ. Check Chromium version and installed fonts.');
    }else fs.writeFileSync(file,png);
    console.log('Museum floor',result.width,result.height,browser.version());
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
