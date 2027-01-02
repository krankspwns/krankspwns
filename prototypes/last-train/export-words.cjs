// Packs the web's Chinese wording into Native/Resources/TrainArt/words.txt: kind, English, Simplified, Traditional.
// node prototypes/last-train/export-words.cjs
const fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.join(__dirname,'../..'),got={};
for(const f of ['zh','zht'])vm.runInNewContext(fs.readFileSync(path.join(root,'public/last-train-i18n-'+f+'.js'),'utf8'),{window:{LT_I18N_REGISTER:(c,d)=>{got[c]=d;}},console});
const clean=s=>String(s).replace(/\n/g,'\\n').replace(/\t/g,' '),rows=[];
for(const [k,v] of Object.entries(got.zh.exact))rows.push(['=',k,v,got.zht.exact[k]??v].map(clean).join('\t'));
for(const [a,b] of got.zh.patterns)rows.push(['~',a,b,(got.zht.patterns.find(x=>x[0]===a)||[a,b])[1]].map(clean).join('\t'));
fs.writeFileSync(path.join(__dirname,'Native/Resources/TrainArt/words.txt'),rows.join('\n')+'\n');
console.log(rows.length,'rows');

// Wording only the Unity table uses, from words-unity.zh.txt. Traditional is mapped character by character from the
// pairs above, which share one length, so check new lines by eye.
const pairs={};
for(const r of rows.map(r=>r.split('\t')))if(r[2].length===r[3].length)[...r[2]].forEach((c,i)=>{const t=[...r[3]][i];(pairs[c]??={})[t]=(pairs[c][t]||0)+1;});
const map=Object.fromEntries(Object.entries(pairs).map(([c,v])=>[c,Object.entries(v).sort((a,b)=>b[1]-a[1])[0][0]]));
for(const [a,b] of ['尽盡','资資','访訪','迹跡','采採','骤驟','礼禮','烟煙','级級','码碼','赌賭','厅廳','挥揮','饰飾','锁鎖','积積','录錄','执執'].map(p=>[...p]))map[a]??=b;
const known=new Set(rows.map(r=>r.split('\t')[1])),extra=[];
for(const line of fs.readFileSync(path.join(__dirname,'words-unity.zh.txt'),'utf8').split('\n')){
  const [en,zh]=line.split('\t');if(!zh||known.has(en))continue;
  extra.push([/\{(N?\d|#)\}/.test(en)?'~':'=',en,zh,[...zh].map(c=>map[c]||c).join('')].join('\t'));
}
fs.writeFileSync(path.join(__dirname,'Native/Resources/TrainArt/words-unity.txt'),extra.join('\n')+'\n');
console.log(extra.length,'Unity rows');
