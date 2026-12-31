// Render the legacy rook and progress fill without depending on player fonts.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=file=>execFileSync('git',['show','HEAD:'+file],{cwd:__dirname,encoding:'utf8'});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:256,height:256}});
    const css=read('public/heist/style.css'),client=read('public/heist/client.js');
    const start=css.indexOf('.joint-statue {'),end=css.indexOf('.heist-meeting {',start);
    assert(start>=0&&end>start&&client.includes('"♜"'));
    await page.setContent(`<style>
      body{margin:0;color:#dfc585;font-family:"DejaVu Sans",sans-serif}
      ${css.slice(start,end)}
      .joint-statue{font-size:144px;height:220px}
      .joint-progress{position:absolute;left:0;top:236px;width:256px;border-radius:0}
      .joint-progress i{width:100%}
    </style>
    <div class="joint-statue">♜</div><div class="joint-progress"><i></i></div>`);
    const png=await page.screenshot({omitBackground:true});
    const file=path.join(__dirname,'Native/Resources/Museum/statue.png');
    if(process.argv.includes('--check')){
      const rgba=data=>execFileSync('convert',['png:-','-depth','8','rgba:-'],{input:data});
      assert(rgba(png).equals(rgba(fs.readFileSync(file))),'Statue pixels changed');
    }else fs.writeFileSync(file,png);
    console.log('Statue and progress fill',browser.version(),png.length);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
