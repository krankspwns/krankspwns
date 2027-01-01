const assert=require('node:assert/strict');
const {evaluateRow}=require('../../../api/game');
const {quality}=require('../../../lib/crown-clash-bot');
const styles='dragon eagle thunder comet meteors shark ninja blackhole fist ice cannon ufo katana kitsune wolf cards kraken swords'.split(' ');
const marks='burnt claws zap crater cracked bitten sliced warp smashed frozen hole beam katana foxfire wolfclaw cardcut inked impaled'.split(' ');
const seen=new Set(),titles=new Set();
const arena=require('./arena.cjs');
const social=require('./social.cjs');
const source=require('node:path').resolve(__dirname,'../../../src/i18n.js');
const copy=require('node:fs').existsSync(source)?require('node:fs').readFileSync(source,'utf8'):
 require('node:child_process').execFileSync('git',['show','HEAD:src/i18n.js'],{cwd:__dirname,encoding:'utf8'});
function attack(t,n,round){
 const index=(round*5+t.row*3+n)%styles.length;
 assert.equal(t.style,n?styles[index]:null);
 assert.equal(t.mark,n?marks[index]:null);
 if(n)seen.add(t.style);
}
let rows=0,bots=0,jokers=0;
require('node:readline').createInterface({input:process.stdin}).on('line',s=>{
 const t=JSON.parse(s);
 if(t.arena)return arena(t);
 if(t.social)return social.line(t);
 if(t.key){
   assert(styles.includes(t.key)&&[1,2,3].includes(t.level));
   const key='atkT'+t.level+'_'+t.key;
   const names=Array.from(copy.matchAll(new RegExp(key+": '([^']+)'","g")),m=>m[1]);
   assert.equal(names.length,3);assert.deepEqual(t.names,names);
   titles.add(key);return;
 }
 if(t.showdown){
   attack(t,t.hits.length,t.round);
   assert.equal(t.tier,Math.min(3,t.champions.length));
   return;
 }
 if(t.sessionCase)return require("./session.cjs")(t);
 if(t.soundCase)return require("./sound.cjs")(t);
 if(t.hand){assert(Math.abs(t.quality-quality(t.hand))<1e-9);bots++;return;}
 const r=evaluateRow(t.row,t.hands.map((cards,id)=>({cards,id})));
 assert.deepEqual(t.losers,r.losers);attack(t,r.losers.length,1);
 const order=["none","pair","straight","flush","triple","sflush","royal"];
 const strength=r.entries.map(e=>[e.val,-e.val,e.bust?-100-e.total:e.total,order.indexOf(e.hand)][t.row]);
 const champs=r.entries.filter(e=>strength[e.id]===Math.max(...strength)).map(e=>e.id);
 assert.deepEqual(t.champions,champs);assert.equal(t.Tier,Math.min(3,champs.length));
 assert.equal(t.penalty,r.penalty);
 assert.deepEqual(t.effective,r.entries.map(e=>e.as||e.cards));
 if(t.hands.flat().includes('JK'))jokers++;
 rows++;
}).on('close',()=>{
 assert.equal(rows,2360);assert.equal(bots,500);assert(jokers>0);
 arena.done();
 assert.equal(titles.size,54);assert.equal(seen.size,18);console.log({rows,bots,jokers,styles:seen.size,names:titles.size*3,...social.done()});
 require('./sound.cjs').done().catch(e=>{console.error(e);process.exit(1);});
});
