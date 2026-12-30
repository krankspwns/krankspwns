// Real web client, static source and /api/vault served by local.cjs.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:848,height:480}});
  const origin='http://127.0.0.1:3193';
  if(process.env.VAULT_CONTROL_ONLY==="1"){
   console.log("Browser controls only. No WebGL renderer.");
   await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return t.startsWith("webgl")?null:get.call(this,t,...args)}});
  }
  await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  let frames=0,sent=0;
  p.on('websocket',s=>{
    if(s.url()!=='ws://127.0.0.1:3194/play')return;
    s.on('framereceived',m=>{if(JSON.parse(m.payload).frameId)frames++});
    s.on('framesent',m=>{if(JSON.parse(m.payload).input?.seq)sent++});
  });
  p.on('pageerror',e=>console.error(e.message));
  await p.addInitScript(code=>{
    // Join as soon as the guest controls exist, before the first expensive GPU frame.
    const observer=new MutationObserver(()=>{
      const name=document.getElementById('name'),join=document.getElementById('join');
      if(!name||!join?.onclick)return;
      observer.disconnect();name.value='ThreeRunner';document.getElementById('code').value=code;join.click();
    });
    observer.observe(document,{subtree:true,childList:true});
    localStorage.setItem('vr-options',JSON.stringify({graphics:'performance',gentle:true}));
  },process.argv[2]);
  p.on('response',r=>{if(r.url().endsWith('/api/vault'))console.log("Local gateway",r.status())});
  await p.goto(origin+'/vault.html',{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForSelector('#controls:not([hidden])',{state:'attached',timeout:90000});console.log('Web room running');
  await p.waitForTimeout(3400);
  await p.keyboard.down('w');
  for(let k=0;k<7;k++){
    await p.keyboard.press('Space');await p.waitForTimeout(530);
  }
  await p.keyboard.up('w');
  if(process.argv[3])await p.screenshot({path:process.argv[3]});
  assert(frames>15&&sent>0,`frames=${frames} input packets=${sent}`);
  console.log('Web client passed',frames,sent);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
