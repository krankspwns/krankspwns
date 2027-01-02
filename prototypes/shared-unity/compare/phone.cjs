// drive the Unity browser page by tapping its canvas; coordinates are the 844x390 design's
const {chromium}=require(require('node:path').resolve(__dirname,'../../..')+'/node_modules/@playwright/test');
const L=require('./rooms.cjs');
exports.open=async()=>chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']});
exports.page=async(b,path,{w=844,h=390,storage={},dpr=+(process.env.DPR||2),log=[]}={})=>{
 const phone=w<1000,c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:phone,isMobile:phone,...(phone?{userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36'}:{})});
 await c.addInitScript(s=>{for(const[k,v]of Object.entries(s))localStorage.setItem(k,v);},storage);
 const p=await c.newPage();p.on('console',m=>{const t=m.text();if(m.type()==='error'||/Exception|NullRef/.test(t))if(!/getInternalformat|404/.test(t))log.push(t.slice(0,260));});p.on('pageerror',e=>log.push('PAGE '+e.message.slice(0,200)));
 await p.goto((process.env.UB||'http://127.0.0.1:4212')+'/'+path,{timeout:30000});
 p.at=async(x,y,ms=500)=>{const s=Math.min(w/844,h/390),X=w/2+(x-422)*s,Y=h/2+(y-195)*s;await p.mouse.move(X,Y);await p.waitForTimeout(60);await p.mouse.down();await p.waitForTimeout(90);await p.mouse.up();await p.waitForTimeout(ms);};
 p.raw=async(x,y,ms=500)=>{await p.mouse.move(x,y);await p.waitForTimeout(60);await p.mouse.down();await p.waitForTimeout(90);await p.mouse.up();await p.waitForTimeout(ms);};
 return p;};
exports.ready=async(p,ms=40000)=>{await p.waitForFunction(()=>{const c=document.querySelector('canvas');const l=document.querySelector('#loading,#unity-loading-bar,.loading');return c&&c.width>400&&(!l||getComputedStyle(l).display==='none'||!l.offsetParent)},{timeout:ms}).catch(()=>{});await p.waitForTimeout(6000);};
exports.L=L;
