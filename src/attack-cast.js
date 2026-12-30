// Articulated attack figures. Paths stay in local joint coordinates so the
// renderer can cache them across frames, targets and evolution tiers.
const AttackCast = (() => {
  const { shape, gradient, halo, gleam } = BattleArt;
  const tau = Math.PI * 2, ink = '#0b1229';
  const gold = ['#743018', '#ffc36a', '#fff9c0', '#c2772c', '#69321e'];
  const steel = ['#d4ffff', '#799cca', '#273860', '#101b38', '#638abb'];
  const aura = [null, '#42efff', '#ff7735', '#bf8bff'];
  function pose(g, x, y, r = 0, sx = 1, sy = sx) {
    g.save(); g.translate(x, y); g.rotate(r); g.scale(sx, sy);
    g.lineJoin = g.lineCap = 'round';
  }
  function oval(g, x, y, rx, ry, fill, edge, w = 1) {
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, tau);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (edge) { g.strokeStyle = edge; g.lineWidth = w; g.stroke(); }
  }
  function jewel(g, x, y, size, color) {
    pose(g, x, y, 0, size / 10);
    shape(g, 'M0 -13 L11 0 0 13 -11 0Z', gradient(g, -10, -5, 9, 4, ...gold), ink, 1);
    shape(g, 'M0 -10 L8 0 0 10 -8 0Z', gradient(g, 0, -10, 0, 10, '#fff', color, '#142653'), '#613819', 1);
    shape(g, 'M0 -10 L-8 0 0 3Z', '#ffffff88');
    shape(g, 'M8 0 L0 3 0 10Z', '#092c515c');
    g.restore();
  }

  function shark(g, x, y, s, rot, flip, open, chunk, tier, t, motion) {
    pose(g, x, y, rot * Math.PI / 180, s * flip, s);
    if (!beast(g,'shark',{bite:open,t,pleased:chunk,...motion})) paintedShark(g,tier,t,open);
    if (chunk > .01) {
      pose(g,112,13,.09); g.globalAlpha*=chunk;
      shape(g,'M-6 -18 Q23 -9 15 9 L-3 18 1 9 -6 6 0 0 -6 -6 0 -10Z','#fffbea','#693f46',1);
      shape(g,'M6 -8 L12 0 6 8 1 0Z','#cc3557'); g.restore();
    }
    g.restore();
  }

  function paintedShark(g,tier,t,open) {
    const cold = aura[tier], wave = Math.sin(t * .014);
    const hide = tier === 1 ? ['#91f7ff','#228cc3','#193471','#071938'] :
      tier === 2 ? ['#ffb576','#c3453e','#691d38','#240d2a'] : ['#abffff','#5364f2','#331a79','#090731'];
    const skin = gradient(g, 0, -42, -4, 24, ...hide);
    const ivory = gradient(g, 0, 4, 0, 51, '#faffff','#b1e0f5','#456894');
    halo(g, 0, 0, 165, cold + '40');
    // Swept crescent tail and a notched dorsal fin.
    pose(g, -108, 2, wave * .24);
    shape(g,'M14 -4 Q-6 -11 -19 -35 Q-34 -58 -63 -65 C-44 -42 -45 -18 -33 -3 Q-32 2 -43 6 L-38 8 Q-48 26 -63 39 Q-29 41 -8 18 L13 7Z',skin,ink,2);
    shape(g,'M-62 -64 Q-42 -49 -33 -17 L-20 -4 Q-39 -12 -45 -37Z M-61 39 Q-36 34 -15 15 Q-32 40 -61 39','#86eaff');
    g.restore();
    shape(g,'M-50 -25 Q-34 -45 -53 -88 Q-21 -81 6 -48 L20 -36Z',skin,ink,2);
    shape(g,'M-53 -88 Q-14 -73 12 -41 L-3 -45 Q-20 -70 -53 -88',cold);
    shape(g,'M-12 14 Q-65 56 -86 43 L-55 17Z',hide[2],ink,2);
    shape(g,'M-119 -6 Q-88 -13 -79 -22 L-82 -31 -62 -25 Q-8 -55 55 -39 Q74 -31 60 1 L64 12 58 31 Q10 50 -54 23 L-76 25 -70 18 -120 10Z',skin,ink,2.3);
    shape(g,'M-109 -7 Q4 -73 108 -23 Q40 -44 8 -33 L18 -31 Q-24 -32 -47 -19 L-42 -25Z','#caffffad');
    shape(g,'M-106 8 Q-60 5 -33 15 L-36 9 Q-4 23 36 7 L32 13 Q48 -2 59 0 L59 11 64 12 59 31 Q8 52 -62 19Z',ivory);
    shape(g,'M-87 -9 Q-60 -22 -19 -24 L-32 -19 -11 -20 -58 -11 -48 -17Z','#c7ffff52');
    shape(g,'M-118 -5 L-102 -8 -96 12 -118 10Z',skin);
    // The upper jaw hinges up and the mandible drops around the same bite point.
    pose(g, 54, 10, -.38 * open);
    shape(g,'M-14 -31 Q38 -43 81 -13 Q92 -2 73 2 L11 7 -12 4Z',gradient(g, 0,-36,0,4,...hide));
    shape(g,'M-10 2 Q31 -11 81 -7 Q86 0 70 1 L5 7Z','#e2f8ff');
    shape(g,'M0 3 Q31 -5 75 0 L69 6 9 10Z','#98234c',ink,1.4);
    for (let i=0;i<10;i++) {
      pose(g, 10+i*6.7, 5-Math.sin(i*.22)*3, -.13, 1, 1 + (i%3)*.22);
      shape(g,'M-3 -2 L3 -2 -1 8Z','#fffce3','#913843',.6); g.restore();
    }
    shape(g,'M-7 -25 L30 -15 17 -9 2 -13Z',ink);
    oval(g, 17,-14,5.3,3.4,'#ff7424'); oval(g,18,-14,2,3,ink);
    shape(g,'M-5 -26 L31 -17 20 -16Z','#e3fdff');
    gleam(g,17,-15,7,'#ff9b3d');
    oval(g,66,-12,3,1.25,ink); g.restore();
    pose(g,54,10,.48 * open);
    shape(g,'M-21 25 Q-6 11 1 4 Q39 14 74 3 Q80 11 58 20 Q29 34 -21 25Z',ivory,ink,1.5);
    shape(g,'M0 4 Q36 7 74 2 Q49 19 10 12Z','#c03852');
    for (let i=0;i<9;i++) {
      pose(g, 11+7*i, 10-i*.63);
      shape(g,'M-3 0 L-1 -9 4 0Z','#fffdeb','#943648',.6); g.restore();
    }
    g.restore();
    for (let i=0;i<4;i++) {
      pose(g,31-i*8,-23+i*2,.1,.95-i*.09);
      shape(g,'M0 0 Q-16 17 -3 32 Q-9 15 0 0',ink,cold,1); g.restore();
    }
    pose(g, -1,18, wave*.09);
    shape(g,'M19 -8 Q-6 31 -72 58 Q-59 41 -41 10 L-24 -1Z',gradient(g,0,-4,-31,50,...hide),ink,1.5);
    shape(g,'M19 -8 Q0 27 -72 58 Q-8 22 0 4Z',cold);
    g.restore();
    for (let i=0;i<7;i++) oval(g,-30-10*i,-12+i*2,3.1-i*.3,1.4,cold);
    frame(g,'shark',t/82,72,17,-6);
  }

  // Taper a pair of light streaks behind the spinning head. The arc is
  // angular, so its length stays consistent across display refresh rates.
  function hammerArc(g, x, y, s, rot, dir, sweep, tier) {
    pose(g, x, y, rot * Math.PI / 180, s * dir, s);
    g.globalCompositeOperation = 'lighter';
    const span = Math.PI * 1.18 * sweep;
    for (const [r, width, color] of [[148, 32, aura[tier] + '48'], [157, 8, aura[tier]], [119, 3, '#fff7c8']]) {
      g.beginPath();
      for (let i = 0; i <= 36; i++) {
        const t = i / 36, a = span * (1 - t), d = r + width * t;
        g.lineTo(Math.sin(a) * d, Math.cos(a) * d);
      }
      g.arc(0, 0, r, Math.PI / 2, Math.PI / 2 - span, true);
      g.closePath();
      g.fillStyle = color;
      g.globalAlpha = sweep;
      g.fill();
    }
    g.restore();
  }

  // Decode only the attack that was rolled. The showdown takes one snapshot
  // of its frames before the entrance, so a slow load never swaps art mid-hit.
  const sheets = new Map();
  const sheetKey=(style,tier)=>['cannon','ufo','swords'].includes(style)?style+'-'+tier:style;
  // Only one showdown owns the stage. Freeze its art before any targets
  // animate so every seat sees the same cast even on a slow connection.
  let stageStyle, stageImage, pending, active, requested;
  function beast(g,style,state) {
    if(active?.style!==style)return false;
    try { return active.draw(g,state); }
    catch { active=null;return false; }
  }
  // All seats converge at the same animation phase. Render once, then
  // project that frame at each seat before the next WebGL clear.
  function fusion(g,style,agents,scale,t) {
    if(pending?.style!==style)return false;
    try {
      return pending.draw(g,{t,stride:t*.015,flap:t*.013,bite:.35,
        rise:1,reach:.5,squeeze:0,x:70,y:4},(canvas,w,h)=>{
        for(const a of agents){
          const s=scale*(style==='dragon'||style==='kraken' ? .31 : .39);
          pose(g,a.x,a.y,a.ang,s,Math.cos(a.ang)<0?-s:s);
          g.drawImage(canvas,-w/2,-h/2,w,h);
          g.restore();
        }
      });
    } catch {return false;}
  }
  function enter(style,tier) {
    active=pending?.style===style&&pending.tier===tier?pending:null;
    stageStyle=style;
    stageImage=loaded(style,tier);
    // Bound decoded texture memory during long sessions. Retain recent
    // attacks and leave pending decodes alone until the next entrance.
    for (const [key,image] of sheets) {
      if (sheets.size<=5) break;
      if (image && image!==stageImage) sheets.delete(key);
    }
  }
  // Eight poses packed across two rows. Negative phases wrap for mirrored attacks.
  function frame(g,style,index,width,x=0,y=0,bank=0) {
    if(style!==stageStyle || !stageImage) return false;
    const i=Math.round(index)&7;
    // The ninja occupies most of the screen. Keep the small projectile
    // tiles compact and use the lower two rows for the full-size figure.
    if (style==='ninja' && bank===1) {
      g.drawImage(stageImage,768*(i%4),480+512*(i>>2),768,512,x-width/2,y-width/3,width,width*2/3);
      return true;
    }
    const w=style==='ninja'?360:stageImage.width/4, h=w*2/3;
    g.drawImage(stageImage,w*(i%4),h*(i>>2),w,h,x-width/2,y-width/3,width,width*2/3);
    return true;
  }
  const creatures=()=>import('/models/crown/beasts.js?v=11');
  // While cards are being arranged, before anyone attacks, and never in the middle of a card reveal.
  // A failure only means the first attack loads it later.
  let greeted;
  function ready3D() {
    if(greeted)return;
    greeted=true;
    const quiet=()=>setTimeout(()=>{
      if(revealPlan||atkHeld.size||document.hidden)quiet();
      else creatures().then(mod=>mod.ready()).catch(()=>{});
    },1200);
    quiet();
  }
  function warm(style,tier) {
    if(['dragon','kitsune','wolf','eagle','kraken','shark','ninja'].includes(style)){
      const ticket=requested={};
      pending=active=null;
      creatures().then(mod=>mod.prepare(style,tier)).then(rig=>{
        if(ticket===requested)pending=rig;
      }).catch(()=>{}); // Keep the illustrated cast if WebGL is unavailable.
    }
    const key=sheetKey(style,tier);
    if (sheets.has(key)) {
      const recent=sheets.get(key);
      sheets.delete(key);
      sheets.set(key,recent);
      if(style==='ufo' && tier===3) warm(style,2);
      return;
    }
    const image=new Image();
    sheets.set(key,null);
    if(style==='cannon') image.cols=2;
    image.src='/models/crown/'+key+'.webp?v=6';
    image.decode().then(()=>sheets.set(key,image),()=>sheets.delete(key));
    if(style==='ufo'&&tier===3) warm(style,2);
  }
  const loaded=(style,tier)=>sheets.get(sheetKey(style,tier));
  function tile(g,image,index) {
    const w=image.width/(image.cols||5), h=w*.52;
    g.drawImage(image,w*(index%5),h*Math.floor(index/5),w,h,-125,-65,250,130);
  }
  function artillery(g,image,x,y,angle,recoil,spin,charge,now,tier) {
    const flip=Math.cos(angle)<0?-1:1, hot=aura[tier];
    pose(g,x,y);
    oval(g,0,58,69,10,'#01041480');
    pose(g,-flip*recoil*.21,0,0,flip,1);
    shape(g,'M-58 40 L-44 3 34 3 56 40Z',gradient(g,0,3,0,40,...steel),ink,3);
    shape(g,'M-54 31 H50',null,gradient(g,-54,0,50,0,...gold),6);
    g.restore();
    pose(g,0,-4,angle,1,flip);
    g.translate(-recoil,0);
    tile(g,image,0);
    if(charge>0) {
      const power=charge*(.86+.14*Math.sin(now*.026));
      gleam(g,-11,-42,18*power,hot,now*.008);
      halo(g,95,0,54*power,hot+'bd');
      pose(g,95,0,0,.38,1);
      oval(g,0,0,21*power,21*power,'#ffffffce',hot,4);
      g.restore();
      for(let i=0;i<3;i++){
        const f=(now*.002+i/3)%1;
        g.globalAlpha=power*Math.sin(Math.PI*f);
        oval(g,22+68*f,0,11,33,null,hot,2.5);
      }
    }
    g.restore();
    pose(g,-flip*recoil*.21,23,spin);
    tile(g,image,1);
    g.restore();g.restore();
  }
  function saucer(g,image,x,y,s,rot,t,ch,tier) {
    const hot=['','#65ffc4','#ff9747','#bb8fff'][tier];
    pose(g,x,y,rot*Math.PI/180,s);
    halo(g,0,10,119,hot+'64');
    // One revolution repeats eight times around the rim.
    tile(g,image,Math.floor(t/43)%10);
    pose(g,0,24,0,1,.31);
    for(let j=0;j<tier;j++){
      const f=(t*.0014+j/tier)%1;
      g.globalAlpha=(1-f)*(.48+.52*ch);
      const r=26+f*85;
      oval(g,0,0,r,r,null,hot,2+3*ch);
    }
    g.restore();
    halo(g,0,26,33+49*ch,hot+'b8');
    gleam(g,0,26,13+36*ch,hot,t*.004);
    g.restore();
  }
  let forge, ready = false;
  function warmHammer() {
    if (!forge) {
      forge = new Image();
      forge.src = '/models/crown/hammer.webp?v=3';
      forge.decode().then(() => { ready = true; }).catch(() => { forge = null; });
    }
    return ready;
  }
  function hammer(g, x, y, s, rot, glow, tier, yaw = null) {
    if (yaw !== null && ready) {
      const frame = Math.min(14, Math.round(Math.abs(yaw) / 4));
      const a = frame * Math.PI / 45, hot = aura[tier];
      pose(g,x,y,rot*Math.PI/180,yaw < 0 ? -s : s,s);
      halo(g,0,0,170,hot+'65');
      const w=forge.width/5, h=w*1.5;
      g.drawImage(forge,w*(frame%5),h*Math.floor(frame/5),w,h,-400/3,-300,800/3,400);
      // Project the light onto the face of the rotating crown seal.
      const seal = 77*Math.sin(a);
      g.globalCompositeOperation='lighter';
      g.globalAlpha *= .25+.75*glow;
      halo(g,seal,0,57,hot+'69');
      gleam(g,seal-27*Math.cos(a),-28,12+10*glow,hot,rot*.019);
      if (frame>2) {
        const face=-111*Math.cos(a);
        pose(g,face,0,0,Math.sin(a),1);
        halo(g,0,0,70,hot+'a8');
        gleam(g,0,0,36*glow,hot);
        g.restore();
      }
      g.restore();
      return;
    }
    pose(g,x,y,rot*Math.PI/180,s,s);
    const hot=aura[tier], alloy=gradient(g,-84,-47,72,49,...gold);
    const iron=gradient(g,0,-69,0,55,...steel);
    halo(g,0,0,168,hot+'54');
    // Braided haft, metal end-stop and inset channels.
    shape(g,'M-12 -270 L12 -270 15 -20 -15 -20Z',gradient(g,-14,0,14,0,...steel),ink,3);
    for (let i=0;i<12;i++) {
      pose(g,0,-242+i*12);
      shape(g,'M-12 -10 L12 -3 12 10 -12 3Z',gradient(g,-12,0,12,0,'#321434','#aa5250','#71303a','#270f22'),ink,1.6);
      shape(g,'M-12 -8 L10 -2',null,'#f5a778',1); g.restore();
    }
    for(const y of [-256,-100,-86]) {
      pose(g,0,y); shape(g,'M-17 -6 H17 V6 H-17Z',alloy,ink,2); g.restore();
    }
    jewel(g,0,-273,18,hot);
    shape(g,'M-103 -41 L-75 -65 -40 -65 -28 -76 28 -76 40 -65 75 -65 103 -41 103 41 80 58 -80 58 -103 41Z',iron,ink,4);
    shape(g,'M-91 -39 L-70 -59 H70 L91 -39Z','#b9ceec');
    shape(g,'M-85 -36 H85 L73 42 H-73Z','#102039',alloy,4);
    for(const dir of [-1,1]) {
      pose(g,0,0,0,dir,1);
      shape(g,'M68 -53 L83 -65 110 -49 110 39 86 63 66 49Z',gradient(g,65,-55,102,60,...steel),ink,3);
      shape(g,'M85 -61 L106 -47 106 34 87 55 88 -43Z',gradient(g,0,-60,0,55,'#fafcff','#8098c4','#192342','#5c82ab'),ink,1);
      shape(g,'M62 -55 L74 -64 80 -58 79 55 68 60 60 51Z',gradient(g,0,-62,0,58,...gold),ink,2);
      shape(g,'M18 -42 L55 -53 44 -32 52 -23 30 -5 56 18 41 32 54 49 18 36 33 18 18 -5 32 -27Z',alloy,ink,2);
      shape(g,'M24 -3 H58 M92 -34 V32 M29 -18 L46 -29 M30 15 L46 27',null,hot,3);
      shape(g,'M94 -34 V31',null,'#fff',1);
      g.restore();
    }
    shape(g,'M0 -64 L43 -2 0 55 -43 -2Z',alloy,ink,3);
    shape(g,'M0 -53 L34 -2 0 43 -34 -2Z',iron,ink,2);
    jewel(g,0,-4,23,hot);
    g.globalAlpha*=.22+.78*glow;
    halo(g,0,-4,64,hot+'c9'); gleam(g,0,-8,26,hot,rot*.018);
    for (const dir of [-1,1]) {
      pose(g,0,0,0,dir,1);
      shape(g,'M22 0 L58 -11 49 0 103 -17',null,hot,4);
      shape(g,'M22 0 L58 -11 49 0 103 -17',null,'#fff',1.4);
      gleam(g,78,-54,18,hot); g.restore();
    }
    g.restore();
  }

  function bird(g,x,y,s,rot,flap,dive,tier,t,pleased=0) {
    const face=Math.cos(rot)<0?-1:1;
    const pitch=Math.atan2(Math.sin(rot),Math.abs(Math.cos(rot))) * .38;
    pose(g,x,y,pitch*face,s*face,s);
    if(beast(g,'eagle',{flap,dive,t,pleased})){g.restore();return;}
    const light=['','#ffcc65','#ff802e','#78f6ff'][tier];
    const warm=['','#975126','#ce252a','#6037bd'][tier];
    const plumage=gradient(g,0,-38,0,30,'#ffe9aa',warm,ink);
    const beat=Math.sin(flap)*(1-dive);
    halo(g,0,-12,124,light+'40');
    // The wrist folds first. The primaries fan out on the power stroke.
    function wing(far) {
      const lift = .92 + .34*beat - dive*.42;
      pose(g,far?8:-9,-10,far ? .36 : -.34-.44*dive,far ? .64 : 1,far ? lift*.81 : lift);
      const shafts=gradient(g,0,-130,0,-30,light,warm,ink);
      for(let i=0;i<10;i++) {
        const u=i/9;
        pose(g,-19-u*40,-53+u*31, -.06-u*1.36+beat*.23,1,1.09-.39*u*u);
        shape(g,'M-11 6 Q-29 -28 -17 -72 L-14 -69 Q-12 -92 0 -108 Q-1 -69 11 -32 L5 -27 12 -30 Q17 -9 9 7Z',shafts,ink,1.5);
        shape(g,'M0 -108 Q-6 -70 -12 -43 L-16 -53 Q-15 -81 0 -108',light);
        shape(g,'M1 -91 Q3 -35 -3 -6 L-1 -48Z','#fff5beaa');
        g.restore();
      }
      for(let i=0;i<6;i++) {
        pose(g,-20-i*8,-48+i*5,-.47-i*.16);
        shape(g,'M-9 5 Q-20 -27 -6 -57 L2 -30 8 -25 9 0Z',gradient(g,0,-55,0,-8,light,warm,ink),ink,1.2);
        shape(g,'M-7 -48 L3 -16 -5 -22Z','#ffefb4b0'); g.restore();
      }
      shape(g,'M13 8 Q8 -48 -17 -64 Q-39 -76 -82 -36 L-68 -36 -97 -14 -74 -16 -90 3 Q-35 23 13 8Z',plumage,ink,2);
      for(let i=0;i<7;i++) {
        pose(g,-11-i*7,-38+i*5,-.78-i*.14);
        shape(g,'M-10 6 Q-12 -14 -3 -39 Q3 -21 11 -4 Q9 10 -10 6Z',gradient(g,0,-34,0,9,ink,warm,'#ffd786'),'#432338',1);
        shape(g,'M-3 -39 L1 -5 -6 -20Z',light); g.restore();
      }
      shape(g,'M9 2 Q-2 -63 -41 -52 L-24 -47 -43 -42 -15 -38 -24 -28 0 -16Z',gradient(g,-26,-53,0,4,...gold),ink,1.5);
      if(far) shape(g,'M20 4 L-20 -40 -100 -10Z','#12092355');
      g.restore();
    }
    wing(true);
    for(let i=-2;i<=2;i++) {
      pose(g,-33,8,-.25+i*.15+beat*.08);
      shape(g,'M0 -10 Q-50 -19 -106 0 Q-74 12 0 12Z',gradient(g,-109,0,-22,0,light,'#fff',warm,ink),ink,1.4);
      g.restore();
    }
    shape(g,'M-64 15 Q-42 -25 17 -20 C63 -34 55 20 17 34 L-12 33 -4 27 -41 29 -33 24Z',plumage,ink,2);
    for (let i=0;i<2;i++) {
      pose(g,4+i*16,20,-.1-.92*dive,.85+i*.12);
      shape(g,'M-10 -6 L8 -7 2 20 16 32 9 38 -8 23Z',gradient(g,0,0,0,36,...gold),ink,2);
      for(let k=0;k<3;k++) {
        pose(g,10,31,k*.57-.8);
        shape(g,'M-3 -3 Q16 -5 14 14 Q9 4 -2 4Z','#ffb034',ink,1.5);
        shape(g,'M9 1 Q16 3 14 14 L11 8Z',ink); g.restore();
      }
      g.restore();
    }
    wing(false);
    pose(g,40,-24,-.12+dive*.34);
    shape(g,'M-50 -17 L-14 -19 Q13 -34 41 -5 L38 10 Q18 13 14 36 L11 27 1 45 -3 31 -22 46 -16 31 -36 37 -22 15 -44 12 -28 3 -53 -5 -24 -6Z',gradient(g,0,-20,0,43,'#fff9dc','#f3fafc','#8ab0d0','#465477'),ink,2);
    shape(g,'M-30 6 L2 2 -19 16 -5 15 -18 29 -11 14Z','#8eaccf');
    shape(g,'M-13 -13 L35 -3 16 5 6 5Z',ink);
    oval(g,16,-2,5,4,'#ffaa20'); oval(g,17,-2,2.4,3,ink);
    shape(g,'M-15 -17 L33 -6 19 -5Z','#fff');
    shape(g,'M28 -7 Q59 -6 51 17 Q48 8 29 10 L17 6Z',gradient(g,0,-5,0,14,'#ffff97','#ffb724','#ab4510'),ink,1.6);
    shape(g,'M27 4 L44 6 29 8Z M36 -3 L40 0 33 -1Z',ink);
    if(tier>1) shape(g,'M-52 -37 L-6 -20 -17 -35 22 -17 7 -10 -23 -16Z',light,warm,1);
    gleam(g,14,-3,5,light); g.restore();
    frame(g,'eagle',flap*8/tau,88,-24,-13);
    jewel(g,-6,-25,8,light);
    gleam(g,-9,-28,7+Math.sin(t*.008)*3,light);
    g.restore();
  }

  function wolf(g,x,y,s,rot,stride,bite,tier,t,pleased=0,leap=0) {
    const face=Math.cos(rot)<0?-1:1, lean=Math.atan2(Math.sin(rot),Math.abs(Math.cos(rot)));
    pose(g,x,y,lean*face*.58,face*s,s);
    if(beast(g,'wolf',{stride,bite,t,pleased,leap})){g.restore();return;}
    const glow=aura[tier], coat= tier===2?'#b8394c':tier===3?'#6044b8':'#3e659f';
    const fur=gradient(g,0,-42,0,35,'#a4e8ff',coat,'#1e2855','#0c1532');
    const snow=gradient(g,0,-39,8,38,'#fff','#c9f1ff','#6e94ca',coat);
    halo(g,0,0,148,glow+'44');
    pose(g,-58,-6,Math.sin(stride)*.18);
    shape(g,'M8 -11 C-33 -54 -79 19 -122 -30 Q-118 7 -88 16 L-105 15 Q-75 51 -41 24 L-50 35 Q-5 27 9 12Z',fur,ink,2);
    shape(g,'M-122 -30 Q-102 0 -51 -13 L-77 2 -57 3 -86 18 Q-109 7 -122 -30Z',snow);
    shape(g,'M-119 -28 Q-96 3 -37 -19 Q-67 -2 -83 -5 Q-111 -4 -119 -28Z',glow); g.restore();
    const leg=(fore,far)=>{
      const phase=Math.sin(stride+(far?1.35:0)+(fore?0:2.8));
      const reach=(fore?-1:1)*(.54+phase*.44+bite*.36);
      pose(g,fore?38:-48,7+(far?-4:0),reach,fore?1:-1,far?.8:1);
      shape(g,'M-19 -9 Q-23 4 -12 19 L-8 17 Q-7 33 3 38 L15 29 Q9 14 16 2 L12 6 13 -9Z',far?ink:fur,ink,1.8);
      pose(g,6,29,.43-.65*phase);
      shape(g,'M-9 0 L10 -4 5 17 Q23 18 23 31 L19 34 4 34 Q-8 31 -6 20Z',far?'#364575':snow,ink,1.6);
      shape(g,'M-9 3 L9 0 9 7 -8 11Z',glow);
      shape(g,'M5 33 L8 26 10 33 M12 33 L15 25 17 33',ink);
      g.restore();g.restore();
    };
    leg(false,true);leg(true,true);
    shape(g,'M-80 -5 Q-69 -42 -29 -30 Q-6 -26 22 -38 L50 -21 49 14 Q21 37 -19 17 L-54 12 -72 25 -66 13 -85 20Z',fur,ink,2);
    shape(g,'M-71 -13 Q-44 -37 13 -25 L-35 -20 -28 -18Z',snow);
    shape(g,'M-50 7 L4 12 36 -1 24 22 -8 20Z','#accbea');
    leg(false,false);leg(true,false);
    shape(g,'M-74 -8 Q-47 -28 -16 -20 L-39 -16 -27 -14 -49 -7 -35 -9 -58 -3 -72 10Z',fur);
    shape(g,'M-25 -24 L-54 -15 -40 -22Z M-78 -3 L-46 -16 -62 -6Z',glow);
    // Layered hackles, silver cheek ruff and a snapping jaw.
    pose(g,48,-16,-.14+.14*bite);
    shape(g,'M20 -17 L-16 -57 -15 -37 -64 -50 -44 -32 -78 -28 -52 -13 -79 -4 -50 5 -67 19 -36 21 -49 38 -22 34 -19 56 -4 41 4 57 24 21Z',fur,ink,1.6);
    shape(g,'M-10 -39 L-60 -47 -32 -30 -73 -27 -38 -15 -56 -17 -21 -9 -44 2 -12 -3 -30 20 18 6Z',snow);
    shape(g,'M-68 -28 L-37 -28 -22 -17Z M-60 14 L-12 3 -32 14Z M-33 28 L-7 17 -22 34Z',glow);
    pose(g,18,6,.52*bite);
    shape(g,'M-4 8 L8 -1 48 -4 Q49 12 27 15 L7 21Z',snow,ink,2);
    shape(g,'M6 1 L48 -5 45 3 19 7Z','#951939');
    shape(g,'M36 4 L41 -9 44 4Z','#fff');g.restore();
    shape(g,'M-13 -12 L-25 -58 5 -36 24 -49 20 -27 43 -5 65 -4 56 8 26 6 0 31 -6 16 -25 18 -14 4 -37 2Z',snow,ink,2);
    shape(g,'M-19 -49 L-10 -19 3 -30Z M-18 -12 L8 -28 36 -4 13 3 1 -1 -21 10 -5 -4Z',fur);
    shape(g,'M-3 -22 L33 -6 16 -4Z M51 -6 L66 -6 60 5 54 3Z',ink);
    shape(g,'M6 -15 L28 -7 16 -7Z',glow);
    shape(g,'M32 6 L37 19 41 6 45 11 48 6Z','#fff',ink,1);
    gleam(g,17,-10,12,glow);
    frame(g,'wolf',stride*8/tau,80,-30,12);
    jewel(g,-8,26,9,glow);
    g.restore();
    g.restore();
  }

  function kraken(g,x,y,s,rise,tier,t) {
    const sea=['','#00e1cd','#ff6355','#9580ff'][tier];
    const deep=['','#05435a','#781633','#371467'][tier];
    const eyes=['','#ffad20','#fff35b','#52ffff'][tier];
    pose(g,x,y+70*(1-rise),0,s*(.84+.16*rise),s);
    g.globalAlpha*=rise;
    const wet=gradient(g,-63,-120,60,0,sea,deep,'#07142f',deep,sea);
    halo(g,0,-62,132,sea+'60');
    shape(g,'M-46 -64 Q-91 -154 0 -142 Q91 -154 46 -64 L57 -23 Q51 30 0 36 Q-51 30 -57 -23Z',wet,ink,3);
    for(const side of [-1,1]) {
      pose(g,0,0,0,side,1);
      shape(g,'M18 -111 Q55 -105 77 -122 L60 -83 83 -91 53 -53 33 -49Z',wet,ink,2);
      shape(g,'M27 -103 L75 -120 52 -99 57 -108Z M52 -67 L79 -90 70 -73Z',sea);
      shape(g,'M0 -139 Q52 -133 53 -78 L38 -93 41 -66 22 -89 17 -73 0 -50Z',wet,sea,1.2);
      shape(g,'M0 -135 Q40 -123 32 -93 L21 -112 20 -106Z','#d1ffff6b');
      for(let i=0;i<6;i++) oval(g,9+i*6,-119+i*6,1.8,2.3,sea);
      shape(g,'M4 -48 Q27 -76 60 -74 L54 -42 Q41 -20 13 -29Z',ink,sea,1.6);
      shape(g,'M11 -49 L51 -64 Q41 -21 11 -49Z',eyes);
      oval(g,31,-49,3,10,ink);gleam(g,25,-48,17,eyes);
      shape(g,'M4 -54 Q18 -83 66 -79 L42 -65 55 -76 11 -52Z',gradient(g,0,-84,0,-54,...gold),ink,1);
      for(let i=0;i<5;i++) {
        pose(g,37-i*6,-31+i,Math.PI*.045*i);
        shape(g,'M0 0 Q5 20 -11 35 L-4 21Z',sea);
        g.restore();
      }
      // Two curling feelers hang in front of the beak on each side.
      for(let i=0;i<2;i++) {
        pose(g,12+i*14,-22,i*.64+.06+Math.sin(t*.005+i+side)*.24,1.26-i*.3);
        shape(g,'M-11 -2 C-18 42 76 24 50 56 Q36 68 29 46 C26 85 90 59 60 27 Q56 18 25 12 L12 -9Z',gradient(g,0,-15,0,66,sea,deep,'#05192e',sea),ink,2);
        shape(g,'M-11 2 C-10 43 80 21 46 60 C70 29 -10 43 -11 2',sea);g.restore();
      }
      g.restore();
    }
    shape(g,'M-11 -27 Q2 -38 11 -18 Q1 -14 -2 -3Z',gradient(g,-13,0,14,0,...gold),ink,2);
    frame(g,'kraken',t/88,114,0,-88);
    jewel(g,0,-83,14,eyes);gleam(g,0,-86,14+5*Math.cos(t*.008),eyes);
    g.restore();
  }

  function sword(g,x,y,len,w,ang,tier,t,image,roll=0) {
    const color=['','#ffca54','#ff6843','#79efff'][tier];
    pose(g,x,y,ang,len/200,w/12);
    if(image){
      tile(g,image,Math.round(9*Math.min(1,Math.abs(roll))));
      const edge=Math.max(0,1-Math.abs(roll));
      halo(g,-56,0,28,color+'88');
      gleam(g,-56,-4,9+9*edge,color,t*.004);
      gleam(g,108,0,8+9*edge,color);
      g.restore();
      return;
    }
    const brass=gradient(g,-65,-23,-48,27,...gold);
    shape(g,'M-59 -10 L-26 -14 81 -6 118 0 81 6 -26 14 -59 10Z',gradient(g,0,-14,0,14,...steel),ink,2.6);
    shape(g,'M-45 0 L-27 -12 86 -5 118 0Z','#fffcdf');
    shape(g,'M-38 0 L-17 10 114 0 17 5Z','#7ebeee');
    shape(g,'M-53 0 L-21 -6 100 0 -21 6Z',color);
    shape(g,'M-39 0 L-19 -2 87 0 -19 2Z','#fff');
    shape(g,'M-101 -5 H-54 V5 H-101Z',brass,ink,2);
    for(let i=0;i<5;i++) {
      pose(g,-96+7*i,0); shape(g,'M0 -4 L4 4',null,ink,3); g.restore();
    }
    for(const side of [-1,1]) {
      pose(g,0,0,0,1,side);
      shape(g,'M-76 4 L-61 -17 -78 -48 -45 -30 -53 -29 -30 -17 -46 -19 -19 -7 -48 3Z',brass,ink,2);
      shape(g,'M-67 -37 L-50 -23 -60 -25 -39 -14 -52 -14Z','#fff6bd');
      g.restore();
    }
    jewel(g,-57,0,15,tier===1?'#00dcff':color);
    jewel(g,-103,0,6,color);
    gleam(g,-48,-10,11+5*Math.sin(t*.009),color);
    gleam(g,105,0,16,color); g.restore();
  }

  // Scanning ribbons travel from the card to the emitter, even when the
  // saucer is offset sideways from a top-row hand on a short phone.
  function beacon(g,x,y,tx,ty,top,hw,alpha,charge,tier,t) {
    const edge=['','#59ffe5','#ffbc3d','#ae7aff'][tier];
    const core=tier===3?'#79faff':'#ecffff';
    const len=Math.hypot(tx-x,ty-y);
    if(len<1) return;
    pose(g,x,y,Math.atan2(y-ty,x-tx)+Math.PI/2);
    g.globalAlpha*=alpha;
    g.globalCompositeOperation='lighter';
    // Nested soft cones narrow into a hot centre. Break the outer edge
    // with traveling crescents, leaving the card face legible inside.
    for (let i=0;i<5;i++) {
      const width=1-i*.21;
      g.fillStyle=gradient(g,0,0,0,len,edge+'77',edge+'22',edge+'18',edge+'49');
      g.beginPath();g.moveTo(-top*width,0);g.lineTo(top*width,0);
      g.lineTo(hw*width,len);g.quadraticCurveTo(0,len+hw*.32*width,-hw*width,len);g.fill();
    }
    for (const side of [-1,1]) {
      g.strokeStyle=gradient(g,0,0,0,len,core,edge+'22',edge);
      g.lineWidth=1.8;
      g.beginPath();g.moveTo(side*top,0);g.lineTo(side*hw,len);g.stroke();
    }
    for (let i=0;i<3;i++) {
      const u=1-(t*.0009+i/3)%1, r=top+(hw-top)*u;
      g.beginPath();g.ellipse(0,len*u,r,r*.21,0,.17,Math.PI-.17);
      g.strokeStyle=edge+'be';g.lineWidth=1.8;g.stroke();
    }
    const width=2+charge*6;
    g.fillStyle=gradient(g,-width,0,width,0,edge+'00',core,edge+'00');
    g.fillRect(-width,0,width*2,len);
    for(let i=0;i<24;i++) {
      const u=1-(t*(.00048+i*.000019)+i*.615)%1;
      const r=top+(hw-top)*u;
      const dx=r*Math.sin(i*7+t*.002)*.9;
      g.fillStyle=core;g.fillRect(dx,u*len,1+i%2,2+i%5);
    }
    halo(g,0,0,top*2.7,edge); oval(g,0,0,top,top*.33,core);
    g.restore();
    pose(g,tx,ty,Math.atan2(y-ty,x-tx)+Math.PI/2,1,.32);g.globalAlpha*=alpha;
    halo(g,0,0,hw*1.55,edge+'cf');
    oval(g,0,0,hw,hw,null,core,2);
    for(let i=0;i<3;i++){
      const a=t*.004+tau*i/3;
      g.beginPath();g.arc(0,0,hw+9,a,a+1.5);g.lineWidth=4;g.strokeStyle=edge;g.stroke();
    }
    g.restore();
  }
  return { hold:()=>active?.hold, fusion, in3D:style=>active?.style===style, beast, warm, ready3D, loaded, enter, frame, artillery, saucer, shark, warmHammer, hammer, hammerArc, bird, wolf, kraken, sword, beacon };
})();
