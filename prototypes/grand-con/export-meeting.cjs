// Offline portrait crops and meeting backdrop from the same legacy assets as the web table.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1024,height:512}});
    const css=read('public/heist/style.css').toString();
    const rule=selector=>{
      const start=css.indexOf(selector+' {');
      assert(start>=0);
      return css.slice(start,css.indexOf('}',start)+1);
    };
    const images=['guests','gallery'].map(key=>'data:image/webp;base64,'+read('public/grand-con/'+key+'.webp').toString('base64'));
    await page.setContent(`<style>
      body{margin:0}
      ${rule('.heist-face').replace('/grand-con/guests.webp',images[0])}
      ${rule('.meeting-hero::before').replace('/grand-con/gallery.webp',images[1])}
      .meeting-hero{position:relative;isolation:isolate;width:1024px;height:128px}
      .heist-face{position:absolute;box-sizing:border-box;width:108px;height:108px}
    </style><div class="meeting-hero"></div>`);
    await page.evaluate(async images=>{
      for(const src of images){const img=new Image();img.src=src;await img.decode();}
      for(let i=0;i<12;i++){
        const el=document.createElement('div');
        el.className='heist-face';
        el.style.cssText='left:'+(10+i%6*128)+'px;top:'+(138+Math.floor(i/6)*128)+'px;--face-x:'+i%4*100/3+'%;--face-y:'+Math.floor(i/4)*50+'%';
        document.body.append(el);
      }
    },images);
    const png=await page.screenshot({omitBackground:true});
    const file=path.join(__dirname,'Native/Resources/Museum/meeting.png');
    if(process.argv.includes('--check')){
      const rgba=data=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:data,maxBuffer:3000000});
      assert(rgba(png).equals(rgba(fs.readFileSync(file))),'Meeting pixels changed');
    }else fs.writeFileSync(file,png);
    console.log('Meeting portraits and banner',browser.version(),png.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
