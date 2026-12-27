const {chromium}=require('playwright');
const fs=require('fs'),{execFileSync:run}=require('child_process');
const {change}=require('./lib/vault');
const room={hostId:'a',meId:'a',players:[{id:'a',name:'Benny',av:'fox'},{id:'b',name:'Pip',av:'panda'},{id:'c',name:'Ash',av:'koala'}],phase:'lobby'};
change(room,room.players[0],{action:'start'},Date.now()-30000);
const prepare=async seed=>{
 const start=seed.start+21000;
 let room,kind,clock=10000,prev,peak=0;
 window.resetScene=key=>{
  kind=key;room=structuredClone(seed);prev=0;
  room.tick=start;room.loot=[];room.chests=[];room.world.crates=[];room.world.pads=[];
  const [me,b,c]=room.players;
  const item=key==='hud'?'hammer':key;
  Object.assign(me,{x:-3,z:9,y:0,angle:Math.PI,hp:76,item,ammo:vaultSimulation.AMMO[item]||1,score:425,st:{kos:2},spare:'magnet',spareAmmo:1,bag:75});
  Object.assign(b,{x:-3,z:({spear:1,hammer:7.12,bubble:7.55,net:2.6,hud:3})[key]??-10,angle:0,score:340});
  Object.assign(c,{x:key==='net'?-1.45:3,z:key==='net'?2.6:-10,angle:0,score:500});
  if(key==='net')c.side=me.side;
  if(key==='magnet'||key==='hud'){
   room.loot=Array.from({length:12},(_,i)=>({x:-3+(1.5+i*.23)*Math.sin(i*.524),z:9+(1.5+i*.23)*Math.cos(i*.524),value:[10,25,50,75][i%4]}));
   if(key==='magnet')room.loot.push(...Array.from({length:7},(_,i)=>({x:-4.7+i*.56,z:3.9-i*.45,value:[25,50,75][i%3]})));
  }
  document.querySelector('#controls').style.visibility=key==='hud'?'':'hidden';
  for(const sel of ['header','#labels','#note','#banner','#grade','#veil','#threat','#blow']){
    const el=document.querySelector(sel);if(el)el.style.visibility=key==='hud'?'':'hidden';
  }
 };
 window.stepScene=t=>{
  const [p,b,c]=room.players;
  const at=start+t;
  const cast=kind==='hud'?[]:kind==='hammer'?[{op:'charge',at:start+320,face:Math.PI,seq:1},{op:'smash',at:start+1480,face:Math.PI,seq:2}]:[{op:'grab',at:start+420,face:Math.PI,seq:1}];
  const punch=kind==='bubble'?[{op:'punch',face:0,at:start+1120,seq:1},{op:'punch',face:0,at:start+2120,seq:2}]:[];
  const spread=kind==='net'&&t>1100;
  vaultSimulation.advance(room,{a:{at,face:Math.PI,x:0,z:(kind==='magnet'&&t>1050&&t<1980)||(kind==='hud'&&t>460&&t<1070)?-1:0,actions:cast},b:{at,face:0,x:spread?(t<2300?-1:1):0,z:spread?.32:0,actions:punch},c:{at,face:0,x:spread?(t<2370?.75:-1):0,z:spread?-.65:0}},at);
  window.direct=(eye,aim,camera)=>{
    if(kind==='hud')return;
    const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
    let x=-3,z=9,y=1,dist=3.1,high=1.48;
    if(kind==='hammer'){const u=ease((t-1380)/510);z-=.86+1.48*u;dist+=1.14+3*u;high+=.66}
    if(kind==='spear'){const u=ease((t-1320)/510);z-=.85+6.97*u;dist+=1.15+3.8*Math.sin(u*Math.PI);high+=.77}
    if(kind==='net'){const u=ease((t-250)/940);z-=.6+5.85*u;x+=u*.4;dist+=.48+3.78*u;high+=.49+3.4*u;y+=.3*u}
    if(kind==='magnet'){const u=ease((t-240)/610);z=p.z-.55;dist+=5.05*u;high+=5.2*u}
    if(kind==='bubble'){z-=.73;dist+=1.6;high+=.49}
    aim.set(x,y,z);eye.set(x+dist,high+y*.4,z-dist*.61);
    camera.fov=40;
  };
  window.clock=clock+=60;
  window.present(room,at,kind==='hud');
  if(t>=900&&room.world.nets?.[0]?.ids?.length)peak=room.world.nets[0].ids.length;
  return [b.hp,p.bag,p.shieldHits,p.popped||0,peak];
 };
 resetScene('hud');
};
async function main(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 try{
 const page=await browser.newPage({viewport:{width:800,height:450},reducedMotion:'no-preference'});
 page.on('pageerror',e=>console.log(e.message));page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,550))});
 await page.route('**/vault/world.js',r=>{
 let s=fs.readFileSync('public/vault/world.js','utf8').replace('requestAnimationFrame(draw);','').replace('const scale=quality(!level.tier)','const scale=1').replace('antialias:!limited&&!phone&&!(remembered<2)','preserveDrawingBuffer:true,antialias:false').replace('finally(()=>requestAnimationFrame(draw))','finally(()=>window.renderFrame=draw)').replace('camera.position.copy(eye);','window.direct(eye,aim,camera);camera.position.copy(eye);').replace('parent.userData.drawn=performance.now()','parent.userData.drawn=window.clock');
 return r.fulfill({contentType:'text/javascript',body:s});
 });
 await page.route('**/vault/play.js',r=>{
 let s=fs.readFileSync('public/vault/play.js','utf8').replace('const scene=at=>predict(room,path,actions,at,heading());','const scene=at=>room;').replace('const now=()=>Date.now()+clock;', 'const now=()=>window.filmTick;');
 s=s.slice(0,s.indexOf("addEventListener('platform-account-change'"))+
 `window.present=(data,at,overlay)=>{room=data;window.filmTick=at;view.chase=true;view.graphics='high';if(overlay){render();hud()}window.renderFrame(window.clock)};
 window.startFilm=()=>{setupVoice();world($('sky'),$('labels'),()=>({room,preview,now:window.filmTick,view}),effects.feel)};`;
 return r.fulfill({contentType:'text/javascript',body:s});
 });
 await page.goto('http://127.0.0.1:3377/vault.html');
 await page.evaluate(prepare,room);
 await page.evaluate(()=>startFilm());
 await page.waitForFunction(()=>!!window.renderFrame,null,{timeout:100000});
 await page.evaluate(()=>stepScene(0));
 await page.waitForFunction(()=>document.querySelectorAll('[data-loaded=yes]').length>=3,null,{timeout:90000});
 await page.waitForTimeout(1800);
 const list=[];
 fs.mkdirSync('clips',{recursive:true});
 for(const [key,n,label] of [['hud',34,'Landscape HUD'],['net',81,'Net launcher'],['hammer',44,'War hammer'],['spear',43,'Spear'],['magnet',46,'Magnet'],['bubble',50,'Bubble shield']]){
   await page.evaluate(k=>resetScene(k),key);
   let metrics;
   for(let i=-3;i<n;i++){
     metrics=await page.evaluate(i=>stepScene(Math.max(0,i)*60),i);
     if(i<0)continue;
     const file=key+i+'.jpg';
     if(key==='hud')await page.screenshot({type:'jpeg',quality:94,path:file});
     else fs.writeFileSync(file,Buffer.from(await page.evaluate(()=>document.querySelector('#sky').toDataURL('image/jpeg',.94).split(',')[1]),'base64'));
     if(i===({hud:4,net:37,hammer:22,spear:22,magnet:12,bubble:27})[key])fs.copyFileSync(file,'clips/'+key+'.jpg');
   }
   console.log('finished',key,metrics);
   const enc=args=>run('ffmpeg',['-loglevel','error','-y','-framerate','15','-i',key+'%d.jpg',...args]);
   enc(['-vf','scale=640:360','-c:v','libwebp_anim','-quality','74','-loop','0','clips/'+key+'.webp']);
   enc(['-vf',(key==='hud'?'':'drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='+label+':fontsize=19:x=26:y=397:fontcolor=white:box=1:boxcolor=0x111432@0.86:boxborderw=9,')+'format=yuv420p','-c:v','libx264','-preset','fast','-crf','20',key+'.mp4']);
   list.push('file '+key+'.mp4');
 }
 fs.writeFileSync('cut.txt',list.join('\n'));
 run('ffmpeg',['-loglevel','error','-f','concat','-safe','0','-i','cut.txt','-c','copy','-movflags','+faststart','clips/vault.mp4']);
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
