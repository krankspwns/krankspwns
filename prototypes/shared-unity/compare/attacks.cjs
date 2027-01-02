// Same player, same cards, both versions. node attacks.cjs <engine> <out> style:tier... (UB = rigged server)
const U=require('./phone.cjs'),L=U.L,fs=require('fs');const [eng,dir,...jobs]=process.argv.slice(2),out=dir+'/';fs.mkdirSync(out,{recursive:true});process.env.DPR='2';
const ST=['dragon','eagle','thunder','comet','meteors','shark','ninja','blackhole','fist','ice','cannon','ufo','katana','kitsune','wolf','cards','kraken','swords'];
(async()=>{let b;if(eng==='webkit'){const pw=require(require('node:path').resolve(__dirname,'../../..')+'/node_modules/@playwright/test');b=await pw.webkit.launch();
  const nc=b.newContext.bind(b);b.newContext=o=>nc({...o,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'});}else b=await U.open();
const log=[],wl=[],B=process.env.UB,raw=L.api(B,'game'),A={...raw,post:async(s,a,x={})=>{const c=await raw.get(s);return raw.post(s,a,{round:c.round||0,match:c.match,version:c.version,...x});}};
const me=await A.enter('create','Ari','cat');
const p=await U.page(b,'crown-clash/',{log});let seat;p.on('response',async r=>{if(/api\/game/.test(r.url()))try{const j=await r.json();const y=j;const k=y.tok||y.token,i=j.meId||y.pid;if(k&&i)seat={code:me.code,pid:i,tok:k};else if(!seat)globalThis.dbg=r.request().postData()+' => '+JSON.stringify(j).slice(0,300);}catch(e){globalThis.dbg=String(e)}});
await U.ready(p);await p.waitForTimeout(5000);await p.raw(492,97,900);await p.keyboard.type(me.code,{delay:90});await p.keyboard.press('Enter');await p.waitForTimeout(900);
if(!(await A.get(me)).players.some(x=>x.name==='Player'))await p.at(598,184,2500);if(!seat){await p.screenshot({path:out+'noseat.jpg',type:'jpeg'});throw Error('no seat '+globalThis.dbg);}
const rest=[];for(const[n,a]of[['Bo','fox'],['Cy','owl'],['Dee','panda']])rest.push(await A.enter('join',n,a,me.code));const all=[me,seat,...rest];
const q=await U.page(b,'reckoning.html',{log:wl,storage:{sct:JSON.stringify(seat),'sct-name':'Player','sct-av':'cat'}});await q.waitForTimeout(1500);
await A.post(me,'settings',{timer:0,predSec:10}).catch(()=>{});
for(const job of jobs){const[style,tier]=job.split(':'),t=+tier,i=ST.indexOf(style);
 // seat 1 (us) watches from a losing or winning hand; the last seat always loses row 1's low card
 const cards=[...['AS','AH','AD'].slice(0,t),...['9S','9H','9C','9D'].slice(0,4-t),'3C'];
 await fetch(B+'/__rig',{method:'POST',body:JSON.stringify({code:me.code,cards,round:((i-1+18)*11%18)||18})});
 await A.post(me,'deal');await Promise.all(all.map(async(s,k)=>{const h=(await A.get(s)).hand,o=[cards[k],...h.filter((c,z)=>z!==h.indexOf(cards[k]))];for(let z=0;z<7;z++)for(let r=0;r<5;r++)try{await A.post(s,'place',{card:o[z],slot:z});break;}catch(e){await L.sleep(40);}for(let r=0;r<5;r++)try{await A.post(s,'ready',{ready:true});break;}catch(e){await L.sleep(60);}}));
 let c=await A.get(me);if(c.predWin)await A.clock(Math.max(0,c.predWin.until-c.now)+1700);await L.sleep(2600);
 await A.post(me,'flipRowAll',{row:0,up:true}).catch(e=>console.log('flip',e.message));c=await A.get(me);const res=c.rowResults?.[0],got=ST[(c.round*5+res.losers.length)%18];if(got!==style)console.log('wanted',style,'got',got);
 const t0=Date.now(),run=async(pg,k)=>{while(Date.now()-t0<11500){const t=Date.now()-t0;if(t<4000){await L.sleep(100);continue}await pg.screenshot({path:`${out}${got}${t&&tier}-${k}-${String(t).padStart(5,'0')}.jpg`,type:'jpeg',quality:93});}};
 await Promise.all([run(q,'web'),run(p,'unity')]);await L.sleep(400);}
console.log(eng,'done',jobs.length,'unity',[...new Set(log)].slice(0,6),'web',[...new Set(wl)].slice(0,3));setTimeout(()=>process.exit(0),4000);await b.close();process.exit(0);})().catch(e=>{console.log('FAIL',e.stack.slice(0,500));process.exit(1)});
