// Sample the web character drawing at rest and at both ends of its stride.
// Leave labels, visibility, movement and ghost opacity to the Unity client.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const file=path.join(__dirname,'Native/Resources/Museum/guests.png');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true});
    await page.evaluate(async data=>{

      // Keep the legacy renderer's image requests local to this page.
      const NativeImage=window.Image;

      window.Image=class {
        constructor(){
          const image=new NativeImage();
          Object.defineProperty(image,'src',{set(url){
            if(url.endsWith('/guests.webp')){
              image.setAttribute('src','data:image/webp;base64,'+data);
              window.readyFaces=image.decode();
            }
          }});
          return image;
        }
      };
      window.restoreImages=()=>{window.Image=NativeImage;};
    },fs.readFileSync(path.join(__dirname,'../../public/grand-con/guests.webp'),'base64'));
    for(const script of ['world','map'])
      await page.addScriptTag({path:path.join(__dirname,'../../public/heist',script+'.js')});
    const png=await page.evaluate(async()=>{
      window.restoreImages();
      if(!window.readyFaces)throw Error('Missing guest art');
      await window.readyFaces;
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=1024;
      const c=canvas.getContext('2d');
      const frames=new Set();
      for(let row=0;row<13;row++)for(let avatarIndex=0;avatarIndex<12;avatarIndex++){
        const down=row===12,x=64*avatarIndex+32,y=64*row+40;
        performance.now=()=>[0,1,-1][row%3]*105*Math.PI/2;
        c.save();
        c.beginPath();c.rect(x-32,y-32,64,54);c.clip();
        MuseumMap.prototype.character(c,{x,y,bag:row%6>=3,moving:row%3!==0},{avatarIndex},row>=6&&!down,false,down);
        c.restore();
        const rgba=c.getImageData(x-32,y-40,64,64).data;
        frames.add(String.fromCharCode(...rgba));
      }
      if(frames.size!==156)throw Error('Duplicate guest frame');
      return canvas.toDataURL().split(',')[1];
    });
    if(process.argv.includes('--check')){
      const matches=await page.evaluate(async images=>{
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=1024;
        const ctx=canvas.getContext('2d');
        async function pixels(data){
          const img=new Image();
          img.src='data:image/png;base64,'+data;
          await img.decode();
          if(img.width!==1024||img.height!==1024)throw Error('Guest sheet size');
          ctx.clearRect(0,0,1024,1024);
          ctx.drawImage(img,0,0);
          return ctx.getImageData(0,0,1024,1024).data;
        }
        const a=await pixels(images[0]),b=await pixels(images[1]);
        return a.every((v,i)=>v===b[i]);
      },[png,fs.readFileSync(file,'base64')]);
      assert.ok(matches,'Guest sheet pixels differ');
    }else fs.writeFileSync(file,Buffer.from(png,'base64'));
    console.log('12 guests x 13 poses',browser.version());
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
