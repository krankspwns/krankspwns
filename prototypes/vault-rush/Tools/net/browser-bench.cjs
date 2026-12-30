const {chromium}=require('playwright');
(async()=>{
 for(const mode of process.argv.includes('quick')?['gallery']:['gallery','full','fullsync']){
  const args=mode==='fullsync'?[]:['--disable-frame-rate-limit','--disable-gpu-vsync'];
  const browser=await chromium.launch({headless:false,executablePath:process.env.CHROMIUM_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:[...args,'--use-angle=metal']});
  try{
   const p=await browser.newPage();
   const origin='http://127.0.0.1:3093';
   await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
   await p.goto(origin+'/lab?'+mode);await p.bringToFront();
   await p.waitForFunction(()=>/^Complete|^Failed/.test(document.querySelector('#report').innerText),null,{timeout:1200000});
   if(await p.innerText('#report')!=='Complete')throw Error('Check data/error file');
  }finally{await browser.close()}
 }
})();
