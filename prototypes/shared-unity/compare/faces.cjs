// every avatar, flat (lobby) and solid (table), same room in both versions: node faces.cjs <engine> <out> <name> avatar...
const U=require('./phone.cjs'),L=U.L,fs=require('fs');const [eng,dir,tag,...av]=process.argv.slice(2),out=dir+'/';fs.mkdirSync(out,{recursive:true});process.env.DPR='3';
(async()=>{let b;if(eng==='webkit')b=await require(require('node:path').resolve(__dirname,'../../..')+'/node_modules/@playwright/test').webkit.launch();else b=await U.open();
const log=[],B=process.env.UB,raw=L.api(B,'game'),A={...raw,post:async(s,a,x={})=>{const c=await raw.get(s);return raw.post(s,a,{round:c.round||0,match:c.match,version:c.version,...x});}};
const me=await A.enter('create','Ari','cat');const p=await U.page(b,'crown-clash/',{log,dpr:3});let seat;
p.on('response',async r=>{if(/api\/game/.test(r.url()))try{const j=await r.json(),k=j.tok||j.token,i=j.meId;if(k&&i)seat={code:me.code,pid:i,tok:k,token:k,id:i};}catch{}});
await U.ready(p);await p.waitForTimeout(5000);await p.raw(492,97,900);await p.keyboard.type(me.code,{delay:90});await p.keyboard.press('Enter');await p.waitForTimeout(900);
if(!(await A.get(me)).players.some(x=>x.name==='Player'))await p.at(598,184,2500);
const rest=[];for(let i=0;i<av.length;i++)rest.push(await A.enter('join',av[i].slice(0,10),'cat',me.code));
for(let i=0;i<av.length;i++)await A.post(rest[i],'avatar',{avatar:av[i]}).catch(e=>console.log(av[i],e.message));
const got=(await A.get(me)).players.map(x=>x.name+':'+x.avatar).join(' ');
const s0=fs.readFileSync(__dirname+'/attacks.cjs','utf8').match(/storage:\{[^}]*\}/)[0];
const q=await U.page(b,'reckoning.html',{dpr:3,storage:eval('({'+s0+'})').storage});await q.waitForTimeout(3500);
const snap=async n=>{await q.screenshot({path:`${out}${tag}-${n}-web.png`});await p.screenshot({path:`${out}${tag}-${n}-unity.png`});};
await snap('flat');
await A.post(me,'settings',{timer:0,predSec:10}).catch(()=>{});await A.post(me,'deal');
await Promise.all([me,seat,...rest].map(async s=>{const h=(await A.get(s)).hand;for(let z=0;z<7;z++)for(let r=0;r<5;r++)try{await A.post(s,'place',{card:h[z],slot:z});break;}catch{}for(let r=0;r<5;r++)try{await A.post(s,'ready',{ready:true});break;}catch{}}));
let c=await A.get(me);if(c.predWin)await A.clock(Math.max(0,c.predWin.until-c.now)+1700);await L.sleep(6500);await snap('solid');
console.log(tag,got,[...new Set(log)].slice(0,4));setTimeout(()=>process.exit(0),4000);await b.close();process.exit(0);})().catch(e=>{console.log('FAIL',e.stack.slice(0,500));process.exit(1);});
