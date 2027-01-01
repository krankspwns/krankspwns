// Runs the legacy animated table functions from src/arena.js on the rows that
// Tests/ArenaChecks.cs streams, and compares every plan, layout and label.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {evaluateRow}=require('../../../api/game');
const root=path.resolve(__dirname,'../../..');
const read=f=>{
  const file=path.join(root,f);
  return fs.existsSync(file)?fs.readFileSync(file,'utf8'):
    require('node:child_process').execFileSync('git',['show','HEAD:'+f],{cwd:__dirname,encoding:'utf8'});
};
const arena=read('src/arena.js'),showdown=read('src/showdown.js'),stage=read('src/stage.js'),state=read('src/state.js'),i18n=read('src/i18n.js');
// A top-level function's whole source, up to its closing brace in column 0.
function fn(src,name){
  const at=src.indexOf('\nfunction '+name+'(');
  assert(at>=0,'missing '+name);
  const end=src.indexOf('\n}',at);
  return src.slice(at+1,end+2);
}
function line(src,start){
  src='\n'+src;const at=src.indexOf('\n'+start);
  assert(at>=0,'missing '+start);
  return src.slice(at+1,src.indexOf('\n',at+1));
}
// Seat geometry lives inside tableScene: these exact statements must still be there.
const verbatim=[
  'const others = meI >= 0 ? [...active.slice(meI + 1), ...active.slice(0, meI)] : active;',
  'const L = arLayout(Math.max(1, others.length), row, W, land);',
  'const tierLists = L.tiers === 1 ? [others] : [others.slice(0, L.backN), others.slice(L.backN)];',
  'const back = ti < all.length - 1, cw = Math.max(18, Math.floor(L.cw * (back ? 0.92 : 1)));',
  'const m = list.length, x = m > 1 ? (i - (m - 1) / 2) / ((m - 1) / 2) : 0;',
  'const cuff = AR_CUFFS[(++seatIdx) % AR_CUFFS.length];',
  'seatVec[p.id] = { dx: Math.round(x * 110), dy: back ? -78 : -54, rot: Math.round(x * 12) };',
  'const lift = (1 - x * x) * (land ? 8 : back ? 12 : 24);',
  'const tilt = x * (land ? 3 : back ? 5 : 8);',
  'const cwH = land ? Math.floor(Math.min([72, 72, 62, 54][row], arUsableHeight() * (c.dock ? 0.145 : 0.19), (W * (c.dock ? .32 : .42) - (k - 1) * 10) / k))',
  ': Math.floor(Math.min([106, 106, 88, 76][row], (W - 52 - (k - 1) * 10) / k * 0.9));',
  'if (last && last.v === s.pot) return;',
  'if (last) last.b = s.t;',
  'spans.push({ v: s.pot, a: s.t, b: Infinity });',
  'const tStart = plan.at[pid] + AR_FLIP * 0.25;',
  'const tEnd = nextPid !== undefined ? plan.at[nextPid] + AR_FLIP * 0.18 : plan.end + 100;',
  'const inDanger = step && step.los.includes(pid);',
];
for(const s of verbatim)assert(arena.includes(s),'src/arena.js changed: '+s);
const ctx={Math,Date,Set,Object,Infinity,console,
  ROWS:JSON.parse(line(state,'const ROWS = ').match(/\[[^\]]*\]/)[0]),
  HAND_RANK:JSON.parse(line(stage,'const HAND_RANK = ').match(/\[[^\]]*\]/)[0].replace(/'/g,'"')),
  window:{innerHeight:390},results:[],sounds:[],
  t:(key,v)=>({key,n:v&&v.n}),
  el:(tag,attrs,...kids)=>({tag,attrs,kids}),
  SND:{play:name=>ctx.sounds.push(name)},
};
ctx.revealedResults=()=>ctx.results;
vm.createContext(ctx);
vm.runInContext([
  line(arena,'const AR_FLIP = '),line(arena,'const HAND_PENALTY_V = '),line(arena,'const arStart = '),line(arena,'const arUp = '),
  arena.slice(arena.indexOf('\nconst AR_CUFFS = ')+1,arena.indexOf('];',arena.indexOf('\nconst AR_CUFFS = '))+2),
  fn(showdown,'strengthOf'),fn(arena,'arLosers'),fn(arena,'arPot'),fn(arena,'arSeeded'),fn(arena,'planReveal'),
  fn(arena,'arDangerSpans'),fn(arena,'arValue'),fn(arena,'arLayout'),fn(arena,'arRowPips'),
  fn(arena,'arSounds').replace('function arSounds','function arSoundsRaw'),
  // the seat arcs and the centre felt, assembled from the statements checked above
  `function seats(active, me, row, W, land, ih) {
     window.innerHeight = ih;
     const meI = active.findIndex((p) => p.id === me), k = ROWS[row], c = { dock: true }, arUsableHeight = () => ih;
     ${verbatim[0]} ${verbatim[1]} ${verbatim[2]}
     let seatIdx = 0; const seatVec = {}, out = [];
     tierLists.filter((x) => x.length).forEach((list, ti, all) => {
       ${verbatim[3]}
       list.forEach((p, i) => {
         ${verbatim[4]}
         ${verbatim[5].replace('AR_CUFFS[','const cuffIdx = (').replace(' % AR_CUFFS.length];',' % AR_CUFFS.length);').replace('const cuff = ','')}
         ${verbatim[6]} ${verbatim[7]} ${verbatim[8]}
         out.push({ id: p.id, back, x, ...seatVec[p.id], lift, tilt, cuff: cuffIdx, cw });
       });
     });
     ${verbatim[9]}
     ${verbatim[10]}
     const classic = (() => { const land = false; return ${verbatim[9].replace('const cwH = ','').replace('c.dock','false').replace('c.dock','false')}
       ${verbatim[10]} })();
     return { seats: out, hand: cwH, classic };
   }
   function potSpans(plan) {
     const spans = [];
     plan.steps.forEach((s) => {
       if (s.pot == null) return;
       const last = spans[spans.length - 1];
       ${verbatim[11]}
       ${verbatim[12]}
       ${verbatim[13]}
     });
     return spans;
   }
   function spots(plan) {
     const out = [];
     plan.order.forEach((pid, idx) => {
       ${verbatim[14]}
       const nextPid = plan.order[idx + 1];
       ${verbatim[15]}
       const step = plan.steps.find((s) => s.pid === pid);
       ${verbatim[16]}
       out.push([pid, tStart, tEnd, idx === 0, !!inDanger]);
     });
     return out;
   }
   function arSounds(plan) {
     const list = [];
     const arTimeout = (f, ms) => { const before = sounds.length; f(); list.push([ms, sounds[before]]); };
     ${fn(arena,'arSounds').replace(/^function arSounds\(plan, lag\) \{/,'const lag = 0;').replace(/\}$/,'')}
     return list;
   }`,
].join('\n').replace(/^const /gm,'var '),ctx);
const J=x=>x===undefined||x===null?x:JSON.parse(JSON.stringify(x,(k,v)=>v===Infinity?'Infinity':v),(k,v)=>v==='Infinity'?Infinity:v);
const close=(a,b,msg)=>assert(Math.abs(a-b)<1e-6,msg+': '+a+' vs '+b);
const seen={plan:0,layout:0,seats:0,pips:0,words:0,ties:0,jokers:0,early:0};
function plan(t){
  const players=t.hands.map((cards,i)=>({id:t.ids[i],name:'p'+i,cards}));
  const r=evaluateRow(t.row,players);
  r.penalty=Math.ceil(r.penalty*t.mult);   // as the room stores it (api/game.js)
  if(r.tie)r.penalty=0;
  assert.deepEqual(t.res.losers,r.losers);assert.equal(t.res.penalty,r.penalty);assert.equal(t.res.tie,r.tie);
  r.entries.forEach((e,i)=>{
    const c=t.res.entries[i];
    assert.equal(c.id,e.id);assert.deepEqual(c.effective,e.as||e.cards);assert.equal(c.joker,!!e.as);
    if(t.row<2)assert.equal(c.val,e.val);
    if(t.row===2){assert.equal(c.total,e.total);assert.equal(c.bust,e.bust);}
    if(t.row===3)assert.equal(c.hand,e.hand);
  });
  const k=ctx.ROWS[t.row],start=ctx.arStart(t.row);
  const prev={players:t.ids.map(id=>({id,board:Array.from({length:7},(_,j)=>({c:'AS',up:t.wasUp.includes(id)&&j>=start&&j<start+k}))}))};
  const p=J(ctx.planReveal(r,{code:t.code,round:t.round,settings:{mult:t.mult}},prev,0));
  assert.deepEqual(t.order,p.order,'order');
  assert.deepEqual(Object.keys(t.at).sort(),Object.keys(p.at).map(String).sort());
  for(const id in p.at)close(t.at[id],p.at[id],'at');
  close(t.end,p.end,'end');
  assert.equal(t.steps.length,p.steps.length);
  p.steps.forEach((s,i)=>{
    const c=t.steps[i];close(c.t,s.t,'step t');assert.deepEqual(c.los,s.los);assert.deepEqual(c.pot,s.pot);
    assert.equal(c.pid,s.pid===undefined?null:s.pid);
  });
  for(const id of t.ids){
    const d=J(ctx.arDangerSpans(p,id));
    assert.equal(t.danger[id].length,d.length);d.forEach(([a,b],i)=>{close(t.danger[id][i][0],a,'danger a');close(t.danger[id][i][1],b,'danger b');});
    const v=J(ctx.arValue(r,id)),c=t.values[id];
    if(!v){assert.equal(c,null);continue;}
    assert.equal(c.cls,v.cls);
    if(typeof v.txt==='string'){assert.equal(c.key,'');assert.equal(c.text,v.txt);}
    else{assert.equal(c.key,v.txt.key);if(v.txt.key==='arBust')assert.equal(c.n,v.txt.n);}
  }
  const snd=J(ctx.arSounds(p));
  assert.equal(t.sounds.length,snd.length);
  snd.forEach(([ms,name],i)=>{close(t.sounds[i][0],ms,'sound');assert.equal(t.sounds[i][1],name);});
  const sp=J(ctx.potSpans(p));
  assert.equal(t.spans.length,sp.length);
  sp.forEach((s,i)=>{assert.deepEqual(t.spans[i][0],s.v);close(t.spans[i][1],s.a,'span a');assert.equal(t.spans[i][2]===null,s.b===Infinity);if(s.b!==Infinity)close(t.spans[i][2],s.b,'span b');});
  const so=J(ctx.spots(p));
  assert.equal(t.spots.length,so.length);
  so.forEach((s,i)=>{assert.equal(t.spots[i][0],s[0]);close(t.spots[i][1],s[1],'spot start');close(t.spots[i][2],s[2],'spot end');assert.equal(t.spots[i][3],s[3]);assert.equal(t.spots[i][4],s[4]);});
  if(r.tie)seen.ties++;
  if(t.wasUp.length)seen.early++;
  if(r.entries.some(e=>e.as))seen.jokers++;
  seen.plan++;
}
module.exports=t=>{
  if(t.arena==='plan')return plan(t);
  if(t.arena==='layout'){
    ctx.window.innerHeight=t.ih;
    const L=J(ctx.arLayout(t.n,t.row,t.W,t.land));
    assert.equal(t.L.tiers,L.tiers);assert.equal(t.L.frontN,L.frontN);assert.equal(t.L.backN,L.backN);
    close(t.L.sw,L.sw,'sw');assert.equal(t.L.cw,L.cw);assert.equal(t.L.overlap,L.overlap);
    return seen.layout++;
  }
  if(t.arena==='seats'){
    const s=J(ctx.seats(t.active.map(id=>({id})),t.me,t.row,t.W,t.land,t.ih));
    assert.equal(t.seats.length,s.seats.length);
    s.seats.forEach((q,i)=>{
      const c=t.seats[i];
      for(const key of ['id','back','dx','dy','rot','cuff','cw'])assert.equal(c[key],q[key],key);
      for(const key of ['x','lift','tilt'])close(c[key],q[key],key);
    });
    assert.equal(t.hand,s.hand);assert.equal(t.classic,s.classic);
    return seen.seats++;
  }
  if(t.arena==='pips'){
    ctx.results=t.results.filter(Boolean);
    const node=J(ctx.arRowPips({id:t.pid},t.cur));
    assert.deepEqual(t.pips,node.kids.map(k=>k.attrs.class.replace('arpip','').trim()));
    return seen.pips++;
  }
  if(t.arena==='words'){
    const plain=Array.from(i18n.matchAll(new RegExp('[{ ,]'+t.key+": '([^']*)'",'g')),m=>m[1]);
    const tpl=Array.from(i18n.matchAll(new RegExp('[{ ,]'+t.key+': \\(v\\) => `([^`]*)`','g')),m=>m[1].replace(/\$\{v\.(\w+)\}/g,'{$1}'));
    const names=plain.length?plain:tpl;
    assert.equal(names.length,3,t.key);assert.deepEqual(t.names,names,t.key);
    return seen.words++;
  }
  throw new Error('unknown arena line '+t.arena);
};
module.exports.done=()=>{
  assert.equal(seen.plan,900);assert.equal(seen.layout,1056);assert.equal(seen.seats,96);assert.equal(seen.pips,60);
  assert(seen.words===37&&seen.ties>20&&seen.early>100&&seen.jokers>5);
  console.log({arena:seen});
};
