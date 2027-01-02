// Packs the web table's Chinese wording into Native/Resources/Crown/words.txt: kind, English, Simplified, Traditional.
// node prototypes/crown-clash/export-words.cjs
const fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../../src/i18n.js'),'utf8');
const end=src.indexOf('\n};',src.indexOf('const I18N'));
const I=vm.runInNewContext(src.slice(src.indexOf('{',src.indexOf('const I18N')),end+2).replace(/^/,'(')+')',{});
const clean=s=>String(s).replace(/\n/g,'\\n').replace(/\t/g,' '),rows=[],seen=new Set();
const add=(k,a,b,c)=>{[a,b,c]=[a,b,c].map(clean);if(seen.has(a)||!/[A-Za-z]{2}/.test(a.replace(/\{\d\}/g,'')))return;seen.add(a);rows.push([k,a,b,c].join('\t'));};
for(const k of Object.keys(I.en)){
  const e=I.en[k],z=I.zh[k]??e,t=I.zht[k]??z;
  if(typeof e==='string'){add('=',e,z,t);continue;}
  if(typeof e!=='function')continue;
  // Every value in the sentence becomes a numbered gap. Once more with n = 1, for the singular.
  for(const one of [true,false]){
    const order=[],v=new Proxy({},{get:(_,p)=>{if(typeof p!=='string')return undefined;if(one&&p==='n')return 1;if(!order.includes(p))order.push(p);return '{'+order.indexOf(p)+'}';}});
    try{const a=e(v),b=typeof z==='function'?z(v):z,c=typeof t==='function'?t(v):t;if([a,b,c].some(x=>typeof x!=='string'||/undefined|NaN/.test(x)))continue;add(/\{\d\}/.test(a)?'~':'=',a,b,c);}catch{}
  }
}
// Wording only the Unity table uses, from words-unity.zh.txt: English, Simplified, Traditional.
let extra=0;
for(const line of fs.readFileSync(path.join(__dirname,'words-unity.zh.txt'),'utf8').split('\n')){const [a,b,c]=line.split('\t');if(!c)continue;const n=rows.length;add(/\{\d\}/.test(a)?'~':'=',a,b,c);extra+=rows.length-n;}
fs.writeFileSync(path.join(__dirname,'Native/Resources/Crown/words.txt'),rows.join('\n')+'\n');
console.log(rows.length,'rows,',extra,'for Unity only');
