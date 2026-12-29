const {test,expect}=require('@playwright/test');
const {VERSION:map}=require('../../public/vault/map');
test.use({launchOptions:require('./last-train-webgl')});

async function addTestBot(page){
  await expect(page.locator("#panel #add")).toHaveCount(0);
  await page.click('#players');
  await expect(page.locator("#bots")).toHaveText("Normal ⇄");
  const current=await page.locator('#members .member').count();
  await page.click('#add');
  await expect(page.locator('#members .member')).toHaveCount(current+1);
  await page.getByRole('button',{name:'Close players'}).click();
}

// A poll may still be in flight when a test ends.
test.afterEach(({page})=>page.unrouteAll({behavior:'ignoreErrors'}));

test('signed-in entry shows the court while loading and hands off to live 3D',async({page})=>{
  await page.setViewportSize({width:852,height:294});
  await page.route('**/api/platform',route=>route.fulfill({json:{
    account:{id:'player',nick:'Sky',eq:{av:'fox'},pts:0},config:{enabled:true}
  }}));
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  await page.route('**/vault/world.js',async route=>{await gate;await route.continue()});
  await page.goto('/vault.html',{waitUntil:'commit'});
  try{
    await expect(page.locator('#app')).toHaveCSS('background-image',/lobby\.webp/);
    await expect(page.locator('#sky')).toHaveCSS('opacity','0');
    await page.evaluate(()=>{const cover=new Image();cover.src='/vault/lobby.webp';return cover.decode()});
  }finally{release()}
  await expect(page.locator('#create')).toBeVisible();
  await expect(page.locator('#name')).toHaveCount(0);
  await expect(page.locator('#sky')).toHaveAttribute('data-ready','yes',{timeout:60000});
  await expect(page.locator('#sky')).toHaveCSS('opacity','1');
  await expect(page.locator('#labels [data-loaded=yes]')).toHaveCount(1);
});

test('Vault Rush landscape gate, shared team lobby and 3D run', async({page,request},info)=>{
  // Five WebGL screenshots can take over two minutes under software rendering.
  test.setTimeout(180000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/vault.html');
  await expect(page.locator('#rotate-game')).toBeVisible();
  await page.setViewportSize({width:852,height:393});
  await expect(page.locator('#rotate-game')).toBeHidden();
  await expect(page.locator('#labels [data-loaded=yes]')).toHaveCount(1);
  const shot=async name=>page.screenshot({path:info.outputPath(name+'.png')});
  await shot('entry');
  await page.locator('#name').fill('Sky');
  await page.locator('#create').click();
  await expect(page.locator('#mode')).toBeDisabled();
  await expect(page.locator('#mode')).toHaveText('Solo run');
  await expect(page.getByRole('button',{name:'Join voice'}).locator('svg')).toBeVisible();
  await expect(page.locator('#voice [data-state=leave]')).toBeHidden();
  await shot('solo');
  const code=await page.locator('#roomCode').innerText();
  const post=async data=>(await request.post('/api/vault',{data:{code,...data}})).json();
  const guest=await post({action:'join',name:'Riley'});
  const seat={pid:guest.meId,tok:guest.tok};
  await expect(page.locator('#mode')).toBeEnabled();
  await page.locator('#mode').click();
  await expect(page.locator('#mode')).toContainText('Teams');
  await expect(page.locator('#labels [data-loaded=yes]')).toHaveCount(2);
  await shot('team');
  await page.locator('#start').click();
  await expect(page.locator('#stats')).toContainText('Jade');
  const r=await post({...seat,action:'state'});
  expect(r.team).toBe(true);
  await page.waitForTimeout(3200);
  await shot('run');
  await page.keyboard.down('s');
  await expect.poll(async()=>(await post({...seat,action:'state'})).players[0].z).toBeGreaterThan(4);
  await page.keyboard.up('s');
  await page.locator('#jump').click();
  await page.locator('#punch').click();
  await expect.poll(async()=>(await post({...seat,action:'state'})).players[0].swing).toBeTruthy();
  await shot('bridge');
  await expect(page.locator('#block')).toHaveCount(0);
  const peek=page.locator('#behind');
  await peek.hover();
  await page.mouse.down();
  await expect(peek).toHaveText('Rear');
  await page.mouse.up();
  await expect(peek).toHaveText('Peek');
  expect(errors).toEqual([]);
});

test('Vault selection wakes the server before room creation and the lobby tracks readiness',async({page},info)=>{
  await page.route('**/health',r=>r.fulfill({json:{ok:true}}));
  await page.setViewportSize({width:780,height:360});
  let probes=0,release;
  const permit=new Promise(resolve=>{release=resolve});
  await page.route('**/api/vault?health=1',async route=>{
    probes++;
    if(probes>1)await permit;
    return route.fulfill({json:probes===1?{authenticated:false,status:'timeout'}:{authenticated:true,protocol:1,map}});
  });
  await page.goto('/?games=1');
  expect(probes).toBe(0);
  await page.locator('.vault-card').click();
  await expect.poll(()=>probes,{timeout:30000}).toBe(1);
  await page.locator('#name').fill('River');
  await page.locator('#create').click();
  const badge=page.locator('#serverStatus');
  await expect(badge).toContainText('Reconnecting');
  await expect(page.locator('#start')).toBeDisabled();
  release();
  await expect(badge).toHaveText('Server ready',{timeout:15000});
  await addTestBot(page);
  await expect(page.locator('#mode')).toBeEnabled();
  await expect(badge).toHaveText('Server ready');
  expect(probes).toBe(2);
  await page.screenshot({path:info.outputPath('ready.png')});
  await page.locator('#start').click();
  await expect(badge).toBeHidden();
});

test('a second finger jumps while the joystick remains held',async({page,browserName},info)=>{
  test.skip(browserName!=='chromium','Uses Chromium multi-touch emulation');
  await page.setViewportSize({width:740,height:320});
  const client=await page.context().newCDPSession(page);
  await client.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:3});
  const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
  await page.goto('/vault.html');
  await page.locator('#name').fill('Sky');
  await page.locator('#create').click();
  await page.locator('#start').click();
  await expect(page.locator('#stats')).toContainText('Score');
  await page.waitForTimeout(3100);
  const stick=await page.locator('#stick').boundingBox(),jump=await page.locator('#jump').boundingBox();
  const left={id:1,x:stick.x+stick.width/2,y:stick.y+stick.height*.18};
  const right={id:2,x:jump.x+jump.width/2,y:jump.y+jump.height/2};
  const moves=[];
  page.on('request',req=>{
    if(req.url().endsWith('/api/vault')){
      const input=req.postDataJSON()?.input;
      if(input)moves.push(input);
    }
  });
  await touch('touchStart',left);
  await touch('touchStart',left,right);
  await touch('touchEnd',right);
  await expect.poll(()=>moves.some(m=>m.z<-.9&&m.actions?.some(a=>a.op==='jump'))).toBe(true);
  await expect.poll(()=>moves.length).toBeGreaterThan(2);
  expect(moves.at(-1).z).toBeLessThan(-.9);
  await touch('touchEnd');
  await expect.poll(()=>moves.at(-1)?.z).toBe(0);
  await page.screenshot({path:info.outputPath('touch.png')});
});

test('first person turns a held movement vector and chase view keeps the heading',async({page},info)=>{
  await page.setViewportSize({width:852,height:393});
  const errors=[],moves=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',req=>{
    if(req.url().endsWith('/api/vault')&&req.postDataJSON()?.input)moves.push(req.postDataJSON().input);
  });
  await page.goto('/vault.html');
  await page.locator('#name').fill('Sky');
  await page.locator('#create').click();
  await page.locator('#start').click();
  const button=page.locator('#cameraMode');
  await expect(button).toHaveText('1P');
  await expect(page.locator('#labels span:visible')).toHaveCount(0);
  await page.keyboard.down('w');
  await expect.poll(()=>moves.at(-1)?.z).toBe(-1);
  await page.mouse.move(320,190);
  await page.mouse.down();
  await page.mouse.move(546,190);
  await page.mouse.up();
  await expect.poll(()=>moves.at(-1)?.x).toBeGreaterThan(.99);
  await page.keyboard.up('w');
  await expect.poll(()=>moves.at(-1)?.x).toBe(0);
  await page.screenshot({path:info.outputPath('turned.png')});
  await page.locator('#menu').click();
  await button.click();
  await expect(button).toHaveText('3P');
  await page.keyboard.down('w');
  await expect.poll(()=>moves.at(-1)?.x).toBeGreaterThan(.99);
  await page.keyboard.up('w');
  await page.screenshot({path:info.outputPath('chase.png')});
  await page.keyboard.press('v');
  await expect(button).toHaveText('1P');
  expect(errors).toEqual([]);
});

test('hold to smash, in-game questions, settings and the Guardian act',async({page},info)=>{
  test.setTimeout(180000);
  await page.setViewportSize({width:740,height:340});
  await page.emulateMedia({reducedMotion:'reduce'});
  const errors=[],ops=[];
  let stage='';
  page.on('pageerror',err=>errors.push(err.message));
  page.on('dialog',d=>{errors.push('browser dialog');d.dismiss()});
  await page.route('**/api/vault',async route=>{
    const body=route.request().postDataJSON();
    for(const a of body?.input?.actions||[])ops.push(a.op);
    const response=await route.fetch(),room=await response.json();
    if(stage&&room.phase==='run'){
      const left=stage==='guard'?100000:stage==='late'?30000:10000,me=room.players[0];
      // Hold the staged telegraph between polls so client prediction cannot KO the fixture.
      for(const [i,bot] of room.players.slice(1).entries())Object.assign(bot,{x:12,z:i*3,dx:0,dz:0,stun:room.now+2000});
      Object.assign(room,{end:room.now+left,start:room.now+left-240000,tick:room.now-20});
      room.world.guards=[{x:me.x,z:me.z-7,angle:0,mode:'wind',kind:'golden',skill:'judgment',zones:[{x:me.x,z:me.z,r:3.8}],at:room.now-580,until:room.now+1560,hp:142,lives:2,target:me.id,steps:0}];
      Object.assign(me,{bag:120,crown:0,...(stage==='guard'&&{hp:25,hit:room.now,safe:0,ko:0})});
      if(stage==='results'){
        room.phase='results';
        room.players.forEach((p,i)=>Object.assign(p,{bag:0,crown:0,score:900-i*200,st:{hits:4+i*2,kos:i,best:300-i*50}}));
      }
    }
    await route.fulfill({response,json:room});
  });
  await page.goto('/vault.html');
  await page.locator('#name').fill('Sky');
  await page.locator('#create').click();
  await page.click('#players');
  for(const n of [2,3]){await page.locator('#add').click();await expect(page.locator('.party small')).toContainText(n+'/12')}
  await expect(page.locator('#labels [data-loaded=yes]')).toHaveCount(3);
  await page.locator('#bots').click();
  await expect(page.locator('#bots')).toHaveText('Easy ⇄');
  await page.getByRole('button',{name:'Close players'}).click();
  await page.locator('#start').click();
  await expect(page.locator('#banner')).toContainText('Sneak in',{timeout:20000});
  await page.locator('#punch').hover();
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await expect.poll(()=>ops.includes('charge')&&ops.includes('smash')).toBe(true);
  await page.locator('#menu').click();
  await page.locator('#settings').click();
  await expect(page.locator('#optMotion')).not.toBeChecked(); // Reduced motion starts gentle.
  await page.locator('#options .primary').click();
  // Exercise controls after dialogs and keep the seat active on software WebGL.
  await page.keyboard.press('Space');
  await page.locator('#menu').click();
  await page.locator('#leave').click();
  await expect(page.locator('#ask')).toBeVisible();
  await page.locator('#ask button').first().click();
  await expect(page.locator('#ask')).toBeHidden();
  stage='guard';
  await page.keyboard.press('Space');
  await expect(page.locator('#banner')).toContainText('Summon a Guardian');
  await expect(page.locator('#healthText')).toHaveText('25');
  await expect(page.locator('#health')).toHaveAttribute('data-low','1');
  await expect(page.locator('#labels span[data-hp]')).toHaveCount(3);
  await expect(page.locator('#labels span[data-hp] i').first()).toHaveText('25 HP');
  await expect(page.locator('#labels span[data-hp] em').first()).toHaveText('120 G');
  await expect(page.locator('#sackText')).toContainText('×1.25');
  await expect(page.locator('#hunted')).toBeVisible();
  await expect(page.locator('#bossHealth')).toHaveText('2 ♥ · 142/150');
  await expect(page.locator('#pursuit')).toContainText('Divine Judgment');
  await expect(page.locator('#range')).toHaveText(/Here|[0-9]+ m/);
  await page.screenshot({path:info.outputPath('guardian.png')});
  const [mapBox,navBox,place,score,kos,menuBox]=await page.evaluate(()=>
    ['radar','compass','placement','points','koCount','menu'].map(id=>document.getElementById(id).getBoundingClientRect().toJSON()));
  expect(Math.abs(mapBox.top-menuBox.top)).toBeLessThan(2);
  expect(Math.abs(navBox.top-menuBox.top)).toBeLessThan(2);
  expect(place.right).toBeLessThanOrEqual(score.left);
  expect(place.right).toBeLessThanOrEqual(kos.left);
  expect(place.top).toBeLessThanOrEqual(score.top);
  expect(place.bottom).toBeGreaterThanOrEqual(kos.bottom);
  expect(score.bottom).toBeLessThanOrEqual(kos.top);
  expect(score.right).toBeLessThanOrEqual(menuBox.left);
  // Thumbs, map and messages must never overlap on a small phone.
  const boxes=await page.evaluate(()=>['stick','moves','radar','hint','menu'].map(id=>{const {x,y,right,bottom}=document.getElementById(id).getBoundingClientRect();return {id,x,y,right,bottom}}));
  for(const [i,a] of boxes.entries()){
    expect(a.x>=0&&a.y>=0&&a.right<=740&&a.bottom<=340,a.id).toBe(true);
    for(const b of boxes.slice(i+1))expect(a.right<=b.x||b.right<=a.x||a.bottom<=b.y||b.bottom<=a.y,a.id+' over '+b.id).toBe(true);
  }
  stage='late';
  await expect(page.locator('#goal')).toHaveText('Bank');
  await expect(page.locator('#compass #finalClock')).toContainText('30 seconds');
  await expect(page.locator('#heading')).toHaveCount(0);
  const timer=await page.locator('#finalClock').boundingBox();
  expect(timer.x).toBeGreaterThanOrEqual(navBox.x+navBox.width/2);
  expect(timer.x+timer.width).toBeLessThanOrEqual(navBox.right);
  expect(timer.y+timer.height).toBeLessThanOrEqual(navBox.bottom);
  stage='countdown';
  await expect(page.locator('#finalClock')).toHaveText(/^(10|9|8)$/);
  await page.screenshot({path:info.outputPath('countdown.png')});
  stage='results';
  await expect(page.locator('#winner')).toHaveText('Sky wins!');
  await expect(page.locator('#knockouts')).toContainText('2 KO+300 gold');
  await expect(page.locator('#awards')).toContainText('Biggest haul');
  await expect(page.locator('#panel .primary')).toBeInViewport();
  await page.screenshot({path:info.outputPath('results.png')});
  await page.unrouteAll({behavior:'wait'});
  expect(errors).toEqual([]);
});

test('Start stays locked across 502s, rejected allocation and recovery',async({page})=>{
  await page.setViewportSize({width:780,height:360});
  let awake=false,started=0;
  await page.route('**/health',r=>r.fulfill({json:{ok:true}}));
  await page.route('**/api/vault?health=1',r=>r.fulfill({json:awake?{authenticated:true,protocol:1,map}:{authenticated:false,status:'server-502'}}));
  await page.route('**/api/vault',r=>{
    if(r.request().postDataJSON().action==='start'&&++started===1){
      awake=false;
      return r.fulfill({status:503,json:{error:'Server unavailable'}});
    }
    return r.continue();
  });
  await page.goto('/vault.html');
  await page.locator('#name').fill('River');
  await page.locator('#create').click();
  const start=page.locator('#start');
  await expect(start).toBeDisabled();
  await start.evaluate(b=>{b.click();b.click()});
  expect(started).toBe(0);
  awake=true;
  await expect(start).toBeEnabled();
  await start.click();
  await expect(page.locator('#serverStatus')).toContainText('Reconnecting');
  await expect(start).toBeDisabled();
  await expect(page.locator('#controls')).toBeHidden();
  awake=true;
  await expect(start).toBeEnabled();
  await start.click();
  await expect(page.locator('#controls')).toBeVisible();
  expect(started).toBe(2);
});

test('a warm lobby checks before reporting readiness and refreshes only while open',async({page})=>{
  await page.route('**/wake-test',route=>route.fulfill({contentType:'text/html',body:'<button id="badge"></button>'}));
  let probes=0,release;
  const gate=new Promise(resolve=>{release=resolve});
  await page.route('**/api/vault?health=1',async route=>{
    probes++;
    await gate;
    await route.fulfill({json:{authenticated:true,protocol:1,map}});
  });
  await page.goto('/wake-test');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.clock.install();
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
  await page.evaluate(async()=>{
    const {lobbyStatus}=await import('/vault/readiness.js');
    lobbyStatus(document.querySelector('#badge'));
    window.exitLobby=()=>lobbyStatus(null);
  });
  const badge=page.locator('#badge');
  await expect(badge).toHaveText('Checking server');
  release();
  await expect(badge).toHaveText('Server ready');
  await page.clock.fastForward(30000);
  await expect.poll(()=>probes).toBe(2);
  await expect(badge).toHaveText('Server ready');
  await page.evaluate(()=>window.exitLobby());
  await page.clock.fastForward(20*60*1000);
  expect(probes).toBe(2);
});

test('lobby redraws cannot postpone wake retries or unlock Start after timeout',async({page})=>{
  await page.route('**/health',r=>r.fulfill({json:{ok:true}}));
  await page.route('**/wake-test',route=>route.fulfill({contentType:'text/html',body:'<button id="start"></button><button id="badge"></button>'}));
  let probes=0;
  await page.route('**/api/vault?health=1',route=>{
    probes++;
    return route.fulfill({json:{authenticated:false,status:'timeout'}});
  });
  await page.goto('/wake-test');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.clock.install();
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
  await page.evaluate(async()=>{
    const {lobbyStatus}=await import('/vault/readiness.js');
    window.redraw=()=>{
      const old=document.querySelector('#badge');
      old.replaceWith(old.cloneNode());
      lobbyStatus(document.querySelector('#badge'));
    };
    window.redraw();
  });
  await expect.poll(()=>probes).toBe(1);
  await page.waitForLoadState('networkidle');
  for(let i=0;i<5;i++){
    await page.clock.fastForward(1000);
    await page.evaluate(()=>window.redraw());
  }
  await expect.poll(()=>probes,{timeout:2500}).toBe(2);
  const start=page.locator('#start');
  await expect(start).toBeDisabled();
  await page.clock.fastForward(85000);
  await expect(start).toBeDisabled();
  await expect(page.locator('#badge')).toHaveText('Retry server');
  await expect(page.locator('#badge')).toBeEnabled();
  const before=probes;
  await page.clock.fastForward(15000);
  await expect.poll(()=>probes).toBeGreaterThan(before);
  await expect(start).toBeDisabled();
});

test('an incompatible map or failed authentication cannot enable Start',async({page})=>{
  let probes=0;
  await page.route('**/wake-test',r=>r.fulfill({contentType:'text/html',body:'<button id="start"></button><button id="badge"></button>'}));
  await page.route('**/api/vault?health=1',r=>r.fulfill({json:{authenticated:++probes!==2,protocol:1,map:probes===1?map-1:map}}));
  await page.goto('/wake-test');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.evaluate(async()=>{
    const {lobbyStatus,recheck}=await import('/vault/readiness.js');
    lobbyStatus(document.querySelector('#badge'));
    window.recheck=recheck;
  });
  await expect(page.locator('#badge')).toContainText('Reconnecting');
  await expect(page.locator('#start')).toBeDisabled();
  await page.evaluate(()=>window.recheck());
  await expect.poll(()=>probes).toBe(2);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('#start')).toBeDisabled();
  await page.evaluate(()=>window.recheck());
  await expect(page.locator('#start')).toBeEnabled();
});

test('fast clicks, Shift clicks, pinches and right clicks never zoom or highlight the page',async({page})=>{
  await page.setViewportSize({width:844,height:390});
  await page.goto('/vault.html');
  await page.fill('#name','Sky');
  await page.locator('#name').selectText();
  expect(await page.locator('#name').evaluate(el=>el.selectionEnd-el.selectionStart)).toBe(3);
  await page.locator('#create').click();
  await expect(page.locator('#start')).toBeEnabled();
  await page.locator('#start').click();
  await expect(page.locator('#jump')).toBeVisible({timeout:15000});
  await page.mouse.dblclick(420,200);
  await page.mouse.click(420,30);
  await page.keyboard.down('Shift');await page.mouse.click(120,300);await page.mouse.click(500,340);await page.keyboard.up('Shift');
  await page.mouse.dblclick(330,33);
  expect(await page.evaluate(()=>String(getSelection()))).toBe('');
  const blocked=await page.evaluate(()=>[
    new WheelEvent('wheel',{ctrlKey:true,deltaY:-90,bubbles:true,cancelable:true}),
    new Event('gesturestart',{bubbles:true,cancelable:true}),
    new MouseEvent('contextmenu',{bubbles:true,cancelable:true}),
  ].map(e=>!document.getElementById('look').dispatchEvent(e)));
  expect(blocked).toEqual([true,true,true]);
  // Real fingers still steer and jump.
  await page.evaluate(()=>document.exitPointerLock());
  await expect(page.locator('#stick')).toBeVisible();
  const box=await page.locator('#stick').boundingBox(),jump=await page.locator('#jump').boundingBox();
  const cdp=await page.context().newCDPSession(page),point=(id,x,y)=>({id,x,y});
  const x=box.x+box.width/2,y=box.y+box.height/2,jx=jump.x+jump.width/2,jy=jump.y+jump.height/2;
  const taps=page.evaluate(()=>new Promise(r=>{const got=[];for(const id of ['stick','jump'])document.getElementById(id).addEventListener('pointerdown',()=>{got.push(id);if(got.length===2)r(got)})}));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(1,x,y)]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(1,x,y),point(2,jx,jy)]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(1,x-30,y),point(2,jx+30,jy)]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  expect(await taps).toEqual(['stick','jump']);
  expect(await page.evaluate(()=>visualViewport.scale)).toBe(1);
});

test('the stick follows the left thumb, a held punch still aims, and the mouse plays like a shooter',async({page},info)=>{
  await page.setViewportSize({width:844,height:390});
  // Report each move the page sends: which way it faces and which buttons it used.
  const sent=[];
  page.on('request',r=>{if(r.url().includes('/api/vault')&&r.method()==='POST'){const b=r.postDataJSON();if(b?.input)sent.push(b.input)}});
  await page.goto('/vault.html');
  await page.fill('#name','Sky');await page.locator('#create').click();
  await expect(page.locator('#start')).toBeEnabled();await page.locator('#start').click();
  await expect(page.locator('#hint')).toBeVisible({timeout:15000});await page.waitForTimeout(3600);
  const mid=async id=>{const b=await page.locator(id).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,r:b.width/2}};
  const four={};for(const id of ['#punch','#jump','#slide'])four[id]=await mid(id);
  expect(four['#jump'].x).toBeCloseTo(four['#slide'].x);
  expect(four['#jump'].y).toBeLessThan(four['#punch'].y);
  expect(four['#slide'].y).toBeGreaterThan(four['#punch'].y);
  expect(four['#slide'].x).toBeGreaterThan(four['#punch'].x);
  expect(four['#punch'].r).toBeGreaterThan(four['#jump'].r);
  for(const id of ['#jump','#slide']){
    const gap=Math.hypot(four[id].x-four['#punch'].x,four[id].y-four['#punch'].y)-four[id].r-four['#punch'].r;
    expect(gap).toBeGreaterThan(4);expect(gap).toBeLessThan(20);
    expect(four[id].y+four[id].r).toBeLessThanOrEqual(390);
  }
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,...at)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:at.map(([id,x,y])=>({id,x,y}))});
  // Left thumb lands well away from the resting stick.
  await touch('touchStart',[1,250,240]);
  const stick=await mid('#stick');
  expect(Math.abs(stick.x-250)).toBeLessThan(4);expect(Math.abs(stick.y-240)).toBeLessThan(4);
  await touch('touchMove',[1,250,190]);
  await expect.poll(()=>sent.at(-1)?.z).toBeLessThan(-.5);
  await touch('touchEnd');
  await expect.poll(()=>sent.at(-1)?.z).toBe(0);
  // Drag while holding Punch: the view turns, and letting go still attacks.
  const p=four['#punch'],before=sent.at(-1)?.face??0;
  await touch('touchStart',[2,p.x,p.y]);
  await touch('touchMove',[2,p.x-20,p.y]);await touch('touchMove',[2,p.x-90,p.y]);
  await touch('touchEnd');
  await expect.poll(()=>sent.some(i=>i.actions?.some(a=>['punch','smash'].includes(a.op))||['punch','smash'].includes(i.op))).toBe(true);
  await expect.poll(()=>Math.abs((sent.at(-1)?.face??0)-before)).toBeGreaterThan(.2);
  // Mouse: a plain click takes the pointer, then the buttons fight.
  await page.mouse.click(420,150);
  await expect.poll(()=>page.evaluate(()=>document.pointerLockElement?.id)).toBe('look');
  await expect(page.locator('#stick')).toBeHidden();
  const count=()=>sent.flatMap(i=>i.actions||[]).filter(a=>a.op==='punch').map(a=>a.seq).at(-1)||0,last=count();
  // Let the touch attack settle before sending one quick mouse click.
  await expect(page.locator('#punch')).toBeEnabled();
  await page.mouse.click(420,150);
  await expect.poll(count).toBeGreaterThan(last);
  const punch=sent.flatMap(i=>i.actions||[]).find(a=>a.seq===count());
  expect(Number.isFinite(punch.face)).toBe(true);
  await page.screenshot({path:info.outputPath('mouse.png')});
  await page.evaluate(()=>document.exitPointerLock());
  await expect(page.locator('#stick')).toBeVisible();
});

test('two full slots show Swap and an explicit Replace at a third crate',async({page},info)=>{
  await page.setViewportSize({width:844,height:390});
  const crate=require('../../public/vault/map').crates[4];
  const sent=new Set();
  await page.route('**/api/vault',async route=>{
    for(const a of route.request().postDataJSON().input?.actions||[])sent.add(a.op);
    const response=await route.fetch(),room=await response.json();
    if(room.phase==='run')Object.assign(room.players[0],{
      x:crate.x,z:crate.z,item:'medkit',ammo:1,spare:'hammer',spareAmmo:4,hp:67
    });
    await route.fulfill({response,json:room});
  });
  await page.goto('/vault.html');
  await page.fill('#name','Sky');
  await page.locator('#create').click();
  await page.locator('#start').click();
  await expect(page.locator('#grab')).toHaveText('Deploy');
  await expect(page.locator('#swap')).toContainText('Swap4');
  await expect(page.locator('#equipped i svg')).toBeVisible();
  await expect(page.locator('#swap i svg')).toBeVisible();
  await expect(page.locator('#swap b svg')).toBeVisible();
  await expect(page.locator('#replace')).toBeVisible();
  await expect(page.locator('#app')).toHaveClass(/illustrated/);
  await page.waitForTimeout(3900);
  await page.screenshot({path:info.outputPath('slots.png')});
  await page.locator('#swap').click();
  await expect.poll(()=>sent.has('swap')).toBe(true);
  await page.keyboard.press('r');
  await expect.poll(()=>sent.has('replace')).toBe(true);
  // Drain the in-flight state poll before Playwright closes the page.
  await page.unrouteAll({behavior:'wait'});
});

test('a stale lobby refreshes once per newer map and retains the saved seat',async({page})=>{
  const url='/stale-vault-test';
  let visits=0;
  await page.route('**'+url,r=>{
    visits++;
    return r.fulfill({contentType:'text/html',body:`<button id="badge"></button><button id="start" disabled></button>
      <script src="/vault/map.js"></script><script type="module">
      import {lobbyStatus} from '/vault/readiness.js';
      if(!sessionStorage.getItem('seeded')){localStorage.setItem('vr-seat','saved');sessionStorage.setItem('seeded','1')}
      lobbyStatus(document.querySelector('#badge'));
      </script>`});
  });
  await page.route('**/api/vault?health=1',r=>r.fulfill({json:{authenticated:true,protocol:1,map:map+1}}));
  await page.goto(url,{waitUntil:'commit'});
  await expect.poll(()=>visits).toBe(2);
  await expect(page.locator('#badge')).toHaveText('Refresh game');
  await expect(page.locator('#start')).toBeDisabled();
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForLoadState('networkidle');
  expect(visits).toBe(2);
  expect(await page.evaluate(()=>localStorage.getItem('vr-seat'))).toBe('saved');
});

test('timeout wakes Render but only signed recovery unlocks Start',async({page})=>{
  let wakes=0,ready=false;
  await page.route('**/wake-test',r=>r.fulfill({contentType:'text/html',body:'<button id="badge"></button><button id="start"></button>'}));
  await page.route('**/health',r=>{wakes++;return r.fulfill({json:{ok:true}})});
  await page.route('**/api/vault?health=1',r=>r.fulfill({json:ready?{authenticated:true,protocol:1,map}:{authenticated:false,status:'timeout'}}));
  await page.goto('/wake-test');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.evaluate(async()=>{(await import('/vault/readiness.js')).lobbyStatus(document.querySelector('#badge'))});
  await expect.poll(()=>wakes).toBe(1);
  await expect(page.locator('#start')).toBeDisabled();
  ready=true;
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect(page.locator('#start')).toBeEnabled();
  expect(wakes).toBe(1);
});

test('a slow signed check wakes the sleeping server before the request times out',async({page})=>{
  let release,wakes=0;
  const gate=new Promise(resolve=>{release=resolve});
  await page.route('**/wake-test',r=>r.fulfill({contentType:'text/html',body:'<button id="badge"></button><button id="start"></button>'}));
  await page.route('**/health',r=>{wakes++;return r.fulfill({json:{ok:true}})});
  await page.route('**/api/vault?health=1',async r=>{
    await gate;
    await r.fulfill({json:{authenticated:true,protocol:1,map}});
  });
  await page.goto('/wake-test');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.evaluate(async()=>{(await import('/vault/readiness.js')).lobbyStatus(document.querySelector('#badge'))});
  await expect.poll(()=>wakes,{timeout:5000}).toBe(1);
  await expect(page.locator('#start')).toBeDisabled();
  release();
  await expect(page.locator('#start')).toBeEnabled();
});

test('gear reuse isolates simultaneous players, resets throws and bounds idle models',async({page})=>{
  await page.route('**/pool-check',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
  await page.goto('/pool-check');
  const result=await page.evaluate(async()=>{
    const {equipment,stash,frameStats}=await import('/vault/reuse.js');
    const {Group}=await import('/vendor/three-0.170.0.module.min.js');
    let built=0;
    const gear=equipment(()=>{
      built++;
      const item=new Group(),hinge=new Group();
      hinge.name='hinge';item.add(hinge);return item;
    },4);
    gear.warm('spear');
    const a=gear.acquire('spear'),b=gear.acquire('spear');
    const holder=new Group();
    holder.add(a,b);
    a.scale.set(7.4,7.4,3);a.position.z=4;a.rotation.z=2;
    gear.release(a);
    const hand=gear.acquire('spear',true),again=gear.acquire('spear');
    const evicted=[],models=stash(2,m=>evicted.push(m));
    models.put('fox',1);models.put('fox',2);models.put('fox/hat',3);
    const stats=frameStats();
    let now=1000;
    stats.sample(now);
    for(let i=0;i<60;i++)stats.sample(now+=i<56?16:42);
    const slow=[stats.p50,stats.p95,stats.slow];
    for(let i=0;i<60;i++)stats.sample(now+=16);
    return {
      built,reused:again===a,isolated:a!==b&&b.parent===holder&&a.parts[0]!==b.parts[0],
      reset:[a.position.z,a.rotation.z,a.scale.x,a.parent===null],
      flags:[hand.frustumCulled,a.frustumCulled],evicted,
      models:[models.take('fox'),models.take('fox/hat')],slow,recovered:!stats.slow
    };
  });
  expect(result).toEqual({built:1,reused:true,isolated:true,reset:[0,0,1,true],
    flags:[false,true],evicted:[1],models:[2,3],slow:[16,42,true],recovered:true});
});

test('both Guardian rigs track server attacks, armor loss, death and respawn',async({page})=>{
  await page.route('**/guardian-check',r=>r.fulfill({contentType:'text/html',body:
    '<!doctype html><script src="/vault/map.js"></script><script src="/vault/simulation.js"></script>'}));
  await page.goto('/guardian-check');
  for(const kind of ['golden','obsidian']){
    const result=await page.evaluate(async kind=>{
      const T=await import('/vendor/three-0.170.0.module.min.js');
      const {guardian}=await import('/vault/guardian.js');
      const {props}=await import('/vault/props.js');
      const scene=new T.Scene();
      const make=props(scene,{bevel:()=>new T.BoxGeometry(),M:{wood:{},panel:{}}},true);
      const o=guardian(scene,make,kind,true);
      if(!await o.ready)throw Error('Failed to load '+kind);
      const joint=name=>o.getObjectByName(name);
      const {jointMatrices}=await import('/vault/combat-work.js');
      jointMatrices(o.asset,true);
      const caps=[joint('Shoulder -1'),joint('Shoulder 1')];
      const g={x:1,z:1,angle:0,at:1000,until:2000,lives:3,hp:200,mode:'hunt',steps:0,
        target:'me',zones:[{x:1,z:1,r:3.05}]};
      function draw(now){
        o.update(g,now,now/1000,.016,'me');
        scene.updateMatrixWorld(true);
        scene.traverseVisible(node=>{
          if(!node.matrixWorld.elements.every(Number.isFinite))throw Error('Invalid pose '+node.name);
        });
      }
      draw(1000);
      const colors=[];
      o.traverse(n=>{if(n.isMesh&&n.material.vertexColors)colors.push(n.geometry.getAttribute('color').normalized)});
      const stages=[],sizes=[];
      for(const lives of [3,2,1]){
        g.lives=lives;draw(1000);
        stages.push([joint('Crest').visible,...caps.map(c=>c.visible)]);
        sizes.push(o.scale.x);
      }
      g.mode='wind';
      const poses=[];
      for(const skill of ['meteor','slam','rift']){
        g.skill=skill;draw(1900);
        poses.push(joint('Upper arm 1').rotation.x);
        g.mode='rest';draw(1170);g.mode='wind';
      }
      for(const skill of vaultSimulation.rotations[kind]){
        const cast=vaultSimulation.casts[skill];
        Object.assign(g,{kind,skill,mode:'wind',at:1000,until:1000+cast.wind,
          zones:Array.from({length:cast.line?6:skill==='barrage'?3:1},(_,i)=>({x:2+i,z:2,r:cast.r}))});
        draw(g.until-380);draw(g.until-60);
        {
          const castGroup=scene.getObjectByName('Guardian cast');
          const shards=castGroup.children.find(m=>m.isInstancedMesh);
          const full=shards.count;
          o.update(g,g.until-60,0,.016,'me',true);
          if(shards.count>=full)throw Error('Reduced motion should skip cast accents');
          draw(g.until-60);
          if(shards.count!==full)throw Error('Missing cast accents');
        }
        const lane=scene.getObjectByName('Guardian lane');
        const bounds=vaultSimulation.castLane(g);
        if(lane.visible!==!!bounds)throw Error('Incorrect lane '+skill);
        if(bounds){
          const pos=lane.geometry.attributes.position;
          if(Math.abs(pos.getX(0)-bounds.x-bounds.half)>.001||
            Math.abs(pos.getZ(0)-bounds.z-bounds.r)>.001)throw Error('Mismatched lane '+skill);
        }
        if(skill==='rocket'){
          const projectile=scene.getObjectByName('Guardian cast').getObjectByName('Fist -1');
          const shell=projectile.getObjectByProperty('isMesh',true);
          const position=node=>node.getWorldPosition(new T.Vector3());
          const expected=new T.Vector3();
          for(let node=shell;node!==projectile;node=node.parent)expected.applyMatrix4(node.matrix);
          expected.applyMatrix4(projectile.matrixWorld);
          if(!projectile.visible||joint('Fist -1').visible||
             position(shell).distanceTo(expected)>.01)throw Error('Detached glove lost its transform');
          draw(g.until+610);
          if(projectile.visible||!joint('Fist -1').visible)throw Error('Glove did not return');
        }
        if(skill==='beam'){
          const iris=joint('Iris'),head=joint('Helmet');
          if(!iris.rotation.z)throw Error('Iris did not charge');
          // Use the real forward lane, not the sideways geometry fixture above.
          g.cycle=0;
          vaultSimulation.startCast(g,{x:g.x,z:g.z+6},1000);
          const aim=ms=>{
            draw(g.until+ms);
            const direction=iris.getWorldDirection(new T.Vector3());
            const lane=vaultSimulation.castLane(g);
            const target=new T.Vector3(lane.x,.12,lane.z+vaultSimulation.beamFront(lane,ms));
            target.y+=vaultMap.floor(target);
            if(ms>=-270&&direction.dot(target.sub(iris.getWorldPosition(new T.Vector3())).normalize())<.999)
              throw Error('Iris misaligned with beam '+JSON.stringify({direction,target,ms}));
            return direction.y;
          };
          const down=aim(-520);
          if(down>-.9||head.rotation.x<.65)throw Error('Helmet must bow before firing');
          const middle=aim(-270);
          if(!(down<middle&&middle<aim(-60)))throw Error('Eye did not track the sweep');
        }
        g.mode='rest';g.at=g.until;draw(g.at+110);
        const fx=scene.getObjectByName('Guardian cast');
        if(!fx.visible)throw Error('No cast '+skill);
        {
          let layers=0;
          fx.traverseVisible(m=>{
            if(m.material?.isShaderMaterial)layers++;
            if(m.isInstancedMesh&&!m.instanceMatrix.array.slice(0,m.count*16).every(Number.isFinite))
              throw Error('Invalid particle '+skill);
          });
          if(layers<(skill==='barrage'?6:2))throw Error('Missing impact layers '+skill);
          draw(g.at+910);
          if(fx.visible)throw Error('Lingering impact '+skill);
        }
        g.mode='hunt';draw(g.at+1400);
        if(scene.getObjectByName('Guardian cast').visible||!joint('Fist -1').visible)throw Error('Uncleared '+skill);
      }
      delete g.kind;g.at=1000;g.until=2000;
      g.mode='hunt';draw(1000);
      const armor=joint('Helmet').getObjectByProperty('isMesh',true);
      const before=armor.material.emissive.r;
      g.hit=1000;draw(1001);
      const reacted=armor.material.emissive.r>before;
      if(kind==='obsidian'){
        const {duelRig,duelFrame}=await import('/vault/duel.js');
        const pose=duelRig(o),iris=joint('Iris'),helmet=joint('Helmet');
        const angles=new Set();
        for(const elapsed of [.3,.75,1.18,1.5,2.2]){
          draw(1600);
          pose(duelFrame('beam',elapsed),true,false);
          if(elapsed===1.5&&helmet.rotation.x<.25)throw Error('Missing beam bow');
          if(helmet.rotation.y||helmet.rotation.z)throw Error('Helmet twisted during beam');
          angles.add(iris.rotation.z);
        }
        pose(null,false,false);
        if(angles.size<3||iris.rotation.z!==0||iris.scale.x!==1)throw Error('Iris did not spin and reset');
      }
      g.lives=0;g.mode='dead';draw(1440);
      const fragments=scene.children.some(n=>n.isInstancedMesh&&n.visible);
      draw(2100);const hidden=scene.children.every(n=>!n.visible);
      o.update(null);g.mode='rise';g.lives=3;draw(3400);
      return {colors:colors.length>=12&&colors.every(Boolean),stages,smaller:sizes[0]>sizes[1]&&sizes[1]>sizes[2],
        skills:new Set(poses).size,reacted,fragments,hidden,restored:o.visible&&caps.every(c=>c.visible)};
    },kind);
    expect(result).toEqual({colors:true,stages:[[true,true,true],[false,false,true],[false,false,false]],
      smaller:true,skills:3,reacted:true,fragments:true,hidden:true,restored:true});
  }
});

test('Guardian preview plays all thirteen duels, slow motion and armor loss without a room',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push(m.text())});
  await page.setViewportSize({width:844,height:390});
  // Advance only the preview clock, independently of the runner's GPU speed.
  await page.addInitScript(()=>{
    let now=1000;
    performance.now=()=>now;
    window.requestAnimationFrame=cb=>{window.drawFrame=cb};
    window.step=ms=>window.drawFrame(now+=ms);
  });
  await page.goto('/vault/guardians.html');
  const label=page.locator('output');
  await expect(page.locator('nav')).toBeVisible();
  const step=ms=>page.evaluate(n=>window.step(n),ms);
  const press=name=>page.getByRole('button',{name,exact:true}).evaluate(button=>button.click());
  await step(16);
  for(const [name,wind,flight] of [
    ['Rocket Fist',1030,340],['Solar Barrage',1200,680],
    ['Bull Rush',1060,400],['Divine Judgment',1680,460],
    ['Crystal Eruption',1160,210],['Black Hole',1390,720],
    ['Shadow Blink',780,530],['Dimensional Rift',1720,550]
  ]){
    await press(name);
    await step(wind-320);
    await expect(label).toHaveText(name+' · Charging');
    await step(355);
    await expect(label).toHaveText(name+' · Strike');
    await step(flight+75);
    await expect(label).toHaveText(name+' · Impact');
    if(name==='Solar Barrage'||name==='Dimensional Rift'){
      await step(name==='Solar Barrage'?825:1155);
      await expect(label).toHaveText(name+' · Impact');
    }
    await step(3300);
    await expect(label).toContainText('3 lives');
  }
  await press('Titan Smash');
  await step(980);
  await expect(label).toHaveText('Titan Smash · Charging');
  await step(3500); // Simulate a stalled frame during the windup.
  await expect(label).toHaveText('Titan Smash · Strike');
  await step(350);
  await expect(label).toHaveText('Titan Smash · Impact');
  await press('Sound on');
  await press('Slow motion');
  await press('Void Beam');
  await step(1800);
  await expect(label).toHaveText('Void Beam · Charging');
  await step(3050);
  await step(500);
  await expect(label).toHaveText('Void Beam · Impact');
  await step(4800);
  await expect(label).toContainText('3 lives');
  await press('Slow motion');
  for(const [name,wind] of [['Slam',950],['Meteor',1500],['Rift',1250]]){
    await press(name);
    await step(wind-350);
    await expect(label).toHaveText(name+' · Charging');
    await step(385);
    await step(365);
    await expect(label).toHaveText(name+' · Impact');
    if(name==='Rift'){
      await step(60); // Contact pause.
      await step(240); // Golden is suspended above the crystals.
      await expect(label).toHaveText('Rift · Impact');
      await step(540);
      await expect(label).toHaveText('Rift · Recovery');
    }
    await step(2200);
    await expect(label).toContainText('3 lives');
  }
  // Interrupt the open portal before switching armor stages.
  await press('Rift');
  await step(1030);
  await press('Break armor');
  await step(350);
  await expect(label).toHaveText('Armor cracking');
  await step(150);
  await expect(label).toHaveText('Armor shattered');
  await step(1510);
  await expect(label).toContainText('2 lives');
  await press('Slow motion');
  await press('Break armor');
  await step(900);
  await expect(label).toHaveText('Armor cracking');
  await step(340);
  await expect(label).toHaveText('Armor shattered');
  await step(3800);
  await expect(label).toContainText('1 life');
  await press('Slow motion');
  // The launchers still work without either shoulder plate. Interrupt the
  // retracting fist to check the next animation gets a clean rig.
  await press('Sound off');
  await press('Solar Barrage');
  await step(1235);
  await step(730);
  await expect(label).toHaveText('Solar Barrage · Impact');
  await press('Rocket Fist');
  await step(1065);
  await step(365);
  await expect(label).toHaveText('Rocket Fist · Impact');
  await press('Break armor');
  await step(620);
  await expect(label).toHaveText('Core overload');
  await step(250);
  await expect(label).toHaveText('Final defeat');
  await step(1100);
  await expect(label).toHaveText('Core collapse');
  await step(800);
  await expect(label).toHaveText('Rebuilding');
  await step(640);
  await expect(label).toContainText('3 lives');
  for(const [width,height] of [[320,568],[390,844],[667,320],[844,390],[1150,800]]){
    await page.setViewportSize({width,height});
    await step(16);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(await page.evaluate(()=>document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);
  }
  expect(errors).toEqual([]);
});

test('Retina lobby stays sharp at 30 Hz and Auto recovers after a slow fight',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.addScriptTag({url:'/vault/simulation.js'});
  const result=await page.evaluate(async()=>{
    const {governor,renderDensity}=await import('/vault/world.js');
    const level=governor(2,()=>{});
    let ms=0;
    function sample(gap,count,lobby=false,auto=true){
      for(let i=0;i<count;i++)level.frame(ms+=gap,auto,lobby);
      return [level.tier,level.pressure,renderDensity(852,294,3,level.tier,lobby,level.pressure)];
    }
    const lobby=sample(1000/30,200,true);
    const fight=sample(1000/30,180);
    const stalled=sample(150,6);
    const recovery=sample(16,500);
    level.set(0);
    const low=sample(16,500,false,false);
    level.set(2);
    const high=sample(160,50,false,false);
    return {lobby,fight,stalled,recovery,low,high};
  });
  expect(result.lobby).toEqual([2,false,2.25]);
  expect(result.fight).toEqual([0,false,1.15]);
  expect(result.stalled[1]).toBe(true);
  expect(result.recovery).toEqual([2,false,1.85]);
  expect(result.low).toEqual([0,false,1.15]);
  expect(result.high).toEqual([2,false,1.85]);
});

test('automatic graphics reacts to repeated stalls and respects explicit quality',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.addScriptTag({url:'/vault/simulation.js'});
  const result=await page.evaluate(async()=>{
    const {governor}=await import('/vault/world.js');
    const changes=[],level=governor(2,n=>changes.push(n));
    let ms=0;
    const step=(dt,auto=true)=>level.frame(ms+=dt,auto);
    step(900);
    step(16);
    for(let i=0;i<4;i++)step(500);
    const before=level.tier;
    step(500);
    for(let i=0;i<8;i++)step(500,false);
    const locked=level.tier;
    for(let i=0;i<5;i++)step(180);
    return {before,locked,changes};
  });
  expect(result).toEqual({before:2,locked:1,changes:[1,0]});
});

test('boost pad lifts only on its own activation and honors reduced motion',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {accelerators}=await import('/vault/boost.js');
    const world=new T.Group();
    const update=accelerators(world,{add(){}},vaultMap.routes);
    const [arrows,lenses,trails]=world.children;
    const height=i=>arrows.instanceMatrix.array[16*i+13];
    const gold=i=>lenses.instanceColor.array[3*i]>lenses.instanceColor.array[3*i+2];
    const runner={...vaultMap.routes[0].pad,boost:11350};
    const other={...vaultMap.routes[1].pad,cache:7850,boost:11350};
    update(1,[runner,other],10300,false,0);
    const hit=height(0)>height(3)&&gold(0)&&!gold(3)&&trails.count>0;
    update(1,[],10400,true,0);
    const gentle=height(0)===height(3)&&gold(0)&&trails.count===0;
    update(1,[runner],11400,true,0);
    const reset=!gold(0);
    update(1,[],12000,false,13000);
    const demo=gold(0)&&!gold(3);
    return {hit,gentle,reset,demo};
  });
  expect(result).toEqual({hit:true,gentle:true,reset:true,demo:true});
});

test('mushrooms compress, launch, settle and keep each event on its own pad',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {mushrooms}=await import('/vault/mushrooms.js');
    const group=new T.Group(),update=mushrooms(group,false);
    const pads=[{x:0,z:0},{x:2.4,z:0}];
    const runner={...pads[1],y:1,vy:11,bouncePad:0,bounce:1000};
    const {count:idle}=group.getObjectByName('Launch rings');
    const rest=update(pads,[],900)[0];
    const down=update(pads,[runner],1048)[0];
    const [up,other]=update(pads,[],1161);
    const ring=group.getObjectByName('Launch rings'),sparks=group.getObjectByName('Spore trails');
    const fired=ring.count>0&&sparks.count>0;
    const fixed=group.getObjectByName('Pedestals').instanceMatrix.array[5]===1;
    const gentle=update(pads,[runner],1200,true)[0]===rest&&!ring.count&&!sparks.count;
    const reset=update(pads,[runner],1900)[0]===rest&&!ring.count&&!sparks.count;
    const both=update(pads,[{...runner,bounce:2000},{...runner,bounce:2000,bouncePad:1}],2161);
    const simultaneous=both[0]===up&&both[1]===up;
    update(null,[],2170);
    return {idle,fired,fixed,gentle,reset,simultaneous,motion:down<rest&&up>rest&&other===rest,
      cleared:group.children.every(m=>!m.count)};
  });
  expect(result).toEqual({idle:0,fired:true,fixed:true,gentle:true,reset:true,simultaneous:true,motion:true,cleared:true});
});

test('healing areas distinguish entry from recovery and stop at full health',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.addScriptTag({url:'/vault/simulation.js'});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {healingAreas}=await import('/vault/healing.js');
    const scene=new T.Scene(),camera=new T.PerspectiveCamera();
    const update=healingAreas(scene,false);
    const q={...vaultMap.springs[0],id:'one',y:0,hp:60,healing:0};
    const pad={owner:null,until:0};
    const field={...q,x:0,z:0,healing:1200};
    const mesh=name=>scene.getObjectByName(name);
    let now=900;
    function frame(players,gentle=false){
      update({players,world:{springs:[pad]}},now+=100,camera,gentle);
      return {
        bubbles:mesh('Spring barriers').count,
        height:mesh('Spring barriers').instanceMatrix.array[13],
        scale:[0,5,10].map(i=>mesh('Spring barriers').instanceMatrix.array[i]),
        waves:mesh('Healing waves').count,
        markerHeight:mesh('Winged markers').instanceMatrix.array[13],
        markers:mesh('Winged markers').count,
        lift:mesh('Emerald petals').instanceMatrix.array[13],
        crosses:mesh('Restoration').count,
        rays:mesh('Jade light').count,
        sparks:mesh('Spring motes').count
      };
    }
    const idle=frame([]),entry=frame([q]);
    pad.owner=q.id;q.healing=1200;
    const both=frame([q,field]),quiet=frame([q,field],true);
    pad.owner=null;q.healing=0;
    const hit=frame([q,field]);
    field.hp=vaultSimulation.HP;
    const full=frame([field,{...q,out:true,healing:1200}]);
    pad.until=now+10000;
    const cooldown=frame([]);
    now+=400;
    const folding=frame([]);
    const reduced=frame([],true);
    now+=500;
    const shut=frame([]);
    now=pad.until-100;
    const reopened=frame([]);
    const rise=frame([]);
    const crest=frame([]);
    const quietReady=frame([],true);
    pad.owner=q.id;q.healing=now;
    const claimed=frame([q]);
    pad.owner=null;q.healing=0;
    now=pad.until+1600;
    const settled=frame([]);
    update(null);
    return {idle,entry,both,quiet,hit,full,cooldown,folding,reduced,shut,reopened,rise,crest,quietReady,claimed,settled,hidden:!scene.children[0].visible};
  });
  expect(result.entry.markers).toBe(result.idle.markers-1);
  expect(result.entry.lift).toBeGreaterThan(result.idle.lift);
  expect(result.entry.crosses).toBe(0);
  expect(result.both.lift).toBeGreaterThan(result.entry.lift);
  expect(result.entry.bubbles).toBe(0);
  expect(result.both.bubbles).toBe(1);
  expect(result.quiet.bubbles).toBe(1);
  expect(result.quiet.scale[0]).toBeGreaterThan(1.85);
  expect(new Set(result.quiet.scale).size).toBe(1);
  expect(result.hit.bubbles).toBe(0);
  expect(result.cooldown.bubbles).toBe(1);
  expect(result.folding.bubbles).toBe(1);
  expect(result.folding.height).toBeLessThan(result.cooldown.height);
  expect(result.folding.scale[0]).toBeLessThan(result.cooldown.scale[0]);
  expect(new Set(result.folding.scale).size).toBe(1);
  expect(result.folding.lift).toBeLessThan(result.cooldown.lift);
  expect(result.reduced).toMatchObject({bubbles:0,sparks:0});
  expect(result.shut.bubbles).toBe(0);
  expect(result.cooldown.markers).toBe(result.idle.markers-1);
  expect(result.reopened.markers).toBe(result.idle.markers);
  expect(result.crest.markerHeight).toBeGreaterThan(result.rise.markerHeight);
  expect(result.crest.waves).toBeGreaterThan(result.idle.waves);
  expect(result.crest.sparks).toBeGreaterThan(result.idle.sparks);
  expect(result.crest.lift).toBeGreaterThan(result.idle.lift);
  expect(result.quietReady).toMatchObject({waves:result.idle.waves,rays:0,sparks:0});
  expect(result.claimed).toMatchObject({bubbles:1,markers:result.idle.markers-1});
  expect(result.settled).toMatchObject({waves:result.idle.waves,rays:0,sparks:result.idle.sparks});
  expect(result.both.rays).toBe(1); // No curtain around the first-person camera.
  expect(result.hit.crosses).toBeGreaterThan(0);
  expect(result.both.crosses).toBe(2*result.hit.crosses);
  expect(result.quiet).toMatchObject({crosses:0,sparks:0,rays:0});
  expect(result.full).toMatchObject({crosses:0,markers:result.idle.markers});
  expect(result.hidden).toBe(true);
});

test('medkit perimeter crystals survive mesh batching and react only during healing',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.addScriptTag({url:'/vault/simulation.js'});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {props}=await import('/vault/props.js');
    const station=props(new T.Scene(),{bevel:()=>new T.BoxGeometry(),M:{wood:{map:null},panel:{map:null,normalMap:null}}},true).station();
    const nodes=station.getObjectByProperty('isInstancedMesh',true);
    const s={x:1,y:0,z:1,angle:0,active:1000,fromX:0,fromY:1,fromZ:0};
    function sample(now,friendly,healing){
      station.pose(s,now,friendly,healing);
      return {y:nodes.instanceMatrix.array[13],color:nodes.material.color.getHex()};
    }
    return [sample(1100,true,false),sample(1300,true,true),sample(1800,false,false)];
  });
  expect(result[1].y).toBeGreaterThan(result[0].y);
  expect(result[2].y).toBe(result[0].y);
  expect(result[2].color).not.toBe(result[0].color);
});

test('first-person tool cues follow the simulation and reset on interrupted actions',async({page})=>{
  await page.goto('/vault/map.js');
  for(const url of ['/vault/map.js','/vault/simulation.js'])await page.addScriptTag({url});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {activations,itemPose}=await import('/vault/activation.js');
    const camera=new T.PerspectiveCamera(72,2,.08,260),fx=activations(camera,new T.Scene());
    const count=()=>camera.children.reduce((n,m)=>n+(m.visible?m.count:0),0);
    const events=[...['bomb','hook','net','mine','medkit','rocket'].map(usedKind=>({usedKind,used:1000})),
      {charge:600,throwAt:1600},{charge:600,rushDue:1600},{rushAt:1000},{hook:{}},{launch:1000,rocketUntil:5000}];
    const counts=events.map(p=>{
      fx.begin(p,1100,false);fx.end();
      const normal=count();
      fx.begin(p,1100,true);fx.end();
      const gentle=count();
      fx.begin(null,1200,false);fx.end();
      return [normal,gentle,count()];
    });
    const right=new T.Group(),left=new T.Group();
    right.pose=left.pose=()=>{};
    itemPose(right,left,{usedKind:'medkit',used:1000},1150,'');
    const extend=[left.position.z,right.position.z];
    right.position.set(0,0,0);
    itemPose(right,left,{usedKind:'medkit',used:1000,swing:1100},1150,'');
    return {counts,extend,interrupted:right.position.length()};
  });
  for(const [normal,gentle,reset] of result.counts){
    expect(normal).toBeGreaterThan(0);
    expect(gentle+reset).toBe(0);
  }
  expect(Math.max(...result.extend)).toBeLessThan(-.2);
  expect(result.interrupted).toBe(0);
});

test('shield opens in stages and magnet particles clear on expiry and camera changes',async({page})=>{
  await page.goto('/vault/map.js');
  for(const url of ['/vault/map.js','/vault/simulation.js'])await page.addScriptTag({url});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {activations}=await import('/vault/activation.js');
    const camera=new T.PerspectiveCamera(70,2,.08,260),scene=new T.Scene();
    const fx=activations(camera,scene);
    const shield={shield:1000+vaultSimulation.SHIELD_MS},magnet={magnet:8000};
    function frame(player,now,quiet=false){
      fx.begin(player,now,quiet);
      if(player?.magnet>now&&!quiet)fx.trail(0,1,2,1,1,2,.5,1);
      fx.end();
      const count=parent=>parent.children.reduce((sum,m)=>sum+(m.visible?m.count:0),0);
      return [count(camera),count(scene)];
    }
    return [frame(shield,1000),frame(shield,1300),frame(shield,1800),
      frame(magnet,1390),frame(magnet,2300),frame(magnet,8000),
      frame(magnet,1400,true),frame(null,1400)];
  });
  expect(result[1][0]).toBeGreaterThan(8);
  expect(result[3][0]).toBeGreaterThan(result[4][0]);
  expect(result[4][0]).toBeGreaterThan(0);
  expect(result[4][1]).toBeGreaterThan(0);
  for(const i of [0,2,5,6,7])expect(result[i]).toEqual([0,0]);
});

test('first-person shield shows its last charge and bursts only on a second hit',async({page})=>{
  await page.goto('/vault/map.js');
  for(const url of ['/vault/map.js','/vault/simulation.js'])await page.addScriptTag({url});
  const frames=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {shieldInterior}=await import('/vault/shield-inside.js');
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,2,.08,260);
    scene.add(camera);
    const update=shieldInterior(camera),renderer=new T.WebGLRenderer();
    renderer.setSize(160,80);
    const gl=renderer.getContext(),pixels=new Uint8Array(160*80*4);
    function frame(p,time){
      update(p,time,false);
      renderer.render(scene,camera);
      gl.readPixels(0,0,160,80,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let lit=0,gold=0;
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+1]>20)lit++;
        if(pixels[i]>pixels[i+2]+10)gold++;
      }
      return {lit,gold};
    }
    const intact={shield:11000,shieldHits:2},damaged={...intact,shieldHits:1,shieldHit:2000};
    const popped={shield:0,shieldHits:0,popped:3400,shieldHit:3400};
    const result=[frame(intact,1500),frame(damaged,2600),frame(popped,3650),frame(popped,4000),frame(intact,11000),frame(null,1500)];
    renderer.dispose();
    return result;
  });
  expect(frames[0].lit).toBeGreaterThan(1000);
  expect(frames[1].gold).toBeGreaterThan(frames[0].gold+100);
  expect(frames[2].lit).toBeGreaterThan(100);
  for(const frame of frames.slice(3))expect(frame.lit).toBe(0);
});

test('spring interior stays visible around a clear first-person aim point',async({page})=>{
  await page.goto('/vault/map.js');
  for(const url of ['/vault/map.js','/vault/simulation.js'])await page.addScriptTag({url});
  const samples=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {healingAreas}=await import('/vault/healing.js');
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(72,2,.05,60);
    const update=healingAreas(scene,true),s=vaultMap.springs[0];
    const pad={owner:'fox',sealed:1000,until:0};
    const room={players:[],world:{springs:[pad]}};
    const renderer=new T.WebGLRenderer();
    renderer.setSize(160,80);
    const gl=renderer.getContext(),pixels=new Uint8Array(160*80*4);
    const shell=scene.getObjectByName('Spring barriers');
    scene.traverse(o=>{if(o.isMesh&&o!==shell)o.layers.disable(0)});
    function sample(x){
      camera.position.set(s.x+x,1.6,s.z);
      update(room,2400,camera,true);
      renderer.render(scene,camera);
      gl.readPixels(0,0,160,80,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      const green=i=>pixels[i*4+1];
      let rim=0,aim=0;
      for(let y=30;y<50;y++)for(let j=0;j<16;j++){
        rim+=green(y*160+j);aim+=green(y*160+72+j);
      }
      return [rim/320,aim/320];
    }
    const inside=[sample(0),sample(1.32)];
    pad.owner=null;pad.until=12000;
    const off=sample(0);
    renderer.dispose();
    return {inside,off};
  });
  for(const [edge,aim] of samples.inside){
    expect(edge).toBeGreaterThan(44);
    expect(aim).toBeLessThan(40);
  }
  expect(samples.off).toEqual([0,0]);
});

test('spring shell grows from its centre and sweeps an intruder out before blocking re-entry',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.addScriptTag({url:'/vault/simulation.js'});
  const frames=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {healingAreas,springRecoil}=await import('/vault/healing.js');
    const scene=new T.Scene(),camera=new T.PerspectiveCamera();
    const update=healingAreas(scene,false),s=vaultMap.springs[0];
    const fox={...s,id:'fox',y:0,hp:40},panda={...s,id:'panda',x:s.x+1,y:0,hp:100};
    const room={world:{springs:vaultMap.springs.map(()=>({owner:null,until:0}))},players:[fox,panda]};
    function frame(time){
      vaultSimulation.resolveSprings(room,time,.02);
      update(room,time,camera);
      const matrix=scene.getObjectByName('Spring barriers').instanceMatrix.array;
      return {radius:matrix[0],centre:matrix[13],x:(springRecoil(panda,time)||panda).x,
        impacts:scene.getObjectByName('Barrier impacts').count};
    }
    const first=frame(5000),contact=frame(5260),settled=frame(5800);
    panda.x=s.x+3.5;frame(5900);
    panda.x=s.x+2.55;
    const retry=frame(6000),bounce=frame(6100);
    return {first,contact,settled,retry,bounce};
  });
  expect(frames.first.centre).toBe(frames.settled.centre);
  expect(frames.first.radius).toBeLessThan(frames.contact.radius);
  expect(frames.contact.radius).toBeLessThan(frames.settled.radius);
  expect(frames.first.x).toBeLessThan(frames.contact.x);
  expect(frames.contact.x).toBeLessThan(frames.settled.x);
  expect(frames.contact.impacts).toBeGreaterThan(0);
  expect(frames.settled.impacts).toBe(0);
  expect(frames.retry.impacts).toBeGreaterThan(0);
  expect(frames.bounce.x).toBeGreaterThan(frames.retry.x);
});

test('plant motion follows nearby runners, rebounds and respects gentle mode',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/vault/map.js');
  const result=await page.evaluate(async()=>{
    const {plantMotion}=await import('/vault/foliage.js');
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {update,uniforms,apply}=plantMotion();
    const leaf=apply(new T.MeshLambertMaterial(),'.72','test-leaf');
    const compile=material=>{
      const shader={uniforms:{},vertexShader:'#include <begin_vertex>'};
      material.onBeforeCompile(shader);
      if(shader.uniforms.uBreeze!==uniforms.uBreeze||shader.uniforms.uBends!==uniforms.uBends)
        throw Error('Detached plant motion');
      return shader.vertexShader;
    };
    if(compile(leaf)!==compile(leaf.windDepth))throw Error('Shadow lost the wind deformation');
    const {data,width}=uniforms.uBends.value.image;
    const center=4*(width+1)*width/2;
    const runner={x:0,z:0,dx:5,dz:0,hp:100};
    const step=(people,gentle=false)=>update(1,1/60,people,gentle);
    step([{...runner,hp:0},{...runner,dx:0},{...runner,out:true},{...runner,departed:true}]);
    const rest=data[center];
    for(let i=0;i<8;i++)step([runner,{...runner,x:6.5,dx:-5}]);
    const bent=data[center]>rest&&data[center+40]<rest&&data[center+20]===rest;
    let rebound=false;
    for(let i=0;i<90;i++){step([]);if(data[center]<rest)rebound=true}
    const settled=data[center];
    step([runner]);step([runner],true);
    return {rest,bent,rebound,settled,reset:data[center],motion:uniforms.uMotion.value};
  });
  expect(result).toEqual({rest:128,bent:true,rebound:true,settled:128,reset:128,motion:0});
});

test('island effects follow shuffled gardens and respect motion and detail settings',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {islandEffects}=await import('/vault/island-effects.js');
    const kit=islandEffects(false),models=Array.from({length:5},()=>new T.Group());
    kit.install(models);
    const motes=models.slice(1).map(m=>m.children[0]);
    const people=[{...vaultMap.gardens[0],hp:100},{...vaultMap.gardens[1],hp:0}];
    const intensity=()=>motes.map(m=>m.material.uniforms.arrival.value>.5);
    kit.update(1,1,false,people,[2,0,1,3],2);
    const first=intensity();
    kit.update(2,1,false,people,[2,3,1,0],0);
    const second=intensity(),low=motes.every(m=>!m.visible);
    kit.update(3,1,true,people,[2,3,1,0],2);
    const quiet=motes.every(m=>!m.visible)&&kit.Magma.uniforms.time.value===0&&kit.Amethyst.uniforms.time.value===0;
    return {first,second,low,quiet};
  });
  expect(result).toEqual({first:[false,true,false,false],second:[false,false,false,true],low:true,quiet:true});
});

test('treasure opens on the shared clock, releases five gems and resets',async({page})=>{
  await page.goto('/vault/map.js');
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {props}=await import('/vault/props.js');
    const scene=new T.Scene(),make=props(scene,{bevel:()=>new T.BoxGeometry(),M:{wood:{map:null},panel:{map:null,normalMap:null}}},true);
    const gems=make.gems(),chest=make.chest();
    const parts=await make.treasureReady;
    const body=scene.getObjectByProperty("isInstancedMesh",true);
    const lid=chest.children[0].children.find(g=>g.children.some(m=>m.geometry===parts.Canopy));
    function frame(ms,quiet=false){
      chest.pose(ms,ms/1000,quiet);
      gems.begin(ms/1000,quiet);
      for(let i=0;i<5;i++)gems.release(0,0,1.5*Math.cos(i*1.257),1.5*Math.sin(i*1.257),.62,ms,0,i);
      gems.end();
      const m=new T.Matrix4();
      if(ms===420)for(let i=0;i<5;i++){
        body.getMatrixAt(i,m);
        const [x,y,z]=m.elements.slice(12,15);
        if(Math.hypot(x-1.5*Math.cos(i*1.257),y-.62,z-1.5*Math.sin(i*1.257))>.001)
          throw Error('Gem missed its pickup position');
      }
      body.getMatrixAt(0,m);
      return {count:body.count,x:m.elements[12],y:m.elements[13],angle:lid.rotation.x};
    }
    const {chestKick}=await import('/vault/treasure.js');
    chest.pose(-1,1,false,.78);
    const wobbling=Math.abs(chest.rotation.z)>.005;
    const start=frame(0);
    frame(58);
    const compressed=chest.scale.y<.8;
    frame(104);
    const stretched=chest.scale.y>1.2;
    const slam=frame(160),hold=frame(205);
    const held=slam.angle===hold.angle&&chestKick(160)>0&&chestKick(320)===0;
    const launch=frame(235),land=frame(420),still=frame(85,true);
    const quiet=chest.rotation.z===0&&chest.scale.y===1&&!chest.children[0].children.at(-1).visible;
    chest.pose(-1,1,false,0,75,42,true);
    const label=chest.getObjectByName('Chest health');
    const reacted=label.visible&&chest.children[0].position.y>0;
    chest.pose(1100,2,false);
    const meter=reacted&&!label.visible;
    const hidden=chest.scale.x===0;
    const crests=[];
    for(const tier of [1,2,0]){
      chest.pose(-1,1,false,0,100+tier*50,Infinity,true,tier);
      const crest=lid.children.find(m=>m.geometry===parts.Sunflight||m.geometry===parts.Eclipse);
      crests.push(crest.visible?(crest.geometry===parts.Sunflight?'sun':'moon'):'royal');
    }
    chest.pose(-1,30,false);
    const reset=chest.scale.x===1&&lid.rotation.x===0;
    gems.begin();gems.collect(0,.62,0,0,1,110);gems.end();
    const picked=body.count;
    gems.begin();gems.collect(0,.62,0,0,1,490);gems.end();
    return {crests,meter,wobbling,compressed,stretched,held,quiet,start,launch,land,still,hidden,reset,picked,cleared:body.count,cut:body.geometry===parts.Brilliant};
  });
  expect(result.start.count).toBe(0);
  expect(result.launch.count).toBe(5);
  expect(result.launch.y).toBeGreaterThan(1.5);
  expect(result.launch.angle).toBeLessThan(-1.5);
  expect(result.land.x).toBeCloseTo(1.5);
  expect(result.land.y).toBeCloseTo(.62);
  expect(result.still.y).toBeCloseTo(.62);
  expect(result).toMatchObject({crests:['sun','moon','royal'],meter:true,wobbling:true,compressed:true,stretched:true,held:true,quiet:true,hidden:true,reset:true,picked:1,cleared:0,cut:true});
});

test('treasure remains usable when the model is unavailable',async({page})=>{
  await page.route('**/models/vault/treasure.glb',route=>route.abort());
  await page.goto('/vault/map.js');
  const fallback=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {props}=await import('/vault/props.js');
    const scene=new T.Scene(),make=props(scene,{bevel:()=>new T.BoxGeometry(),M:{wood:{map:null},panel:{map:null,normalMap:null}}},true);
    const chest=make.chest(),gems=make.gems();
    const parts=await make.treasureReady;
    chest.pose(-1,0,false);
    gems.begin();gems.put(1,.62,0,1,0);gems.end();
    return !parts&&chest.children.length>0&&scene.getObjectByProperty('isInstancedMesh',true).count===1;
  });
  expect(fallback).toBe(true);
});

test('armoury mounts all items, shares mesh buffers and clears weapon trails',async({page})=>{
  await page.goto('/vault/map.js');
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {loadArmoury,swingTrail}=await import('/vault/armoury.js');
    const {equipment}=await import('/vault/reuse.js');
    const kit=await loadArmoury(false);
    const pool=equipment(kit.gear,10);
    const kinds=['hammer','spear','bomb','medkit','hook','bubble','rocket','banana','magnet'];
    const models=kinds.map(k=>pool.acquire(k));
    const bounds=models.map(m=>new T.Box3().setFromObject(m).getSize(new T.Vector3()).length());
    const hands=new T.Group(),hand=new T.Group(),trail=swingTrail(hands);
    hand.userData.gear=models[0];
    trail(hand,'hammer',100,50,true);
    hand.rotation.x=.7;trail(hand,'hammer',100,100,true);
    const strip=hands.children[0];
    const lit=strip.visible&&strip.geometry.drawRange.count===6;
    trail(hand,'hammer',100,101,false);
    return {lit,hidden:!strip.visible,dimensions:bounds.every(n=>n>.1&&n<2.5),
      shared:pool.acquire('hammer',true).children[0].geometry===models[0].children[0].geometry,
      pod:kit.mesh('Cache').geometry.attributes.position.count>0,
      joints:models.map(m=>m.parts.length)};
  });
  expect(result).toEqual({lit:true,hidden:true,dimensions:true,shared:true,pod:true,joints:[2,1,1,2,1,1,1,0,1]});
});

test('Vault foot contact absorbs one landing and respects gentle motion',async({page})=>{
  await page.goto('/vault/map.js');
  const state=await page.evaluate(async()=>{
    const {stride,follow}=await import('/vault/motion.js');
    const a={face:0},p={dx:5,vy:6};
    const step=(height,time,gentle=false)=>stride(a,p,height,.1,time,true,gentle);
    step(0,0);
    const run=a.pace;
    step(1.5,100);
    const launch=a.drive;
    step(0,400);
    const landed=a.touchdown;
    step(0,485);
    const compression=a.squash;
    step(0,490,true);
    return {run,launch,landed,compression,repeat:a.touchdown,gentle:a.squash,heavy:follow(350,true),light:follow(350,false)};
  });
  expect(state.run).toBeGreaterThan(.8);
  expect(state.launch).toBeGreaterThan(.8);
  expect(state.compression).toBeGreaterThan(.5);
  expect(state.heavy).toBeGreaterThan(state.light);
  expect(state).toMatchObject({landed:true,repeat:false,gentle:0});
});

test('Vault HUD counts consecutive gains and limits safe KO notifications',async({page})=>{
  await page.goto('/vault/map.js');
  await page.evaluate(async()=>{
    document.body.innerHTML='<b id="finalClock"></b><div id="stats"></div><div id="eliminations"></div>';
    const {scoreboard,knockout}=await import('/vault/arcade.js');
    const me={id:'a',score:10,side:0},other={id:'b',name:'<img>',by:'a',side:1,score:50};
    const room={players:[me,other]};
    for(const score of [10,210,235]){
      me.score=score;
      scoreboard(room,me,'1:30','',1,false);
      knockout(room,other,me,false);
    }
  });
  await expect(page.locator('#scoreDigits')).toHaveText('235');
  await expect(page.locator('#scoreDelta')).toHaveText('+25');
  await expect(page.locator('#eliminations div')).toHaveCount(2);
  await expect(page.locator('#eliminations img')).toHaveCount(0);
  await expect(page.locator('#eliminations div').last()).toHaveText('YouKO<img>');
  await expect(page.locator('#eliminations div')).toHaveCount(0);
});

test('banana trap spreads four peel sections and resets on reuse',async({page})=>{
  await page.goto('/vault/map.js');
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {props}=await import('/vault/props.js');
    const kit=props(new T.Scene(),{bevel:()=>new T.BoxGeometry(),M:{wood:{map:null},panel:{map:null,normalMap:null}}},true);
    const peel=kit.peel(),tips=peel.skin.children.filter(m=>m.isInstancedMesh).at(-1);
    const radius=s=>{
      peel.unfold(s);
      return Array.from({length:tips.count},(_,i)=>{
        const pos=new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(tips.instanceMatrix.array,i*16));
        return Math.hypot(pos.x,pos.z);
      });
    };
    return [radius(0),radius(1),radius(0)];
  });
  expect(result[1]).toHaveLength(4);
  expect(result[1].every(r=>r>.45)).toBe(true);
  expect(result[0].every(r=>r<.2)).toBe(true);
  expect(result[2]).toEqual(result[0]);
});

test('rocket and bomb blasts share bounded batches and suppress fragments in reduced motion',async({page})=>{
  await page.goto('/vault/map.js');
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {explosions}=await import('/vault/explosion.js');
    const scene=new T.Scene(),fx=explosions(scene);
    const [fire,sparks]=scene.children;
    for(let x=0;x<12;x++)fx.ignite({x,z:0,r:3.1},0,1);
    fx.draw(1.2,false,false);
    const bounded=[fire,sparks].every(m=>m.visible&&m.count>0&&m.count<=m.instanceMatrix.count);
    const full=fire.count;
    fx.draw(1.2,true,false);
    const reduced=fire.count<full&&sparks.count>0;
    fx.draw(1.2,false,true);
    const gentle=fire.visible&&!sparks.visible;
    fx.draw(2.2,false,false);
    return {bounded,reduced,gentle,clear:scene.children.length===2&&!fire.visible&&!sparks.visible};
  });
  expect(result).toEqual({bounded:true,reduced:true,gentle:true,clear:true});
});

test('net launcher mesh follows a captive and dissolves upward',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  await page.addScriptTag({url:'/vault/simulation.js'});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {netEffects,netLauncher}=await import('/vault/nets.js');
    const scene=new T.Scene(),draw=netEffects(scene,vaultSimulation.NET);
    const n={x:0,z:0,y:1.05,dx:1,dz:0,at:500,caught:1000,until:4000,ids:['a']};
    const p={id:'a',hp:100,x:0,z:0,netHit:1000};
    const shot={...n,caught:0,until:0,ids:[]};
    draw([shot],[],500,true);
    const [mesh,dots]=scene.children;
    const extent=axis=>{
      const points=mesh.geometry.attributes.position;
      let max=-Infinity;
      for(let i=0;i<points.count;i++)max=Math.max(max,points.getComponent(i,axis));
      return max;
    };
    const packed=extent(2);
    draw([shot],[],670,true);
    const spread=dots.count===4&&extent(2)>packed+1.8;
    draw([n],[p],1500,true);
    const edge=()=>extent(0);
    const rest=edge();
    const roof=extent(1);
    if(roof<2.2||roof>2.6)throw Error("Net must drape over a standing avatar");
    draw([n],[{...p,robot:'astral'}],1500,true);
    if(extent(1)<3.5)throw Error('Suit pokes through net');
    draw([{...n,ids:['guardian:golden']}],[],1500,true,null,[{...p,kind:'golden'}]);
    if(extent(1)<4.4)throw Error('Guardian pokes through net');
    p.y=.65;
    draw([n],[p],1600,true);
    if(extent(1)<roof+.55)throw Error("Net did not lift with a jumping player");
    p.y=0;
    p.x=2.2;
    draw([n],[p],1700,true);
    const stretched=edge()>rest+.2;
    const y=dots.instanceMatrix.array[13];
    draw([n],[p],4400,false);
    const lifted=dots.count>16&&dots.instanceMatrix.array[13]>y;
    draw([],[],4800,false);
    return {spread,stretched,lifted,hidden:!mesh.visible&&!dots.visible,weapon:netLauncher().children[0].isMesh};
  });
  expect(result).toEqual({spread:true,stretched:true,lifted:true,hidden:true,weapon:true});
});

test('minimap caches terrain, turns the player arrow and redraws shuffled islands',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  const result=await page.evaluate(async()=>{
    const {radar}=await import('/vault/radar.js');
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=320;
    const room={start:1000,meId:'a',tricks:[0,1,2,3],players:[{id:'a',x:0,z:0}],loot:[]};
    const ctx=canvas.getContext('2d'),plates=new Set(),draw=ctx.drawImage.bind(ctx);
    ctx.drawImage=(layer,...args)=>{plates.add(layer);draw(layer,...args)};
    function frame(yaw){
      radar(canvas,room,2000,yaw);
      return canvas.toDataURL();
    }
    const north=frame(0),east=frame(Math.PI/2);
    const cached=plates.size===1;
    room.tricks.reverse();
    return {cached,turn:north!==east,shuffled:east!==frame(Math.PI/2)};
  });
  expect(result).toEqual({cached:true,turn:true,shuffled:true});
});

test('keyboard badges require a desktop pointer even on a tablet with a trackpad',async({page})=>{
  await page.route('**/vault/world.js',route=>route.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  await page.setViewportSize({width:852,height:393});
  // Hold the display resolution constant while varying input capabilities.
  await page.addInitScript(()=>{
    const device=new URLSearchParams(location.search).get('device');
    Object.defineProperties(navigator,{
      userAgentData:{value:undefined},
      platform:{value:device==='iPad'?'MacIntel':'Linux'},
      maxTouchPoints:{value:device==='desktop'?0:5},
      userAgent:{value:device==='Android'?'Android':'Desktop'}
    });
    const media=window.matchMedia.bind(window);
    window.matchMedia=query=>query==='(hover:hover) and (pointer:fine)'?
      media(device==='touch'?'not all':'all'):media(query);
  });
  for(const device of ['desktop','iPad','Android','touch']){
    await page.goto('/vault.html?device='+device);
    await expect(page.locator('#voice button').first()).toBeAttached();
    const badges=await page.evaluate(()=>{
      document.querySelector('#app').classList.add('run');
      return [...document.querySelectorAll('#moves [data-key]')].map(el=>getComputedStyle(el,'::after').display);
    });
    expect(badges.length).toBeGreaterThan(4);
    expect(badges.every(d=>d===(device==='desktop'?'block':'none')),device).toBe(true);
  }
});

test('first-person hammer bends the elbow before lifting and swings down on landing',async({page})=>{
  await page.goto('/vault/map.js');
  const poses=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {firstPersonDive}=await import('/vault/spear-pose.js');
    return [1.5,16/9,2.17].map(aspect=>[-1380,-1200,-1100,-1010,-790,-380,-120,0,530].map(age=>{
      const right=new T.Group(),left=new T.Group();
      right.arm=new T.Group();right.flex=k=>right.bend=k;
      right.position.set(.22,-.17,-.42);
      firstPersonDive(right,left,age,aspect);
      const head=new T.Vector3(-.55,0,0).applyQuaternion(right.quaternion).add(right.position);
      const arm=new T.Vector3(0,0,1).applyQuaternion(right.arm.quaternion).applyQuaternion(right.quaternion);
      const camera=new T.PerspectiveCamera(72,aspect,.08,260);
      const elbow=right.position.clone().addScaledVector(arm,.336).project(camera);
      return {edge:elbow.x,forward:arm.z,bend:right.bend,elbow:Math.max(Math.abs(elbow.x),Math.abs(elbow.y)),x:right.position.x,z:right.position.z,rotation:right.quaternion.toArray(),grip:right.position.y,head:head.y,arm:arm.y,screen:right.position.clone().project(camera).y};
    }));
  });
  for(const [idle,early,start,folded,mid,high,swing,impact,end] of poses){
    expect(early.bend).toBeGreaterThan(.35);
    expect(early.bend).toBeLessThan(.6);
    expect(start.bend).toBeGreaterThan(.8);
    expect(folded.bend).toBe(1);
    expect(folded.grip).toBeLessThan(idle.grip+.25*(high.grip-idle.grip));
    expect(mid.bend).toBe(1);
    expect(mid.forward).toBeLessThan(folded.forward);
    expect(high.forward).toBeLessThan(mid.forward);
    expect(high.edge).toBeGreaterThan(.60);
    expect(folded.z).toBeLessThan(mid.z);
    expect(mid.z).toBeLessThan(high.z);
    expect(start.grip).toBeLessThan(mid.grip);
    expect(mid.grip).toBeLessThan(high.grip);
    for(const pose of [folded,mid]){
      expect(pose.x).toBeCloseTo(high.x);
      expect(pose.rotation).toEqual(high.rotation);
    }
    expect(high.screen).toBeGreaterThan(1.4);
    expect(high.bend).toBe(1);
    expect(high.elbow).toBeLessThan(1);
    expect(impact.bend).toBeLessThan(.02);
    expect(high.arm).toBeLessThan(0);
    expect(high.forward).toBeLessThan(-.35);
    expect(high.head).toBeGreaterThan(high.grip);
    expect(high.grip).toBeGreaterThan(swing.grip);
    expect(swing.head).toBeGreaterThan(impact.head);
    expect(impact.head).toBeLessThan(-.4);
    expect(end).toEqual(idle);
  }
});

test('dive shockwaves start at contact, expand and recycle after fading',async({page})=>{
  await page.goto('/vault/map.js');
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {diveImpacts}=await import('/vault/dive-impact.js');
    const scene=new T.Scene(),fx=diveImpacts(scene);
    fx.begin();fx.draw(0,0,0,-1,true,false);
    const before=scene.children.length;
    fx.draw(1,0,2,0,false,false);
    const first=scene.children[0],wave=first.children[1],radius=wave.scale.x;
    fx.begin();fx.draw(1,0,2,180,false,false);fx.draw(3,1,4,100,true,true);
    const second=scene.children[1];
    const distinct=second.children[0].material.map!==first.children[0].material.map;
    fx.begin();fx.draw(1,0,2,650,false,false);
    return {before,expanded:wave.scale.x>radius,distinct,ended:scene.children.every(o=>!o.visible),count:scene.children.length};
  });
  expect(result).toEqual({before:0,expanded:true,distinct:true,ended:true,count:2});
});

test('first-person plunge keeps the grip outside the frame and the tip visible',async({page})=>{
  await page.goto('/vault/map.js');
  const samples=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {spearMotion,firstPersonThrow}=await import('/vault/spear-pose.js');
    return [1.5,16/9,2.17].map(aspect=>{
      const camera=new T.PerspectiveCamera(72,aspect,.08,260);
      const sample=age=>{
        const right=new T.Group(),left=new T.Group();
        right.arm=new T.Group();right.pose=pose=>right.grip=pose;
        const p=age<0?{dive:{kind:'spear',release:2000}}:{usedKind:'spear',used:2000};
        firstPersonThrow(right,left,spearMotion(p,2000+age,1000),aspect);
        const screen=right.position.clone().project(camera);
        const shaft=new T.Vector3(1,0,0).applyQuaternion(right.quaternion);
        const tip=right.position.clone().addScaledVector(shaft,-1).project(camera);
        const tail=right.position.clone().addScaledVector(shaft,.28).project(camera);
        const mid=right.position.clone().addScaledVector(shaft,-.52).project(camera);
        return {mid:mid.y,z:right.position.z,x:screen.x,y:screen.y,grip:right.grip,guide:left.position.z,
          tip:Math.max(Math.abs(tip.x),Math.abs(tip.y)),tail:Math.max(Math.abs(tail.x),Math.abs(tail.y))};
      };
      return [sample(-620),sample(-215),sample(18)];
    });
  });
  for(const [lift,draw,release] of samples){
    expect(draw.z-lift.z).toBeGreaterThan(.2);
    expect(draw.x).toBeGreaterThan(lift.x+.22);
    expect(lift.x).toBeGreaterThan(1);
    expect(lift.tip).toBeLessThan(1);
    expect(draw.tip).toBeLessThan(1);
    expect(lift.mid).toBeLessThan(1);
    expect(draw.mid).toBeGreaterThan(1);
    expect(draw.tail).toBeGreaterThan(1);
    expect(draw.y).toBeGreaterThan(1);
    expect(draw.guide).toBeLessThan(-.2);
    expect(draw.z-release.z).toBeGreaterThan(.45);
    expect(release.grip).toBe('open');
  }
});

test('spear throw bends the elbow, braces both feet and recovers on animal and armoured rigs',async({page})=>{
  await page.goto('/vault/map.js');
  const poses=await page.evaluate(async()=>{
    const {character}=await import('/avatars3d/studio.js');
    const {spearMotion,throwPose}=await import('/vault/spear-pose.js');
    const poses=[];
    for(const name of ['fox','samurai']){
      const model=await character(name);
      const get=id=>model.scene.getObjectByName(id);
      const joints=['Arm_R','Arm_L','Leg_R','Leg_L','Head','Torso'].map(id=>{
        const joint=get(id);
        return {joint,position:joint.position.clone(),rest:joint.quaternion.clone()};
      });
      const palm=get('HandSocket_R'),actor={model,joints,palm};
      const sample=(t,plant=true)=>{
        for(const j of joints){j.joint.position.copy(j.position);j.joint.quaternion.copy(j.rest)}
        const cast=spearMotion(t<2000?{throwAt:2000}:{usedKind:'spear',used:2000},t,1000);
        throwPose(actor,cast,plant);
        const pos=palm.position.clone();
        for(let node=palm;node!==get('Torso');node=node.parent){
          pos.applyQuaternion(node.quaternion).add(node.position);
        }
        return {pitch:get('Torso').rotation.x,height:pos.y,forward:pos.z,elbow:model.elbow.quaternion.w,
          rear:joints[2].joint.position.z,front:joints[3].joint.position.z};
      };
      const start=sample(1000),bend=sample(1250),draw=sample(1750),drive=sample(1900),snap=sample(2000),air=sample(1750,false);
      const recovery=sample(2479);
      poses.push({name,start,bend,draw,drive,snap,air,recovery,count:get('Arm_R').children.filter(j=>j.name==='Elbow_R').length});
    }
    return poses;
  });
  for(const {name,start,bend,draw,drive,snap,air,recovery,count} of poses){
    expect(count,name).toBe(1);
    expect(bend.elbow,name).toBeLessThan(.98);
    expect(drive.pitch,name).toBeGreaterThan(draw.pitch+.2);
    expect(snap.pitch,name).toBeGreaterThan(drive.pitch);
    expect(recovery.pitch,name).toBeCloseTo(start.pitch,3);
    expect(draw.height,name).toBeGreaterThan(start.height+.12);
    expect(draw.forward,name).toBeLessThan(0);
    expect(snap.forward,name).toBeGreaterThan(.12);
    expect(draw.front,name).toBeGreaterThan(start.front);
    expect(draw.rear,name).toBeLessThan(start.rear);
    expect(air.front,name).toBe(start.front);
    expect(recovery.height,name).toBeCloseTo(start.height,3);
    expect(recovery.elbow,name).toBeCloseTo(1,3);
  }
});

test('network monitor and seat survive an offline to online transition',async({page,context})=>{
  await page.setViewportSize({width:852,height:393});
  await page.route('**/vault/world.js',r=>r.fulfill({contentType:'text/javascript',
    body:'export function world(canvas){canvas.dataset.fps="60"}'}));
  let state,connections=0;
  await page.route('**/api/vault',async route=>{
    const response=await route.fetch();
    const json=await response.json();
    if(route.request().postDataJSON().action==='state'&&json.phase==='run'){
      state=json;
      return route.fulfill({response,json:{...json,live:{url:'wss://vault.krankspwns.cc.cd/play',ticket:'fixture'}}});
    }
    return route.fulfill({response});
  });
  await page.routeWebSocket('wss://vault.krankspwns.cc.cd/play',ws=>{
    connections++;
    ws.onMessage(data=>{
      if(JSON.parse(data).ticket){
        ws.send(JSON.stringify(state));
        ws.send(JSON.stringify({rtt:12}));
      }
    });
  });
  await page.goto('/vault.html');
  await page.locator('#name').fill('Sunny');
  await page.locator('#create').click();
  await page.locator('#menu').click();
  await page.locator('#settings').click();
  const graphics=page.locator('#optGraphics');
  await expect(graphics).toHaveValue('auto');
  for(const mode of ['performance','balanced','ultra','auto']){
    await graphics.selectOption(mode);
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('vr-options')).graphics)).toBe(mode);
  }
  await expect(page.locator('#optMonitor')).not.toBeChecked();
  await page.locator('#optMonitor').check();
  await page.locator('#options .primary').click();
  await page.locator('#start').click();
  const seat=await page.evaluate(()=>localStorage.getItem('vr-seat'));
  await expect(page.locator('#perfServer')).toHaveText('Mac');
  await expect(page.locator('#perfPing')).toHaveText('12 ms');
  await expect(page.locator('#perfFps')).toHaveText('60 FPS');
  await context.setOffline(true);
  await expect(page.locator('#perfQuality')).toHaveText('Offline');
  const before=connections;
  await context.setOffline(false);
  await expect.poll(()=>connections).toBeGreaterThan(before);
  await expect(page.locator('#perfQuality')).toHaveText('Good');
  expect(await page.evaluate(()=>localStorage.getItem('vr-seat'))).toEqual(seat);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('vr-options')).monitor)).toBe(true);
});

test('Vault mic shows local speech and clears immediately on mute and leave',async({page})=>{
  await page.route('**/vault/world.js',route=>route.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  await page.addInitScript(()=>{
    // Use a synthetic local track, without asking for microphone permission.
    navigator.mediaDevices.getUserMedia=async()=>{
      const context=new AudioContext(),tone=context.createOscillator();
      const destination=context.createMediaStreamDestination();
      tone.connect(destination);tone.start();await context.resume();
      window.testTone=tone;
      return destination.stream;
    };
  });
  await page.setViewportSize({width:740,height:340});
  await page.goto('/vault.html');
  await page.locator('#name').fill('Melody');
  await page.locator('#create').click();
  await page.locator('#start').click();
  await expect(page.locator('#radar')).toBeVisible();
  const mic=page.locator('#voice button').first();
  await expect(mic).toHaveAccessibleName('Join voice');
  await mic.click();
  await expect(mic).toHaveAccessibleName('Mute microphone');
  const map=await page.locator('#radar').boundingBox();
  const compass=await page.locator('#compass').boundingBox();
  for(const button of await page.locator('#voice button').all()){
    const bounds=await button.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(map.x+map.width);
    expect(bounds.x+bounds.width).toBeLessThanOrEqual(compass.x);
  }
  await expect(mic).toHaveClass(/speaking/);
  await mic.click();
  await expect(mic).toHaveAccessibleName('Unmute microphone');
  await expect(mic).not.toHaveClass(/speaking/);
  await mic.click();
  await expect(mic).toHaveClass(/speaking/);
  await page.evaluate(()=>testTone.stop());
  await expect(mic).not.toHaveClass(/speaking/);
  await page.getByRole('button',{name:'Leave voice'}).click();
  await expect(mic).toHaveAccessibleName('Join voice');
  await expect(page.locator('#voice [data-state=leave]')).toBeHidden();
});

test('desktop HUD scales with the window and hammer Rush uses the item button',async({page})=>{
  await page.route('**/vault/world.js',route=>route.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  const ops=[];
  await page.route('**/api/vault',async route=>{
    const body=route.request().postDataJSON();
    if(body.input?.op)ops.push(body.input.op);
    const response=await route.fetch(),room=await response.json();
    if(room.phase==='run'){
      Object.assign(room,{tick:room.now-20,start:room.now-5000,end:room.now+235000});
      Object.assign(room.players[0],{item:'hammer',ammo:7,spare:'hook',spareAmmo:2});
    }
    await route.fulfill({response,json:room});
  });
  await page.setViewportSize({width:1366,height:768});
  await page.goto('/vault.html');
  await page.locator('#name').fill('Jade');
  await page.locator('#create').click();
  await page.locator('#start').click();
  await expect(page.locator('#grab')).toContainText('Rush');
  await expect(page.locator('#punch')).toContainText('Swing');
  let previous=0;
  for(const [width,height] of [[1366,768],[1920,1080],[2560,1440],[3840,2160]]){
    await page.setViewportSize({width,height});
    const boxes=await page.evaluate(()=>Object.fromEntries(['radar','grab','punch','jump','slide','behind','voice','loadout'].map(id=>{
      const {left,right,top,bottom,width}=document.getElementById(id).getBoundingClientRect();
      return [id,{left,right,top,bottom,width}];
    })));
    expect(boxes.radar.width).toBeGreaterThan(previous);
    expect(boxes.radar.width).toBeGreaterThan(height*.21);
    expect(boxes.radar.right).toBeLessThanOrEqual(boxes.voice.left);
    expect(boxes.grab.width).toBeGreaterThan(height*.1);
    expect(boxes.grab.bottom).toBeLessThan(boxes.punch.top);
    expect(boxes.behind.left).toBeGreaterThan(boxes.loadout.right);
    expect(boxes.slide.bottom).toBeLessThanOrEqual(height);
    previous=boxes.radar.width;
    const ammo=await page.locator('#punch em').boundingBox();
    expect(ammo.x+ammo.width).toBeLessThan(boxes.jump.left);
  }
  await expect(page.locator('#swap')).toBeVisible();
  expect(await page.locator('#swap').evaluate(el=>getComputedStyle(el,'::after').content)).toContain('X');
  await page.keyboard.press('x');
  await expect.poll(()=>ops.includes('swap')).toBe(true);
  await page.locator('#grab').click();
  await expect.poll(()=>ops.includes('grab')).toBe(true);
});

test('team Hall of Fame shows individual contributions, shared totals and KO bonuses',async({page},info)=>{
  await page.setViewportSize({width:852,height:393});
  await page.route('**/vault/world.js',route=>route.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  let count=6,draw=false,solo=false;
  await page.route('**/api/vault',async route=>{
    const response=await route.fetch(),room=await response.json();
    if(room.players){
      const names=['Benny','Melody','Kai','Juno','Nova','Ash'];
      const scores=[1420,1150,1040,890,740,610];
      const faces=['fox','rabbit','panda','koala','cat','tiger'];
      room.team=!solo;room.phase='results';
      room.players=Array.from({length:count},(_,i)=>({
        id:i?'guest'+i:room.meId,side:i%2,name:names[i]||'Long Player Name',av:faces[i]||'fox',
        score:count===6?scores[i]:draw?0:i%2?100+i:0,st:{hits:12-i,kos:count===6?[4,3,2,1,1,0][i]:0,best:400-i*30}
      }));
    }
    await route.fulfill({response,json:room});
  });
  const enter=async()=>{
    await page.goto('/vault.html');
    await page.locator('#name').fill('Benny');
    await page.locator('#create').click();
  };
  await enter();
  await expect(page.locator('#winner')).toHaveText('Jade wins by 550 gold');
  await expect(page.locator('.jade h3 strong')).toHaveText('3,200');
  await expect(page.locator('.coral h3 strong')).toHaveText('2,650');
  await expect(page.locator('.runner.mine')).toContainText('BennyYou44%41,420');
  await expect(page.locator('.hallFoot .primary')).toBeInViewport();
  await expect(page.locator('#victoryStage')).toHaveAttribute('data-ready','yes',{timeout:30000});
  await expect(page.locator('.vrPlate b')).toHaveText(['Kai','Benny','Nova']);
  await page.screenshot({path:info.outputPath('team-hall.png')});
  await page.setViewportSize({width:1280,height:590});
  await page.screenshot({path:info.outputPath('wide.png')});
  await page.locator('#hallView').click();
  await expect(page.locator('#knockouts')).toContainText('4 KO+600 gold');
  await expect(page.locator('#awards')).toContainText('Biggest haul');
  await page.locator('#hallView').click();
  await expect(page.locator('#teams')).toBeVisible();
  await page.setViewportSize({width:568,height:320});
  count=12;
  await page.evaluate(()=>localStorage.removeItem('vr-seat'));
  await enter();
  await expect(page.locator('.vrPlate')).toHaveCount(6);
  await expect(page.locator('#victoryStage')).toHaveAttribute('data-ready','yes',{timeout:30000});
  await page.screenshot({path:info.outputPath('large.png')});
  await page.locator('.coral .runner').last().scrollIntoViewIfNeeded();
  await expect(page.locator('.hallFoot .primary')).toBeInViewport();
  draw=true;
  await page.evaluate(()=>localStorage.removeItem('vr-seat'));
  await enter();
  await expect(page.locator('#winner')).toHaveText('Draw');
  await expect(page.locator('.runner:not(.columns)')).toHaveCount(12);
  expect(await page.locator('#standings').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.locator('.coral .runner').last().scrollIntoViewIfNeeded();
  await expect(page.locator('.coral .runner').last()).toBeInViewport();
  await expect(page.locator('.hallFoot .primary')).toBeInViewport();
  solo=true;count=6;
  await page.evaluate(()=>localStorage.removeItem('vr-seat'));
  await enter();
  await expect(page.locator('.vrPlate b')).toHaveText(['Melody','Benny','Kai']);
  await expect(page.locator('#victoryStage')).toHaveAttribute('data-ready','yes',{timeout:30000});
  await expect(page.locator('.runner:not(.columns)')).toHaveCount(6);
  await page.setViewportSize({width:852,height:393});
  await page.screenshot({path:info.outputPath('solo.png')});
  await page.locator('#hallView').click();
  await expect(page.locator('#awards')).toBeVisible();
  count=1;
  await page.evaluate(()=>localStorage.removeItem('vr-seat'));
  await enter();
  await expect(page.locator('.vrPlate')).toHaveCount(1);
  await expect(page.locator('.hallFoot')).toContainText('Next star');
});

test('landmine deploys from the hand and signals which side can cross',async({page})=>{
  await page.goto('/vault/map.js');
  const states=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {props}=await import('/vault/props.js');
    const kit=props(new T.Scene(),{bevel:()=>new T.BoxGeometry(),M:{wood:{map:null},panel:{map:null,normalMap:null}}},true);
    const device=kit.mine();
    const ring=device.children.find(o=>o.geometry?.type==='RingGeometry');
    return [[-100,false],[0,false],[610,false],[610,true],[-120,false]].map(([age,friendly])=>{
      device.pose(age,600,friendly,false);
      return ring.visible?ring.material.color.getHex():null;
    });
  });
  expect(states).toEqual([null,0xffbc30,0xff293e,0x45ffdd,null]);
});

test('island holograms span the entrances and timers follow the correct seal',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  const panels=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {props}=await import('/vault/props.js');
    const {islandEffects}=await import('/vault/island-fx.js');
    const scene=new T.Scene();
    const make=props(scene,{bevel:()=>new T.BoxGeometry(),M:{wood:{map:null},panel:{map:null,normalMap:null}}},true);
    const update=islandEffects(scene,make);
    const room={start:0,players:[],tricks:[2,1,3,0],world:{sealReady:[0,31000,0,0]}};
    const labels=[],draw=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(str,...rest){
      labels.push(str);return draw.call(this,str,...rest);
    };
    update(room,1,1000,false,{x:0,z:0});
    const gates=[];
    scene.traverseVisible(node=>{
      if(!node.isSprite||node.scale.x<2*vaultMap.bridge.width)return;
      const {x,y,z}=node.getWorldPosition(new T.Vector3());
      if(y>4&&Math.hypot(x,z)>vaultMap.bridge.start&&Math.hypot(x,z)<vaultMap.bridge.end)gates.push(node.id);
    });
    room.players.push({attune:{i:2,at:1000}});
    update(room,2,2000,false,vaultMap.launchers[2]);
    const cannon=scene.getObjectByName('Return cannon');
    return {count:gates.length,labels,cannon:!!cannon};
  });
  expect(panels.count).toBe(4);
  expect(panels.cannon).toBe(true);
  expect(panels.labels).toContain('INFERNO   /   30%');
  expect(panels.labels).toContain('ASTRAL   /   RECHARGE 30s');
  expect(panels.labels).toContain('GLACIER   /   READY');
});

test('every avatar has its own first-person hands',async({page})=>{
  const ids=require('../../public/models/avatars/manifest.json').avatars.map(a=>a.id);
  expect(ids.length).toBeGreaterThanOrEqual(46);
  await page.goto('/vault.html');
  const report=await page.evaluate(async ids=>{
    const {handmaker,WARDROBE,POSES}=await import('/vault/hands.js');
    const maker=handmaker(),right=maker.hand(1),left=maker.hand(-1);await maker.ready;
    const triangles=o=>{let n=0;o.traverse(m=>{if(m.isMesh)n+=m.geometry.index.count/3});return n};
    const visible=o=>{let n=0;o.traverseVisible(m=>{if(m.isMesh)n++});return n};
    return ids.map(id=>{
      maker.dress(id);
      const counts=POSES.map(pose=>{right.pose(pose);left.pose(pose);return visible(right)});
      return {id,dressed:!!WARDROBE[id],same:triangles(right)===triangles(left),size:triangles(right),most:Math.max(...counts),least:Math.min(...counts)};
    });
  },ids);
  for(const r of report){
    expect(r.dressed,r.id+' needs hands in public/vault/hands.js').toBe(true);
    expect(r.same,r.id).toBe(true);
    expect(r.size,r.id).toBeGreaterThan(5000);
    // A hand and its sleeve stay within a few draws.
    expect(r.least,r.id).toBeGreaterThanOrEqual(2);
    expect(r.most,r.id).toBeLessThanOrEqual(7);
  }
});

test('full-body island glow follows the rig, respects gentle motion and expires',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {showAura}=await import('/vault/island-fx.js');
    const actor={root:new T.Group(),rig:new T.Group()},tricks=[2,0,3,1];
    actor.rig.position.set(.25,2,.3);
    showAura(actor,{attune:{i:0,at:0}},1,1000,false,tricks);
    const group=actor.aura,uniforms=actor.glow.material.uniforms;
    const progress=[uniforms.kind.value,uniforms.charge.value];
    const meshes=new Set(),batches=new Set();
    const tones=vaultMap.powers.map(({color},kind)=>{
      const p={aura:{kind,until:31000}};
      showAura(actor,p,4,1000,true,tricks);
      meshes.add(actor.auraMotes.geometry);
      batches.add(actor.auraMotes);
      const pose=actor.auraMotes.instanceMatrix.array.slice();
      showAura(actor,p,5,1200,true,tricks);
      const steady=uniforms.phase.value===0&&uniforms.flash.value===0&&
        pose.every((x,i)=>actor.auraMotes.instanceMatrix.array[i]===x);
      showAura(actor,p,5,1200,false,tricks);
      const moving=pose.some((x,i)=>actor.auraMotes.instanceMatrix.array[i]!==x);
      return steady&&moving&&uniforms.tint.value.getHex()===color&&uniforms.kind.value===kind;
    });
    const height=group.position.y;
    showAura(actor,{aura:{kind:0,until:31000}},31,31000,false,tricks);
    return {progress,tones,meshes:meshes.size,batches:batches.size,height,expired:!group.visible,reused:actor.root.children.length===1};
  });
  expect(result).toEqual({progress:[2,.5],tones:[true,true,true,true],meshes:4,batches:1,height:2.09,expired:true,reused:true});
});

test('first-person island effects change with the power and clear on expiry',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {handAura}=await import('/vault/island-fx.js');
    const hands=[new T.Group(),new T.Group()],energy=new T.Vector3();
    for(const [i,hand] of hands.entries()){
      hand.position.set(i?-.23:.23,-.17,-.42);
      hand.arm=new T.Group();hand.add(hand.arm);
    }
    const draw=handAura(...hands,energy),forms=new Set();
    for(let kind=0;kind<4;kind++){
      const p={aura:{kind,until:2000}};
      draw(p,1,1000,false);
      for(const hand of hands){
        const mesh=hand.arm.children[0];
        if(!mesh.visible||energy.x!==kind||!energy.z)throw Error('Missing local aura');
        forms.add(mesh.geometry);
      }
      hands[0].position.x=.05;
      draw(p,1.2,1200,false);
      if(hands[0].arm.children[0].visible)throw Error('Aura covers aim');
      hands[0].position.x=.23;
      draw(p,1.5,1500,true);
      if(energy.y!==0||hands[0].arm.children[0].count>5)throw Error('Reduced motion');
    }
    draw({aura:{kind:3,until:2000}},2,2000,false);
    return [forms.size,energy.z,hands.every(h=>h.arm.children.length===1&&!h.arm.children[0].visible)];
  });
  expect(result).toEqual([4,0,true]);
});

test('running fox casts its posed silhouette into an isolated aura mask',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {character,standAt}=await import('/avatars3d/studio.js');
    const {showAura,drawAuras}=await import('/vault/island-fx.js');
    const renderer=new T.WebGLRenderer(),camera=new T.PerspectiveCamera(43,1,.08,260);
    const model=await character('fox'),root=new T.Group(),rig=new T.Group();
    const scene=new T.Scene(),actor={model,root,rig};
    standAt(model,1.85);rig.add(model.scene);root.add(rig);scene.add(root);
    scene.add(new T.AmbientLight(0xffffff,2));
    rig.rotation.y=Math.PI/2;
    model.mixer.clipAction(model.animations.find(c=>c.name==='Walk')).play();
    const masks=[];
    for(const x of [-6,5]){
      root.position.set(x,0,4);
      camera.position.set(x+.6,1.6,8);camera.lookAt(x,1,4);camera.updateMatrixWorld();
      model.mixer.update(.18);
      showAura(actor,{aura:{kind:3,until:24000},dx:6},2,2000,false,[]);
      drawAuras(renderer,camera,new Map([[1,actor]]));
      renderer.render(scene,camera);
      const pixels=new Uint8Array(128*128*4);
      renderer.readRenderTargetPixels(actor.mask,0,0,128,128,pixels);
      masks.push(pixels.filter((_,i)=>i%4===0));
    }
    const count=masks.map(m=>m.filter(x=>x>128).length);
    const changed=masks[0].filter((v,i)=>v!==masks[1][i]).length;
    return {count,changed,parent:model.scene.parent===rig,restored:renderer.getRenderTarget()===null};
  });
  expect(result.parent&&result.restored).toBe(true);
  for(const pixels of result.count)expect(pixels).toBeGreaterThan(700);
  expect(result.changed).toBeGreaterThan(20);
});

test('island impostors reuse depth, refresh after a shuffle and yield to nearby geometry',async({page})=>{
  await page.goto('/vault/map.js');
  await page.addScriptTag({url:'/vault/map.js'});
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {islandViews}=await import('/vault/impostors.js');
    const renderer=new T.WebGLRenderer();
    renderer.setSize(96,96);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.setClearColor(0x123456,.7);
    const scene=new T.Scene(),group=new T.Group(),parent=new T.Group();
    scene.fog=new T.FogExp2(0xffeeff,.01);
    const camera=new T.PerspectiveCamera(60,1,.08,260);
    const tree=new T.Mesh(new T.BoxGeometry(10,12,8),new T.MeshBasicMaterial({color:0x00ff00}));
    tree.position.set(31,0,31);group.add(tree);parent.add(group);scene.add(parent);
    let captures=0;
    tree.onBeforeRender=()=>captures++;
    const update=islandViews(scene,renderer,[group],new T.DirectionalLight(),new T.HemisphereLight(),true);
    function frame(x,z,enabled=true){
      camera.position.set(x,1,z);camera.lookAt(tree.getWorldPosition(new T.Vector3()));camera.updateMatrixWorld();
      const count=update(camera,enabled,0,1,1);
      renderer.render(scene,camera);
      return [count,group.visible,captures];
    }
    // A refresh must use the main camera for depth, even on the capture frame.
    const front=new T.Mesh(new T.BoxGeometry(2,2,2),new T.MeshBasicMaterial({color:0xff0000}));
    front.position.set(4,.88,4);scene.add(front);
    const first=frame(0,0);
    const pixel=new Uint8Array(4),gl=renderer.getContext();
    gl.readPixels(48,48,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    const foreground=pixel[0]>pixel[1]&&pixel[0]>pixel[2];
    front.visible=false;
    const reuse=frame(.2,.2);
    gl.readPixels(48,48,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    const uniforms=scene.children.find(o=>o.material?.uniforms?.depthMap).material.uniforms;
    const widths=()=>[uniforms.image.value.image.width,uniforms.depthMap.value.image.width];
    const initial=widths();
    camera.fov=2;camera.updateProjectionMatrix();
    group.rotation.y=-Math.PI/2;
    const shuffle=frame(0,0),zoomed=widths();
    camera.fov=60;camera.updateProjectionMatrix();
    const near=frame(-18,18),off=frame(0,0,false);
    const intact=group.parent===parent&&renderer.getRenderTarget()===null&&renderer.getClearAlpha()===.7;
    renderer.dispose();
    return {foreground,initial,zoomed,first,reuse,shuffle,near,off,intact,green:pixel[1]>pixel[0]&&pixel[1]>pixel[2]};
  });
  expect(result).toEqual({foreground:true,initial:[384,384],zoomed:[704,704],first:[1,false,1],reuse:[1,false,1],shuffle:[1,false,2],
    near:[0,true,3],off:[0,true,4],intact:true,green:true});
});

test('distance detail keeps original skin, restores close geometry and tolerates missing indices',async({page})=>{
  await page.goto('/vault/map.js');
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {loadGLB}=await import('/avatars3d/glb-loader.js');
    const {detail,prepareDetail}=await import('/vault/detail.js');
    const counts=[];
    for(const id of ['avatars/fox','avatars/samurai','vault/golden','vault/obsidian']){
      const model=await loadGLB(T,'/models/'+id+'.glb');
      const faces=()=>model.primitives.reduce((n,{mesh})=>n+mesh.geometry.index.count/3,0);
      const full=faces();
      await prepareDetail(model);
      const same=()=>model.levels.every(({mesh,high})=>mesh.geometry===high);
      if(!same()||!detail(model,225,196))throw Error('LOD missing '+id);
      counts.push(faces()/full);
      for(const {mesh,high} of model.levels){
        for(const key of Object.keys(high.attributes))if(mesh.geometry.attributes[key]!==high.attributes[key])
          throw Error('Changed vertex data '+key);
      }
      if(!detail(model,169,196)||detail(model,100,196)||!same())throw Error('Invalid transition');
    }
    const missing={detailURL:'/missing-triangles',primitives:[]};
    await prepareDetail(missing);
    return {counts,failed:detail(missing,500,196)};
  });
  expect(result.failed).toBe(false);
  for(const ratio of result.counts)expect(ratio).toBeLessThan(.55);
});

test('batched supplies and treasure preserve open lids, tiers, visibility and respawn',async({page})=>{
  await page.goto('/vault/map.js');
  const result=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {props}=await import('/vault/props.js');
    const {propBatches}=await import('/vault/detail.js');
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,2,.08,260);
    camera.position.z=10;camera.updateMatrixWorld();
    const make=props(scene,{bevel:()=>new T.BoxGeometry(),M:{wood:{},panel:{}}},true);
    const pods=[make.crate(),make.crate()],chests=[make.chest(),make.chest()];
    scene.add(...pods,...chests);
    await Promise.all([make.treasureReady,make.armouryReady()]);
    const batch=propBatches(scene,4);
    function render(open,tier){
      pods[0].pose(null,1,1000,0,false);
      pods[1].pose(open?{wait:5000}:null,1,1000,0,false);
      chests[0].pose(-1,1,false,0,100,0,false,0);
      chests[1].pose(open?290:-1,1,false,0,100,0,false,tier);
      batch.begin(camera,pods,chests);
      const active=scene.children.filter(m=>m.isInstancedMesh&&m.visible);
      const lid=chests[1].parts[1],matrix=new T.Matrix4();
      const lids=active.find(m=>m.geometry===lid.geometry);
      lids.getMatrixAt(lids.count-1,matrix);
      if(lid.visible||matrix.elements.some((v,i)=>Math.abs(v-lid.matrixWorld.elements[i])>.0001))throw Error('Lid pose lost');
      batch.end();
      if(!lid.visible||active.some(m=>m.visible))throw Error('Batch leaked');
      return [active.length,pods[1].visible];
    }
    return [render(false,0),render(true,2),render(false,0)];
  });
  expect(result).toEqual([[5,true],[9,false],[5,true]]);
});

test('rig batches follow moving joints, hidden parts and both detail levels without touching skins',async({page})=>{
  await page.goto('/vault/map.js');
  await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {loadGLB}=await import('/avatars3d/glb-loader.js');
    const {detail,prepareDetail}=await import('/vault/detail.js');
    const {rigBatches}=await import('/vault/rig-batch.js');
    const rigs=rigBatches(),asset=await loadGLB(T,'/models/avatars/samurai.glb');
    await prepareDetail(asset);
    const original=asset.primitives.map(p=>p.mesh);
    const first=original[0];
    asset.scene.position.set(9,2,-6);
    first.parent.rotation.y=.63;
    for(const distance of [0,300,0]){
      detail(asset,distance,196);
      rigs.begin(asset,false,true);
      asset.scene.updateMatrixWorld(true);
      const merged=asset.scene.children.filter(o=>o.isSkinnedMesh&&o.visible);
      const faces=arr=>arr.reduce((n,m)=>n+m.geometry.index.count,0);
      if(!merged.length||faces(merged)!==faces(original)||original.some(m=>m.visible))throw Error('Missing or duplicate triangles');
      const part=merged[0],v=new T.Vector3();
      first.getVertexPosition(0,v).applyMatrix4(first.matrixWorld);
      if(part.getVertexPosition(0,new T.Vector3()).applyMatrix4(part.matrixWorld).distanceTo(v)>.0001)throw Error('Joint drift');
      rigs.end();
      if(merged.some(m=>m.visible)||original.some(m=>!m.visible))throw Error('Visibility leaked');
    }
    first.visible=false;
    rigs.begin(asset,false,false);rigs.end();
    if(first.visible)throw Error('Hidden part restored');
    for(const group of asset.rigGroups)group.dispose();
    const fox=await loadGLB(T,'/models/avatars/fox.glb');
    rigs.begin(fox,false,true);
    if(fox.primitives.some(({mesh})=>mesh.isSkinnedMesh&&!mesh.visible))throw Error('Batched a skin');
    rigs.end();
  });
});

test('combat surface compression keeps complete mips and falls back on missing blocks',async({page})=>{
  await page.goto('/vault/map.js');
  await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {unpack,surfaceMaps}=await import('/vault/surface-maps.js');
    for(const format of ['astc','bc7']){
      for(const name of ['paver','panel','grass','rock','wood']){
        const data=await (await fetch('/vault/tex/'+name+'.'+format+'.bin')).arrayBuffer();
        const map=unpack(data,format==='astc'?T.RGBA_ASTC_4x4_Format:T.RGBA_BPTC_Format);
        if(map.mipmaps.length!==10||map.mipmaps[9].width!==1||map.mipmaps[9].data.length!==16||
           map.mipmaps[0].width!==512||map.colorSpace!==T.SRGBColorSpace)throw Error('Bad texture '+name);
      }
    }
    const maps=surfaceMaps({extensions:{has:()=>true}},1,false),material={};
    // Leaf is intentionally WebP only.
    maps.surface('leaf',material);
    await maps.ready();
    if(!material.map.image?.width||material.map.isCompressedTexture)throw Error('Failed texture fallback');
  });
});

test('combat occlusion keeps partial silhouettes above terrain and beside the vault',async({page})=>{
  await page.goto('/vault/map.js');
  const results=await page.evaluate(async()=>{
    const {covered}=await import('/vault/occlusion.js');
    const eye={x:0,y:6,z:0},below={x:3,y:-14,z:-20},behind={x:1,y:4,z:-80};
    return [covered(eye,[below],false),covered(eye,[below,{...below,y:1}],false),
      covered(eye,[behind],true),covered(eye,[behind],false),
      covered(eye,[behind,{...behind,x:50}],true),covered(eye,[behind,{...behind,z:-20}],true)];
  });
  expect(results).toEqual([true,false,true,false,false,false]);
});

test('GPU timer skips pending and disjoint samples and tolerates unsupported devices',async({page})=>{
  await page.goto('/vault/map.js');
  await page.evaluate(async()=>{
    const {gpuTimer}=await import('/vault/gpu-timer.js');
    if(gpuTimer({getExtension:()=>null})!==null)throw Error('Missing fallback');
    let ready=false,disjoint=false,reads=0,deletes=0;
    const timer=gpuTimer({getExtension:()=>({}),getQuery:()=>32,createQuery:()=>({}),
      beginQuery(){},endQuery(){},deleteQuery(){deletes++},getParameter:()=>disjoint,
      QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,
      getQueryParameter(q,p){if(p===1)return ready;reads++;return 1234000}});
    const first={},second={};
    timer.measure(first,()=>{});timer.collect();
    if(reads)throw Error('Synchronous GPU read');
    ready=true;timer.collect();
    timer.measure(second,()=>{});disjoint=true;timer.collect();timer.dispose();
    if(first.gpu!==1.234||second.gpu!=null||deletes!==1)throw Error('Misattributed timer');
  });
});

test('combat indexing preserves face order and seams, and court culling retains shadow casters',async({page})=>{
  await page.goto('/vault/map.js');
  await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {indexedSurface,courtInstances}=await import('/vault/combat-work.js');
    const original=new T.BoxGeometry(3,3,3,6,6,6).toNonIndexed();
    const color=new T.BufferAttribute(new Float32Array(original.attributes.position.count*3),3);
    color.setXYZ(0,.25,.6,.7);original.setAttribute('color',color);
    const result=indexedSurface(original);
    if(!result.index||result.index.count!==color.count)throw Error('Lost faces');
    for(const [key,a] of Object.entries(original.attributes)){
      const b=result.attributes[key];
      for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)
        if(a.array[i*a.itemSize+j]!==b.array[result.index.getX(i)*b.itemSize+j])throw Error('Changed '+key);
    }
    const poses=[-20,0,20].map(x=>new T.Matrix4().makeTranslation(x,0,0));
    const mesh=new T.InstancedMesh(result,new T.MeshBasicMaterial(),3);
    poses.forEach((p,i)=>mesh.setMatrixAt(i,p));
    mesh.castShadow=true;
    const select=courtInstances(mesh,poses,.1);
    const visible={intersectsBox:b=>b.min.x>10};
    select(visible,false);
    if(mesh.count!==1||mesh.instanceMatrix.array[12]!==20)throw Error('Wrong instance');
    select(visible,true);
    if(mesh.count!==3||mesh.instanceMatrix.array[12]!==-20)throw Error('Missing shadow caster');
    select(visible,false);select(null,false);
    if(mesh.count!==3||mesh.instanceMatrix.array[12]!==-20)throw Error('Baseline not restored');
  });
});

test('combat matrix sharing follows poses, restores ownership and isolates weapon hinges',async({page})=>{
  await page.goto('/vault/map.js');
  await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {jointMatrices,weaponBatches}=await import('/vault/combat-work.js');
    const {loadGLB}=await import('/avatars3d/glb-loader.js');
    const {loadArmoury}=await import('/vault/armoury.js');
    const avatar=await loadGLB(T,'/models/avatars/samurai.glb');
    const part=avatar.primitives[0].mesh,node=part.parent.parent;
    const original=part.matrixWorld;
    jointMatrices(avatar,true);
    node.position.x=2;avatar.scene.updateMatrixWorld(true);
    if(part.matrixWorld!==node.matrixWorld)throw Error('Missing joint link');
    const posed=part.matrixWorld.clone();
    jointMatrices(avatar,false);avatar.scene.updateMatrixWorld(true);
    if(part.matrixWorld!==original||!posed.equals(original))throw Error('Pose changed');
    const scene=new T.Scene(),batch=weaponBatches(scene),items=await loadArmoury(false);
    const actors=[1,2].map(x=>{
      const root=new T.Group(),gear=items.gear('hammer');
      gear.children[1].position.x=x;root.add(gear);root.userData.gear=gear;
      return {root,rig:root,gear:root};
    });
    batch.begin(actors);
    if(!scene.children.some(m=>m.count===2&&m.instanceMatrix.array[12]===1&&m.instanceMatrix.array[28]===2))
      throw Error('Hinges shared a pose');
    batch.end();
    if(scene.children.some(m=>m.visible)||actors.some(a=>a.root.children[0].children.some(m=>!m.visible)))
      throw Error('Batch leaked');
  });
});

test('weapon trails follow the torso and preserve the same arc at 60, 120 and 240 Hz',async({page})=>{
  await page.goto('/vault/map.js');
  const samples=await page.evaluate(async()=>{
    const T=await import('/vendor/three-0.170.0.module.min.js');
    const {swingTrail}=await import('/vault/armoury.js');
    return ['hammer','spear'].map(kind=>[60,120,240].map(hz=>{
      const root=new T.Group(),rig=new T.Group(),hand=new T.Group();
      root.add(rig);rig.add(hand);hand.userData.gear=new T.Group();
      const draw=swingTrail(root),strip=root.children[1];
      for(let i=0;i<=hz*.15;i++){
        rig.position.x=10*i/hz;
        hand.rotation.y=5*i/hz;
        draw(hand,kind,500,1000*i/hz,true);
      }
      const path=Array.from(strip.geometry.attributes.position.array,n=>n.toFixed(4));
      const visible=strip.visible;
      draw(hand,kind,800,10,true);
      const reset=!strip.visible;
      draw.dispose();
      return {path,visible,reset,disposed:root.children.length===1};
    }));
  });
  for(const [base,fast,ultra] of samples){
    expect(base).toMatchObject({visible:true,reset:true,disposed:true});
    expect(Number(base.path[0])).toBeGreaterThan(.3);
    expect(fast).toEqual(base);
    expect(ultra).toEqual(base);
  }
});

test('Guardian playlist targets all ten live casts in range and loops a selection',async({page})=>{
  await page.setViewportSize({width:844,height:390});
  await page.emulateMedia({reducedMotion:'reduce'});
  // Inspect the snapshots delivered to the renderer. Rig/effects are tested separately.
  await page.route('**/vault/world.js',r=>r.fulfill({contentType:'text/javascript',body:`
    export function world(canvas,layer,read){
      window.current=()=>read().room.world.guards.find(Boolean);
      return {draw(){},async ready(){}};
    }`}));
  await page.goto('/vault/guardian-replay.html');
  await expect(page.locator('#play')).toHaveText('Play');
  const buttons=page.locator('nav button');
  await expect(buttons).toHaveCount(10);
  for(let i=0;i<10;i++){
    await buttons.nth(i).click();
    const shot=await page.evaluate(i=>{
      const g=current(),kind=i<5?'golden':'obsidian',skill=vaultSimulation.rotations[kind][i%5];
      const c=vaultSimulation.casts[skill];
      return g.kind===kind&&g.skill===skill&&g.until-g.at===c.wind&&
        g.zones.length===(c.line?6:skill==='barrage'?3:1);
    },i);
    expect(shot).toBe(true);
  }
  await expect(page.locator('#list')).toHaveText('Play all');
  await page.click('#list');
  await expect(page.locator('#list')).toHaveText('Loop this');
  await page.click('#speed');
  await expect(page.locator('#speed')).toHaveText('½×');
  await page.click('#play');
  await expect(page.locator('#play')).toHaveText('Play');
});

test('Vault entry and waiting room open sign-in and keep the guest host seat',async({page})=>{
  await page.setViewportSize({width:740,height:360});
  await page.route('**/vault/world.js',r=>r.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  await page.route('**/api/platform',r=>r.fulfill({json:{account:null,config:{enabled:true},nonce:"test-nonce"}}));
  let linked=false;
  await page.route('**/api/vault',r=>{
    const data=r.request().postDataJSON();
    if(data.action==='linkAccount'){
      expect(data).toMatchObject({pid:'me',tok:'seat',code:'ABCD'});
      linked=true;
    }
    return r.fulfill({json:{phase:'lobby',version:linked?2:1,code:'ABCD',hostId:'me',meId:'me',guestSeat:!linked,
      tok:data.action==='create'?'seat':undefined,now:Date.now(),players:[{id:'me',name:linked?'Sky':'Guest',av:linked?'cat':'fox'}]}});
  });
  await page.goto('/vault.html');
  await page.waitForFunction(()=>window.Platform?.accountReady());
  const login=page.getByRole('button',{name:'Sign in',exact:true});
  await login.click();
  await expect(page.locator('#pf-c1')).toBeVisible();
  await page.locator('.pf-x').first().click();
  await page.fill('#name','Guest');
  await page.click('#create');
  await expect(page.locator('#roomCode')).toHaveText('ABCD');
  await login.click();
  await expect(page.locator('#pf-c1')).toBeVisible();
  await page.locator('.pf-x').first().click();
  await page.evaluate(()=>{
    Platform.account=()=>({id:'account',nick:'Sky',eq:{av:'cat'}});
    dispatchEvent(new Event('platform-account-change'));
  });
  await expect(page.locator('#vaultAccount')).toHaveText('Sky');
  await expect(page.locator('#start')).toBeVisible();
  expect(linked).toBe(true);
});

test('Vault lobby voice keeps LiveKit playback after distant spawns',async({browser,baseURL})=>{
  test.setTimeout(75000);
  const pages=await Promise.all([0,1].map(()=>browser.newPage({baseURL,viewport:{width:844,height:390}})));
  try{
    await Promise.all(pages.map(async(page,i)=>{
      await page.route('**/vault/world.js',r=>r.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
      // Use the real room and signaling endpoints, with synthetic LiveKit tracks.
      await page.route('**/api/vault',async r=>{
        const response=await r.fetch(),s=await response.json();
        if(r.request().postDataJSON().op==='join')s.livekit={url:'wss://fixture.livekit.cloud',token:'fixture'};
        if(s.phase==='run')s.players.forEach((p,i)=>{p.x=i?15:-15;p.z=0});
        await r.fulfill({response,json:s});
      });
      await page.route('**/vendor/livekit.js',r=>r.fulfill({contentType:'text/javascript',body:`
        import {Room as SDKRoom} from '/vendor/livekit.js?real';
        export {RoomEvent,Track} from '/vendor/livekit.js?real';
        export class Room extends SDKRoom {
          constructor(){super();this.connect=async()=>{};this.disconnect=async()=>{};
            this.localParticipant.publishTrack=async()=>({mute:async()=>{},unmute:async()=>{}});
            this.localParticipant.setTrackSubscriptionPermissions=(_,seats)=>{
              for(const {participantIdentity:id} of seats){
                const ctx=window.testTone.context,source=ctx.createOscillator(),dest=ctx.createMediaStreamDestination();
                source.connect(dest);source.start();
                const track={mediaStreamTrack:dest.stream.getAudioTracks()[0],
                  attach:audio=>{audio.srcObject=dest.stream},detach:audio=>{audio.srcObject=null}};
                this.remoteParticipants.set(id,{getTrackPublication:()=>({track})});
              }
            };
          }
        }
      `}));
      await page.addInitScript(()=>{
        navigator.mediaDevices.getUserMedia=async()=>{
          const ctx=new AudioContext(),tone=ctx.createOscillator(),dest=ctx.createMediaStreamDestination();
          tone.connect(dest);tone.start();await ctx.resume();
          window.testTone=tone;
          return dest.stream;
        };
      });
      await page.goto('/vault.html');
      await page.fill('#name','Player '+i);
    }));
    const [host,guest]=pages;
    await host.click('#create');
    await guest.fill('#code',await host.locator('#roomCode').innerText());
    await guest.click('#join');
    await Promise.all(pages.map(p=>p.getByRole('button',{name:'Join voice'}).click()));
    const playing=p=>p.evaluate(()=>{
      const audio=document.querySelector('#voice audio');
      return !!audio&&!audio.paused&&!audio.muted&&audio.volume===1&&audio.currentTime>0&&
        audio.srcObject?.getAudioTracks()[0]?.readyState==='live';
    });
    await Promise.all(pages.map(p=>expect.poll(()=>playing(p),{timeout:35000}).toBe(true)));
    await host.click('#start');
    await Promise.all(pages.map(async p=>{
      await expect(p.locator('#radar')).toBeVisible();
      const time=await p.locator('#voice audio').evaluate(a=>a.currentTime);
      await p.waitForFunction(at=>document.querySelector('#voice audio')?.currentTime>at+1,time);
      expect(await playing(p)).toBe(true);
      await expect(p.locator('#voice button').first()).toHaveAccessibleName('Mute microphone');
    }));
  }finally{await Promise.all(pages.map(p=>p.close()))}
});

test('desktop WASD survives holding through start and a non-Latin input layout',async({page})=>{
  await page.setViewportSize({width:1600,height:900});
  await page.route('**/vault/world.js',r=>r.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  const moves=[];
  page.on('request',req=>{
    if(req.url().endsWith('/api/vault')&&req.postDataJSON()?.input)moves.push(req.postDataJSON().input);
  });
  await page.goto('/vault.html');
  await page.fill('#name','Echo');
  await page.click('#create');
  await page.keyboard.down('w');
  await page.click('#start');
  await expect(page.locator('#radar')).toBeVisible();
  await page.keyboard.down('w'); // OS auto-repeat after the lobby switches to gameplay
  const direction=(x,z)=>expect.poll(()=>[moves.at(-1)?.x,moves.at(-1)?.z],{timeout:4500}).toEqual([x,z]);
  await direction(0,-1);
  await page.keyboard.up('w');
  await direction(0,0);
  for(const [code,key,x,z] of [['KeyA','ф',-1,0],['KeyS','ы',0,1],['KeyD','в',1,0],['KeyW','Process',0,-1]]){
    await page.dispatchEvent('body','keydown',{code,key});
    await direction(x,z);
    await page.dispatchEvent('body','keyup',{code,key});
    await direction(0,0);
  }
});

test('Vault host can review and remove players in the landscape lobby',async({page,request},info)=>{
  await page.route('**/vault/world.js',r=>r.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  await page.setViewportSize({width:844,height:390});
  await page.goto('/vault.html');
  await page.fill('#name','Captain');
  await page.click('#create');
  const code=await page.locator('#roomCode').innerText();
  const guest=await (await request.post('/api/vault',{data:{code,action:'join',name:'Fox'}})).json();
  await expect(page.locator('.party small').first()).toContainText('2/12');
  await addTestBot(page);
  await expect(page.locator('.party small').first()).toContainText('3/12');
  for(const [width,height] of [[667,320],[844,390],[1440,900]]){
    await page.setViewportSize({width,height});
    await expect(page.locator('#start')).toBeInViewport();
    await page.screenshot({path:info.outputPath('party'+width+'.png')});
  }
  await page.click('#players');
  await expect(page.locator('#members .member')).toHaveCount(3);
  await expect(page.getByRole('button',{name:'Manage Captain'})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('roster.png')});
  await page.getByRole('button',{name:'Manage Fox'}).click();
  await page.getByRole('button',{name:'Remove player',exact:true}).click();
  await page.click('#ask [value=no]');
  await page.click('#players');
  await page.getByRole('button',{name:'Manage Fox'}).click();
  await page.getByRole('button',{name:'Remove player',exact:true}).click();
  await page.click('#ask [value=yes]');
  await expect(page.locator('.party small').first()).toContainText('2/12');
  expect((await request.post('/api/vault',{data:{action:'state',code,pid:guest.meId,tok:guest.tok}})).status()).toBe(403);
});

test('hosts assign Jade and Coral in Players and the run uses the shared lineup',async({page,request},info)=>{
  await page.route('**/vault/world.js',r=>r.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  await page.setViewportSize({width:852,height:393});
  await page.goto('/vault.html');
  await page.fill('#name','Benny');
  await page.click('#create');
  const code=await page.innerText('#roomCode');
  const post=async data=>(await request.post('/api/vault',{data:{...data,code}})).json();
  const guest=await post({action:'join',name:'Riley'});
  const peer={pid:guest.meId,tok:guest.tok,action:'state'};
  for(const name of ['Kai','Luna','Zoe'])await post({action:'join',name});
  // Those guests joined outside the page: let its list catch up before counting.
  await expect(page.locator('.party small').first()).toContainText('5/12');
  await addTestBot(page);
  await expect(page.locator('.party small').first()).toContainText('6/12');
  await page.click('#mode');
  await expect(page.locator('#players')).toContainText('Assign teams');
  await page.click('#players');
  const move=name=>page.getByRole('button',{name:'Move '+name});
  await move('Benny to Coral').click();
  await expect(page.locator('#start')).toBeDisabled();
  await expect(move('Benny to Jade')).toBeVisible();
  await move('Riley to Jade').click();
  await expect(move('Riley to Coral')).toBeVisible();
  await expect(page.locator('#start')).toBeEnabled();
  const sides=s=>s.players.map(p=>p.side);
  expect(sides(await post(peer))).toEqual([1,0,0,1,0,1]);
  for(const [width,height] of [[667,320],[852,393]]){
    await page.setViewportSize({width,height});
    expect(await page.locator('#roster').evaluate(d=>d.scrollWidth<=d.clientWidth)).toBe(true);
    await page.screenshot({path:info.outputPath('teams'+width+'.png')});
  }
  await page.getByRole('button',{name:'Close players'}).click();
  await page.click('#start');
  await expect(page.locator('#stats')).toContainText('Coral');
  expect(sides(await post(peer))).toEqual([1,0,0,1,0,1]);
});

test('host party controls fit a short landscape browser with both map and mode visible',async({page},info)=>{
  await page.route('**/vault/world.js',route=>route.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  await page.setViewportSize({width:738,height:336});
  await page.goto('/vault.html');
  await expect(page.locator('#stats .turn-name')).toHaveText('Vault Rush');
  for(const [width,height] of [[568,280],[738,336],[844,390]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:info.outputPath('entry-'+width+'.png')});
    expect(await page.locator('#panel').evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1)).toBe(true);
  }
  await page.fill('#name','appletrees');
  await page.click('#create');
  await addTestBot(page);
  await expect(page.locator('#mode')).toBeEnabled();
  await expect(page.locator('#mapLook')).toBeVisible();
  await page.evaluate(()=>document.documentElement.style.setProperty('--app-left','55px'));
  for(const teams of [false,true]){
    if(teams){
      await page.click('#mode');
      await expect(page.locator('#mode')).toContainText('Teams');
    }
    for(const [width,height] of [[738,336],[568,280],[667,320],[852,393],[1106,504]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:info.outputPath('party-'+width+'-'+teams+'.png')});
      const clipped=await page.locator('#panel').evaluate(panel=>{
        const box=panel.getBoundingClientRect();
        return [panel,...panel.querySelectorAll('button')].filter(el=>{
          const bounds=el.getBoundingClientRect();
          return bounds.right>box.right+1||bounds.left<box.left-1||el.scrollWidth>el.clientWidth+1||
            bounds.bottom>box.bottom+1||bounds.top<box.top-1||el.scrollHeight>el.clientHeight+1;
        }).map(el=>el.id);
      });
      expect(clipped).toEqual([]);
    }
  }
});

test('HD map is a personal choice: it loads on request, keeps the seat and never touches Classic',async({page},info)=>{
  test.setTimeout(120000);
  const errors=[],files=[],ground=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push(m.text())});
  page.context().on('request',r=>{if(r.url().includes('/models/vault/hd/'))files.push(r.url().split('/').pop().split('?')[0]);if(/\/vault\/tex\/(rock|grass|paver)/.test(r.url()))ground.push(r.url())});
  await page.setViewportSize({width:852,height:393});
  await page.goto('/vault.html');
  await page.locator('#name').fill('Sky');
  await page.locator('#create').click();
  await expect(page.locator('#mapLook')).toHaveText('Map · Classic ⇄');
  const room=await page.locator('#roomCode').innerText();
  expect(files).toEqual([]);
  ground.length=0;
  await page.locator('#mapLook').click();
  await expect(page.locator('#mapLook')).toHaveText('Map · HD ⇄',{timeout:60000});
  await expect(page.locator('#roomCode')).toHaveText(room);
  // Every file once, and none of the Classic ground that HD covers.
  expect(files.filter(f=>f.endsWith('.bin')&&!f.includes('-far')).sort()).toEqual(['astral-mark.bin','astral.bin','court.bin','glacier-mark.bin','glacier.bin','inferno-mark.bin','inferno.bin','vault.bin','verdant-mark.bin','verdant.bin']);
  // The lighter shapes for distant pieces follow once the map is up, one for each of the files above.
  await expect.poll(()=>files.filter(f=>f.includes('-far')).map(f=>f.replace('-far','')).sort(),{timeout:45000}).toEqual(files.filter(f=>f.endsWith('.bin')&&!f.includes('-far')).sort());
  expect(new Set(files).size).toBe(files.length);
  expect(ground).toEqual([]);
  await page.locator('#start').click();
  await expect(page.locator('#controls')).toBeVisible();
  await page.waitForTimeout(3500);
  await page.screenshot({path:info.outputPath('hd.png')});
  expect(errors).toEqual([]);
});

test('HD map still loads in browsers that cannot unpack it in the background',async({page})=>{
  test.setTimeout(90000);
  await page.addInitScript(()=>{const Real=Worker;window.Worker=function(url,options){if(String(url).includes('hd-worker'))throw new Error('no module workers');return new Real(url,options)}});
  await page.goto('/vault.html?map=hd');
  await expect(page.locator('#mapLook')).toHaveText('Map · HD ⇄',{timeout:60000});
});

test('HD map falls back to Classic when its files cannot load',async({page})=>{
  await page.route('**/models/vault/hd/**',r=>r.abort());
  await page.addInitScript(()=>{if(!localStorage.getItem('vr-options'))localStorage.setItem('vr-options','{"map":"hd"}')});
  await page.goto('/vault.html');
  await expect(page.locator('#mapLook')).toHaveText('Map · Classic ⇄',{timeout:60000});
});

test('Vault guide covers the loot pool, pauses motion and fits landscape',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/vault/world.js',route=>route.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  await page.setViewportSize({width:738,height:336});
  await page.goto('/vault.html');
  await page.click('#menu');
  await page.click('#help');
  await expect(page.locator('#guideText')).toContainText('Bank gold');
  await expect(page.locator('#guideMotion')).toHaveAttribute('aria-label','Play animation');
  const video=page.locator('#guideStage video');
  await expect(video).toHaveJSProperty('paused',true);
  await page.click('#guideMotion');
  async function checkLessons(names){
    const buttons=page.locator('#guideList button');
    await expect(buttons).toHaveCount(names.length);
    for(const [i,name] of names.entries()){
      await buttons.nth(i).click();
      await expect(video).toHaveAttribute('src','/vault/lessons/'+name+'.mp4');
      await expect.poll(()=>video.evaluate(v=>v.currentTime>0&&v.videoWidth>0&&v.loop&&v.muted&&v.playsInline)).toBe(true);
    }
  }
  await checkLessons(['bank','move','jump','fight','air','bag','revive']);
  await page.click('#rules nav button:nth-child(2)');
  const items=page.locator('#guideList button');
  await expect(items).toHaveCount(await page.evaluate(()=>vaultSimulation.ITEMS.length));
  const clips=[];
  for(const item of await items.all()){
    await item.click();
    await expect.poll(()=>video.evaluate(v=>v.currentTime>0&&v.videoWidth>0&&v.loop&&v.muted&&v.playsInline)).toBe(true);
    clips.push(await video.evaluate(v=>v.src.split('/').pop().split('.')[0]));
    await expect(page.locator('#guideText p')).toHaveCount(2);
  }
  expect(clips.sort()).toEqual(await page.evaluate(()=>[...vaultSimulation.ITEMS].sort()));
  await items.first().click();
  await expect.poll(()=>video.evaluate(v=>v.currentTime)).toBeGreaterThan(.1);
  await page.click('#guideMotion');
  await expect(video).toHaveJSProperty('paused',true);
  await page.click('#guideZoom');
  await expect(items.first()).toBeHidden();
  await expect(video).toBeVisible();
  await page.screenshot({path:info.outputPath('expanded.png')});
  await page.click('#guideZoom');
  await expect(items.first()).toBeVisible();
  for(const [width,height] of [[568,280],[738,336],[844,390],[1280,720]]){
    await page.setViewportSize({width,height});
    await page.screenshot({path:info.outputPath('guide'+width+'.png')});
    expect(await page.locator('#guideList button').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent))).toEqual([]);
  }
  await page.click('#rules nav button:last-child');
  await expect(video).toHaveJSProperty('paused',true);
  await page.click('#guideMotion');
  await checkLessons(['chest','drop','rush','power','spring','guard','warp']);
  await page.getByRole('button',{name:'Guardians',exact:true}).click();
  await expect(page.locator('#guideText')).toContainText('600');
  await page.keyboard.press('Escape');
  await expect(page.locator('#rules')).toBeHidden();
  await expect(video).toHaveCount(0);
  await expect(page.locator('#menu')).toBeFocused();
});

test('island robots automatically assemble and switch the HUD to pilot controls',async({page})=>{
  await page.setViewportSize({width:844,height:390});
  await page.route('**/vault/world.js',r=>r.fulfill({contentType:'text/javascript',body:'export function world(){}'}));
  let stage='reserved',ack=0;
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/vault',async route=>{
    const body=route.request().postDataJSON();
    const response=await route.fetch(),r=await response.json();
    if(r.phase==='run'){

      if(body.input?.op==='slide'&&stage==='riding')stage='exited';
      Object.assign(r,{tick:r.now-20,start:r.now-5000,end:r.now+295000,tricks:[0,1,2,3]});
      const p=r.players[0];
      // Acknowledge inputs even during the real room's pre-match countdown.
      p.seq=ack=Math.max(ack,body.input?.seq||0,p.seq||0);
      Object.assign(p,{x:31,z:31,y:0,item:'bomb',ammo:2,spare:'hook',spareAmmo:2});
      r.world.pads=[];r.world.summoners=[[],[]];r.world.sealReady=[r.end,0,0,0];
      r.world.sites=[{type:0,i:0,x:31,z:31,hp:stage==='reserved'?300:0}];
      if(stage==='assembling')Object.assign(p,{robot:'verdant',boarded:r.now-300,assembleUntil:r.now+3100,hull:300,robotUntil:r.now+33100});
      if(stage==='riding')Object.assign(p,{robot:'verdant',hull:247});
    }
    await route.fulfill({response,json:r});
  });
  await page.goto('/vault.html');
  await page.fill('#name','Pilot');
  await page.click('#create');await page.click('#start');
  await expect(page.locator('#grab')).toContainText('Throw');
  stage='assembling';
  await expect(page.locator('#islandPower')).toContainText('Protected');
  await expect(page.locator('#punch')).toBeHidden();
  stage='riding';
  await expect(page.locator('#grab')).toContainText('Quake');
  await expect(page.locator('#healthText')).toHaveText('247/300');
  await expect(page.locator('#islandPower')).toHaveText('Verdant · Pilot 100 HP');
  await expect(page.locator('#replace')).toContainText('Thorns');
  await expect(page.locator('#replace')).toBeVisible();
  await expect(page.locator('#inventory')).toBeHidden();
  await expect(page.locator('#slide')).toContainText('Exit');
  await page.keyboard.press('Shift');
  await expect(page.locator('#inventory')).toBeVisible();
  await expect(page.locator('#swap')).toBeVisible();
  expect(errors).toEqual([]);
});
