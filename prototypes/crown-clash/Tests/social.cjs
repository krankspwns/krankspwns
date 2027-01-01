// Replays the {"social":...} lines of Tests/SocialChecks.cs against the legacy
// web sources: lib/catalog.js, src/social.js, src/gifts.js, src/avatars.js,
// src/styles.css, src/i18n.js and api/game.js (cleanName and case 'flip').
// Functions are cut out of the real files and run with stubs, so the checks
// follow the legacy code rather than a copy of it.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
function slice(src,begin,end){
  const a=src.indexOf(begin),b=src.indexOf(end,a+begin.length);
  assert.ok(a>=0&&b>a,'missing '+begin);
  return src.slice(a,b);
}
const catalog=require(path.join(root,'lib/catalog.js'));
const {cleanName}=require(path.join(root,'api/game.js'));
const socialJs=read('src/social.js'),giftsJs=read('src/gifts.js'),avatarsJs=read('src/avatars.js'),styles=read('src/styles.css'),gameJs=read('api/game.js');
const I18N=new Function(read('src/i18n.js').split('\nlet lang')[0]+';return I18N;')();
const EMOTE_ART=new Function(slice(socialJs,'const FACE','const EMOTE_KEYS')+';return EMOTE_ART;')();
const GIFT_ART=new Function(slice(avatarsJs,'const GIFT_ART','const GIFT_KEYS')+';return GIFT_ART;')();
const GIFT_MS=new Function(slice(giftsJs,'const GIFT_MS','let giftQ')+';return GIFT_MS;')();
const hex=s=>parseInt(s.replace('#',''),16);
const count={};
const seen=k=>{count[k]=(count[k]||0)+1;};
const near=(a,b,eps,what)=>assert.ok(Math.abs(a-b)<=eps,`${what}: ${a} vs ${b}`);

// ---- CSS keyframes and timing functions ----
function bezier(x1,y1,x2,y2){
  return (t)=>{
    if(t<=0)return 0;if(t>=1)return 1;
    const X=u=>((1-3*x2+3*x1)*u+(3*x2-6*x1))*u*u+3*x1*u,Y=u=>((1-3*y2+3*y1)*u+(3*y2-6*y1))*u*u+3*y1*u;
    let lo=0,hi=1,u=t;for(let i=0;i<60;i++){const v=X(u);if(v<t)lo=u;else hi=u;u=(lo+hi)/2;}
    return Y(u);
  };
}
const EASE={'ease-out':bezier(0,0,.58,1),'ease-in-out':bezier(.42,0,.58,1)};
function keyframes(name){
  const body=slice(styles,'@keyframes '+name+' {','} }')+'}';
  const frames=[];
  for(const m of body.matchAll(/(\d+)% \{([^}]*)\}/g)){
    const css=m[2],f={at:+m[1]/100};
    const op=/opacity: ([\d.]+)/.exec(css);if(op)f.opacity=+op[1];
    const tf=/transform: ([^;]+);/.exec(css);
    if(tf){
      f.x=0;f.y=0;f.scale=1;f.rotate=0;
      const tr=/translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(tf[1]),ty=/translateY\((-?[\d.]+)px\)/.exec(tf[1]),sc=/scale\(([\d.]+)\)/.exec(tf[1]),ro=/rotate\((-?[\d.]+)deg\)/.exec(tf[1]);
      if(tr){f.x=+tr[1];f.y=+tr[2];}if(ty)f.y=+ty[1];if(sc)f.scale=+sc[1];if(ro)f.rotate=+ro[1];
    }
    const bl=/blur\(([\d.]+)px\)/.exec(css);if(bl)f.blur=+bl[1];else if(/filter: none/.test(css))f.blur=0;
    const e=/animation-timing-function: ([^;]+);/.exec(css);if(e)f.ease=e[1].trim();
    frames.push(f);
  }
  return frames;
}
function fill(frames,key,dflt){   // properties missing from a keyframe interpolate between the neighbours that set them
  return frames.map((f,i)=>{
    if(f[key]!==undefined)return f[key];
    // a keyframe list without the property at 0% or 100% uses the element's own value there
    const prev=frames.slice(0,i).reverse().find(g=>g[key]!==undefined)||{at:0,[key]:dflt},next=frames.slice(i+1).find(g=>g[key]!==undefined)||{at:1,[key]:dflt};
    if(prev.at===next.at)return dflt;
    return prev[key]+(next[key]-prev[key])*(f.at-prev.at)/(next.at-prev.at);
  });
}
function checkFrames(cs,name,anim){
  const frames=keyframes(name);
  assert.deepEqual(cs.at,frames.map(f=>f.at),name+' offsets');
  for(const k of ['x','y','scale','rotate'])cs[k].forEach((v,i)=>near(v,frames[i][k],1e-6,name+' '+k));
  fill(frames,'opacity',1).forEach((v,i)=>near(cs.opacity[i],v,1e-6,name+' opacity'));
  // the blur has keyframes of its own: where it is set, plus the element's own (none) at 0% and 100%
  const blurs=frames.filter(f=>f.blur!==undefined);
  if(blurs[0].at>0)blurs.unshift({at:0,blur:0});if(blurs.at(-1).at<1)blurs.push({at:1,blur:0});
  assert.deepEqual(cs.blurAt,blurs.map(f=>f.at),name+' blur offsets');cs.blur.forEach((v,i)=>near(v,blurs[i].blur,1e-6,name+' blur'));
  assert.ok(blurs.every(f=>!f.ease),name+' blur easing is the animation default');
  const names={0:'ease-out',1:'ease-in-out',2:'cubic-bezier(.2,1.5,.4,1)'};
  cs.ease.forEach((e,i)=>assert.equal(names[e],frames[i].ease||anim,name+' easing '+i));
  return frames;
}
let laneCss,seatCss;
function pose(cs,ms){
  const k=Math.max(0,Math.min(1,ms/2700));let s=0;while(s<cs.at.length-2&&k>cs.at[s+1])s++;
  const local=(k-cs.at[s])/(cs.at[s+1]-cs.at[s]);
  const fn=cs.ease[s]===2?bezier(.2,1.5,.4,1):cs.ease[s]===1?EASE['ease-in-out']:EASE['ease-out'],e=fn(local);
  const L=a=>a[s]+(a[s+1]-a[s])*e;
  let b=0;while(b<cs.blurAt.length-2&&k>cs.blurAt[b+1])b++;
  const blur=cs.blur[b]+(cs.blur[b+1]-cs.blur[b])*EASE['ease-out']((k-cs.blurAt[b])/(cs.blurAt[b+1]-cs.blurAt[b]));
  return {x:L(cs.x),y:L(cs.y),scale:L(cs.scale),rotate:L(cs.rotate),opacity:Math.max(0,Math.min(1,L(cs.opacity))),blur};
}

// ---- pieces of src/gifts.js run as they are ----
const flightSrc={
  dur:/dur = (Math\.round\(Math\.min\(760, Math\.max\(440, dist \* 0\.9\)\)\))/.exec(giftsJs)[1],
  arc:/const arc = (-Math\.min\(110, dist \* 0\.3, Math\.max\(0, \(y0 \+ y1\) \/ 2 - 24\)\))/.exec(giftsJs)[1],
  ease:/e = (k < \.5 \? 2 \* k \* k : 1 - Math\.pow\(-2 \* k \+ 2, 2\) \/ 2)/.exec(giftsJs)[1],
  pos:/const x = (x0 \+ \(x1 - x0\) \* e), y = (y0 \+ \(y1 - y0\) \* e \+ arc \* 4 \* e \* \(1 - e\))/.exec(giftsJs),
  scale:/scale\(\$\{(\(0\.55 \+ 0\.55 \* Math\.sin\(Math\.PI \* Math\.min\(1, k \* 1\.1\)\)\)\.toFixed\(2\))\}\)/.exec(giftsJs)[1],
  rot:/rotate\(\$\{(\(k \* 380\)\.toFixed\(0\))\}deg\)/.exec(giftsJs)[1],
};
const flight=new Function('x0','y0','x1','y1','k',`const dist=Math.hypot(x1-x0,y1-y0),dur=${flightSrc.dur},arc=${flightSrc.arc},e=${flightSrc.ease};
  const x=${flightSrc.pos[1]},y=${flightSrc.pos[2]};return {dur,arc,x,y,scale:+${flightSrc.scale},rot:+${flightSrc.rot}};`);
function impactSpec(){   // the mini impact of each effect kind, read from playGiftMini
  const body=slice(giftsJs,'const impact = () => {','const proj = giftEl');
  const spec={};
  for(const kind of ['splat','petals','confetti','boom','rocket','fireworks','splash','kiss','ghost','zap','disco','cash']){
    const m=new RegExp(`kind === '${kind}'\\) (.*)`).exec(body);assert.ok(m,kind);
    const line=m[1].split(/\n/)[0];
    const sprays=[...line.matchAll(/spray\((\d+)(?:, \{([^}]*)\})?\)/g)].map(s=>({n:+s[1],cols:s[2]&&/cols: \[([^\]]*)\]/.exec(s[2])?/cols: \[([^\]]*)\]/.exec(s[2])[1]:null}));
    const rings=[...line.matchAll(/ring\('(#\w+)', (\d+), (\d+)\)/g)].map(r=>[expand(r[1]),+r[2],+r[3]]);
    const blobs=[...line.matchAll(/blob\(([^)]*)\)/g)].map(b=>b[1]);
    spec[kind]={sprays,rings,blobs};
  }
  return spec;
}
function expand(c){const h=c.replace('#','');return parseInt(h.length===3?h.split('').map(x=>x+x).join(''):h,16);}
function runQueue(sc){   // queueGift and runGiftQ from src/gifts.js with a fake clock
  let now=0;const timers=[],plays=[],banners=[];
  const setTimeout=(fn,ms)=>timers.push({at:now+ms,fn,seq:timers.length});
  const players=['me','ann','bo','cy'];
  const ctx={
    st:{code:'R',meId:'me',players:players.map(id=>({id}))},GIFT_MS,setTimeout,
    giftBanner:g=>banners.push({n:g.n,at:now}),
    playGift:g=>plays.push({n:g.n,show:'Full',to:g.to,at:now}),
    playGiftMini:(g,onImpact)=>{
      if(g.volley){plays.push({n:g.n,show:'Volley',to:g.to,at:now});return 0;}
      if(onImpact){const lead=sc.leads[g.to];if(!lead)return undefined;plays.push({n:g.n,show:'Lead',to:g.to,at:now});setTimeout(onImpact,lead);return lead;}
      plays.push({n:g.n,show:'Mini',to:g.to,at:now});return 900;
    },
  };
  vm.createContext(ctx);
  vm.runInContext(slice(giftsJs,'let giftQ','// a throw at somebody else')+slice(giftsJs,'const giftIsMini','function giftAnchor')+';this.queueGift=queueGift;',ctx);
  const drain=(until)=>{for(;;){timers.sort((a,b)=>a.at-b.at||a.seq-b.seq);const t=timers[0];if(!t||t.at>until)break;timers.shift();now=t.at;t.fn();}now=until;};
  for(const a of sc.arrivals){drain(a.at);ctx.queueGift({from:a.from,to:a.to,item:a.item,n:a.n,at:a.at});}
  drain(sc.arrivals.at(-1).at+60000);
  return {plays,banners};
}
function runFeed(polls){   // handleEmotes and handleGifts from src/social.js and src/gifts.js
  const shownE=[],shownG=[];
  const ctx={clock:0,floatEmote:(id,e)=>shownE.push(+e),playEmoteSound:()=>{},queueGift:g=>shownG.push(g.n)};
  ctx.serverNow=()=>ctx.clock;
  vm.createContext(ctx);
  vm.runInContext(slice(socialJs,'let emoLane','function sendEmote')+slice(socialJs,'function handleEmotes','function syncToolToggle')+
    'let giftSeen = null;'+slice(giftsJs,'function handleGifts','// who threw what')+';this.handleEmotes=handleEmotes;this.handleGifts=handleGifts;',ctx);
  for(const p of polls){
    ctx.clock=p.now;
    // each reaction carries its own number as its key, so the float names it
    const j={meId:'me',emoteN:p.emoteN,emotes:p.emotes.map(x=>({...x,e:String(x.n)})),giftN:p.giftN,gifts:p.gifts};
    ctx.handleEmotes(j);ctx.handleGifts(j);
  }
  return {shownE,shownG};
}
function flipRule(){   // case 'flip' from api/game.js, cut out and wrapped
  const body=slice(gameJs,"case 'flip': {","case 'flipRowUp'");
  const rowOfSlot=/const rowOfSlot = (.+);\n/.exec(gameJs)[1];
  return new Function('c',`const ROW_SIZES=${/const ROW_SIZES = (\[[^\]]*\]);/.exec(gameJs)[1]};const rowOfSlot=${rowOfSlot};
    const need=(ok,s,msg)=>{if(!ok)throw new Error(msg);};
    const room={phase:c.dealt?'dealt':'lobby'};
    const predWindow=()=>c.guessing?{until:Date.now()+5000}:null;
    const slotOf=v=>{const n=Number(v);if(!Number.isInteger(n)||n<0||n>=7)throw new Error('Bad slot');return n;};
    const me={board:Array(7).fill(null)};if(c.card)me.board[c.slot]={c:'AS',up:c.up};
    const active=[{ready:c.ready},{ready:true}];const b={slot:c.slot};
    const currentRowOf=()=>c.row,drinksPending=()=>c.drink,lateDrinkPending=()=>c.late;
    try{switch('flip'){${body}}return null;}catch(e){return e.message;}`);
}

function line(t){
  seen(t.social);
  switch(t.social){
    case 'tables':{
      assert.deepEqual(t.emotes,catalog.EMOTES);
      assert.deepEqual(t.tray,Object.keys(EMOTE_ART));
      assert.deepEqual(t.gifts,Object.keys(GIFT_ART));assert.deepEqual([...t.gifts].sort(),Object.keys(catalog.GIFTS).sort());
      assert.deepEqual(t.kinds,t.gifts.map(k=>GIFT_ART[k][1]));
      assert.deepEqual(t.colors,t.gifts.map(k=>GIFT_ART[k][2]?hex(GIFT_ART[k][2]):-1));
      assert.deepEqual(t.prices,t.gifts.map(k=>catalog.GIFTS[k]));
      assert.deepEqual(t.showMs,t.gifts.map(k=>GIFT_MS[k]));
      assert.equal(t.uses,catalog.GIFT_USES);
      const g=t.gaps;
      // each constant as it appears in the web code
      const has=(src,re,what)=>assert.ok(re.test(src),what);
      has(socialJs,new RegExp(`Date\\.now\\(\\) - emoteLast < ${g.emoteGap}\\)`),'reaction gap');
      has(gameJs,/now - x\.at < 900\)\) return null/,'server reaction gap');
      has(socialJs,new RegExp(`setTimeout\\(\\(\\) => b\\.remove\\(\\), ${g.emoteLife}\\)`),'reaction life');
      has(styles,new RegExp(`animation: emofly ${g.emoteAnim/1000}s ease-out forwards`),'lane animation');
      has(styles,new RegExp(`animation: emoflyseat ${g.emoteAnim/1000}s ease-out forwards`),'seat animation');
      has(socialJs,new RegExp(`serverNow\\(\\) - x\\.at < ${g.emoteReplay}\\)`),'reaction replay');
      has(socialJs,/\[0, 1, 2, 3, 4\]\.filter/,'five lanes');assert.equal(g.lanes,5);
      has(giftsJs,new RegExp(`Date\\.now\\(\\) - giftLast < ${g.giftGap} `),'gift gap');
      has(gameJs,new RegExp(`now - \\(room\\.giftAt\\[pid\\] \\|\\| 0\\) < ${g.giftGap}\\)`),'server gift gap');
      has(giftsJs,new RegExp(`serverNow\\(\\) - g\\.at < ${g.giftReplay}\\)`),'gift replay');
      has(giftsJs,new RegExp(`giftQ\\.length >= ${g.queueMax}\\)`),'queue size');
      has(giftsJs,new RegExp(`\\(giftQ\\.length \\? ${g.queueGap} : 0\\)`),'queue gap');
      has(giftsJs,new RegExp(`ms = ${g.mini} \\+ \\(others\\.length - 1\\) \\* ${g.volley};`),'volley time');
      has(giftsJs,new RegExp(`\\{ playGiftMini\\(g\\); ms = ${g.mini}; \\}`),'mini time');
      has(giftsJs,new RegExp(`\\(GIFT_MS\\[g\\.item\\] \\|\\| 3000\\)`),'default show');
      has(giftsJs,new RegExp(`lane\\.children\\.length >= ${g.banners}\\)`),'banner lane');
      has(giftsJs,new RegExp(`\\}, ${g.bannerOut}\\); \\}, ${g.banner}\\);`),'banner timing');
      has(giftsJs,new RegExp(`proj = giftEl\\(g\\.item, ${g.projectile}\\)`),'projectile size');
      has(giftsJs,new RegExp(`trailCount = g\\.volley \\? ${g.volleyTrail} : ${g.trail};`),'trail');
      has(giftsJs,new RegExp(`\\{ duration: ${g.trailMs}, fill: 'forwards' \\}`),'trail fade');
      has(gameJs,new RegExp(`const NAME_MAX = ${g.nameMax};`),'name length');
      const snd=/const impactSnd = ([^;]+);/.exec(giftsJs)[1];
      for(const [kind,s] of Object.entries(t.sounds))assert.equal(new Function('kind','return '+snd)(kind),s,'impact sound '+kind);
      return;
    }
    case 'text':{
      const vars={n:'{n}',name:'{name}',from:'{from}',to:'{to}',item:'{item}',names:'{names}',pen:'{pen}',wp:'{wp}'};
      ['en','zh','zht'].forEach((l,i)=>{const v=I18N[l][t.key];assert.ok(v!==undefined,t.key);assert.equal(t.copy[i],typeof v==='function'?v(vars):v,t.key+' '+l);});
      return;
    }
    case 'name':assert.equal(t.output,cleanName(t.input),JSON.stringify(t.input));return;
    case 'keyframes':laneCss=checkFrames(t.lane,'emofly','ease-out');seatCss=checkFrames(t.seat,'emoflyseat','ease-out');return;
    case 'poses':
      for(const p of t.poses){
        const j=pose(p.seat?seatFrames:laneFrames,p.ms);
        for(const k of ['x','y','scale','rotate','opacity','blur'])near(p[k],j[k],2e-3,`pose ${p.seat} ${p.ms} ${k}`);
      }
      return;
    case 'flights':
      for(const f of t.flights){
        const a=flight(f.x0,f.y0,f.x1,f.y1,0);assert.equal(f.dur,a.dur,'flight time');near(f.arc,a.arc,1e-3,'arc');
        f.steps.forEach((s,i)=>{const j=flight(f.x0,f.y0,f.x1,f.y1,i/10);near(s[0],j.x,1e-3,'x');near(s[1],j.y,1e-3,'y');near(s[2],j.scale,1e-6,'scale');near(s[3],j.rot,1e-6,'spin');});
      }
      return;
    case 'impact':{
      const kind=GIFT_ART[t.item][1],spec=impactSpec()[kind],color=GIFT_ART[t.item][2]?hex(GIFT_ART[t.item][2]):0xffffff;
      const n=spec.sprays.reduce((a,s)=>a+s.n,0);
      assert.equal(t.dots,n,'particles '+t.item);assert.equal(t.volleyDots,spec.sprays.reduce((a,s)=>a+Math.min(5,s.n),0),'volley particles '+t.item);
      assert.deepEqual(t.rings,spec.rings,'rings '+t.item);
      assert.equal(t.blobs.length,spec.blobs.length,'blobs '+t.item);
      spec.blobs.forEach((b,i)=>{const [c,sz,stay]=b.split(', ');assert.equal(t.blobs[i][0],c==='color'?color:expand(c.replace(/'/g,'')));if(sz)assert.equal(t.blobs[i][1],+sz);if(stay)assert.equal(t.blobs[i][2],+stay);});
      const cols=new Set(spec.sprays.flatMap(s=>s.cols?s.cols.split(', ').map(c=>c==='color'?color:expand(c.replace(/'/g,''))):[color]));
      t.colors.forEach(c=>assert.ok(cols.has(c),'colour '+t.item+' '+c.toString(16)));
      return;
    }
    case 'queues':
      for(const sc of t.scenarios){const js=runQueue(sc);assert.deepEqual(sc.plays,js.plays,'queue '+JSON.stringify(sc.arrivals));assert.deepEqual(sc.banners,js.banners,'banners');}
      return;
    case 'feeds':
      for(const f of t.feeds){const js=runFeed(f.polls);assert.deepEqual(f.shownE,js.shownE,'reaction feed');assert.deepEqual(f.shownG,js.shownG,'gift feed');}
      return;
    case 'flips':{
      const rule=flipRule();let refused=0;
      for(const [dealt,guessing,card,up,ready,slot,row,drink,late,err] of t.flips){
        assert.equal(err,rule({dealt,guessing,card,up,ready,slot,row,drink,late}),JSON.stringify({dealt,guessing,card,up,ready,slot,row,drink,late}));
        if(err)refused++;
      }
      count.flipCases=t.flips.length;count.flipRefused=refused;
      return;
    }
  }
  throw new Error('unknown social line '+t.social);
}
let laneFrames,seatFrames;
module.exports={line:(t)=>{if(t.social==='keyframes'){laneFrames=t.lane;seatFrames=t.seat;}return line(t);},
  done(){
    for(const k of ['tables','keyframes','poses','flights','queues','feeds','flips'])assert.equal(count[k],1,k);
    assert.equal(count.impact,14);assert.ok(count.text>=40);assert.ok(count.name>=16);
    return {social:{texts:count.text,names:count.name,flips:count.flipCases,refused:count.flipRefused}};
  }};
