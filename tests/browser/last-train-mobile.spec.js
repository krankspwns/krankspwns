const { test, expect } = require('@playwright/test');
test.use({ launchOptions: require('./last-train-webgl') });

// A live refresh can replace an element between finding and measuring it.
const boxOf = async locator => {
  let box;
  await expect.poll(async () => !!(box = await locator.boundingBox())).toBe(true);
  return box;
};

for (const [width,height] of [[568,320],[740,369],[852,393],[1024,768]]) {
  test('Last Train app landscape at '+width, async ({browser,baseURL},info) => {
    const context = await browser.newContext({baseURL,viewport:{width,height},userAgent:width===852?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) GameRoomMobile/3':'GameRoomMobile/3',reducedMotion:width===740?'no-preference':'reduce'});
    try {
      const page = await context.newPage();
      const shot = async name => {
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        if (name !== 'ticket') {
          // No bar and no dock: the station fills the screen, and one menu holds the room controls.
          if (await page.locator('#lt-app.full-scene').count()) {
            await expect(page.locator('.lt-gamecard')).toBeHidden();
            await expect(page.locator('#pf-dock')).toBeHidden();
            await expect(page.locator('.train-menu summary')).toBeInViewport({ratio:0.99});
          } else {
            expect((await boxOf(page.locator('.lt-header'))).height).toBeLessThanOrEqual(48);
            const controls = await boxOf(page.locator('.gamecard-buttons'));
            expect(controls.x + controls.width).toBeLessThanOrEqual((await boxOf(page.locator('#pf-dock'))).x);
          }
        }
        if (name.includes('lobby')) {
          const panel = page.locator('.waiting-panel.panel');
          expect(await panel.evaluate(n => n.scrollHeight <= n.clientHeight + 1 && n.scrollWidth <= n.clientWidth + 1)).toBe(true);
          const settings = await boxOf(panel);
          // The platform runs edge to edge. The settings float inside it, clear of any cutout.
          const frame = await page.locator('.lobby-grid').boundingBox();
          expect(frame).toEqual({x:0,y:0,width,height});
          const clear = width === 852 ? 59 : 10;
          expect(settings.x + settings.width).toBeCloseTo(width - clear, 0);
          expect(await panel.evaluate(n => getComputedStyle(n).paddingLeft === getComputedStyle(n).paddingRight)).toBe(true);
          await expect(panel.getByRole('switch')).toHaveCount(4);
          await expect(panel.getByRole('button',{name:'Choose Roles'})).toBeInViewport({ratio:0.99});
        }
        await page.screenshot({path:info.outputPath(name+'.png')});
      };
      await page.goto('/last-train.html');
      if (width === 852) {
        await page.evaluate(() => document.documentElement.style.cssText = '--app-left:59px;--app-right:59px;--app-bottom:21px');
        expect((await page.locator('.home-link').boundingBox()).x).toBeGreaterThanOrEqual(59);
        expect((await page.locator('#lt-app').boundingBox()).width).toBe(width);
      }
      await page.locator('.rd-bycode').click();
      await expect(page.locator('.join-go')).toBeInViewport({ratio:0.99});
      await page.locator('.rd-bycode').click();
      await expect(page.locator('.intro')).toBeInViewport();
      await shot('ticket');
      await page.locator('.cta-create').click();
      await page.locator('#lt-name').fill('Traveller'); await page.locator('.rd-setup .rd-open').click();
      await expect(page.locator('.room-code')).toBeVisible();
      const start=page.getByRole('button',{name:'START JOURNEY'});
      await expect(start).toBeInViewport({ratio:0.99});
      // Empty places on the platform are shortcuts to the invite menu until five have arrived.
      const travellers=page.locator('.seat:not(.open-seat)'), openPlaces=page.locator('.invite-seat');
      await expect(page.locator('.lobby-grid .boarding-model.ready')).toHaveAttribute('data-loaded','1',{timeout:30000});
      await expect(openPlaces).toHaveCount(4);
      await openPlaces.last().click();
      await expect(page.locator('.lt-invite-menu')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('.room-code')).toHaveText(/^[A-Z]{4}$/);
      // Profile and Players stand beside the platform sign, bots above the last invite place. The rest is in the menu.
      const beside=page.locator('.platform-side');
      for(const name of ['Profile','Players'])await expect(beside.getByRole('button',{name})).toBeInViewport({ratio:0.99});
      await expect(page.locator('.bot-stack').getByRole('button',{name:'Add a bot'})).toBeInViewport({ratio:0.99});
      await page.locator('.train-menu summary').click();
      for(const name of ['Settings','How to play','Sound','Language','Leave'])await expect(page.locator('.train-menu').getByRole('button',{name,exact:true})).toBeInViewport({ratio:0.99});
      await page.locator('.train-menu summary').click();
      for(let i=2;i<=5;i++){
        await page.getByRole('button',{name:'Add a bot'}).click();
        await expect(travellers).toHaveCount(i);
      }
      await expect(page.locator('.train-menu .lt-topbar')).toBeHidden();
      await expect(openPlaces).toHaveCount(1); // one stays until the train is full
      await expect(start).toBeEnabled();
      const glimmer=()=>start.evaluate(n=>getComputedStyle(n,'::after').animationName);
      expect(await glimmer()).toBe(width===740?'ticket-gold-glint':'none');
      await expect(page.getByRole('group',{name:'Speaking mode'})).toHaveCount(0);
      await expect(page.getByText('How will everyone talk each round?')).toHaveCount(0);
      await expect(page.getByRole('group',{name:'Journey pace'})).toBeInViewport();
      await expect(page.locator('.roster .lt-player-face .pf-av')).toHaveCount(5);
      await expect(page.locator('.lobby-grid .portrait-passengers,.lobby-grid .portrait-roles,.lobby-grid .portrait-role-additional')).toHaveCount(0);
      await expect(page.locator('.seat .seat-label').last()).toBeInViewport({ratio:0.98});
      await page.locator('.train-menu summary').click();
      await expect(page.locator('.lt-topbar .lt-fabs')).toBeHidden();
      await expect(page.locator('.train-menu .tile-lang')).toBeVisible();
      await shot('tools');
      await page.keyboard.press('Escape');
      await expect(page.locator('.lobby-grid .boarding-model.ready')).toHaveAttribute('data-loaded','5',{timeout:30000});
      await expect(page.locator(".bot-stack .pf-bot-row button")).toHaveCount(2);
      await expect(page.locator('.train-menu')).not.toHaveAttribute('open','');
      await page.locator('.train-menu summary').evaluate(n=>n.blur());
      await shot('lobby');
      if (width === 740) {
        await page.getByRole("button",{name:"Remove a bot"}).click();
        await expect(travellers).toHaveCount(4);
        await expect(start).toBeDisabled();
        // The button may be replaced by a refresh between locating it and reading its style.
        await expect.poll(glimmer).toBe('none');
        await page.getByRole("button",{name:"Add a bot"}).click();
        await expect(start).toBeEnabled();
      }
      if (width === 852) {
        // Flipping between landscape directions leaves the same viewport and insets.
        const rotate = angle => page.evaluate(value => {
          Object.defineProperty(screen.orientation,'angle',{configurable:true,value});
          screen.orientation.dispatchEvent(new Event('change'));
        }, angle);
        const roster = page.locator('.roster-panel');
        const settings = page.locator('.waiting-panel.panel');
        const before = await roster.boundingBox();
        const originalPanel = await settings.boundingBox();
        await rotate(90);
        const expanded = await roster.boundingBox();
        const shifted = await settings.boundingBox();
        expect(shifted.width).toBeCloseTo(originalPanel.width);
        expect(shifted.x + shifted.width).toBeCloseTo(width - 16);
        expect(expanded.width - before.width).toBeCloseTo(43);
        await page.screenshot({path:info.outputPath('island-left.png')});
        await rotate(270);
        expect(await settings.boundingBox()).toEqual(originalPanel);
        expect(await roster.boundingBox()).toEqual(before);
        const picker = page.locator('.pace-picker');
        const pace = picker.locator('summary');
        const saved = () => page.waitForResponse(r => r.url().includes('/api/last-train') && r.request().method()==='POST' && r.request().postDataJSON().action==='settings');
        expect((await page.locator('.roster-panel').boundingBox()).width).toBeGreaterThan(600);
        await expect(pace).toHaveText('Full Journey');
        await pace.hover();
        await page.mouse.down();
        await expect(picker.getByText('Quick Journey')).toBeVisible();
        await page.mouse.up();
        expect((await picker.getByText('Quick Journey').boundingBox()).height).toBeGreaterThanOrEqual(44);
        await shot('pace');
        let save = saved();
        await picker.getByText('Quick Journey').click();
        expect((await (await save).json()).settings.quick).toBe(true);
        await expect(pace).toHaveText('Quick Journey');
        await expect(picker.getByText('Full Journey')).toBeHidden();
        await pace.press('Enter');
        save = saved();
        await picker.getByRole('button',{name:'Full Journey'}).click();
        expect((await (await save).json()).settings.quick).toBe(false);
        await pace.click();
        await expect(picker).toHaveAttribute('open','');
        await page.keyboard.press('Escape');
        await expect(picker).not.toHaveAttribute('open','');
        const events = page.getByRole('switch',{name:'Carriage Events'});
        for (const enabled of [false,true]) {
          save = saved();
          await events.click();
          expect((await (await save).json()).settings.events).toBe(enabled);
          await expect(events).toBeChecked({checked:enabled});
        }
        await page.getByRole('button',{name:'Hide room settings'}).click();
        await expect(settings).toBeHidden();
        expect((await roster.boundingBox()).width).toBeGreaterThan(before.width+100);
        await page.screenshot({path:info.outputPath('expanded.png')});
        await page.locator('.seat.mine .inspect-seat').click();
        await expect(page.locator('.traveller-profile')).toContainText('HOST');
        await page.locator('.traveller-profile .roster-close').click();
        await page.getByRole('button',{name:'Show room settings'}).click();
        await expect(settings).toBeVisible();
        const original = await page.locator('.lobby-grid .boarding-model').elementHandle();
        for (let count = 6; count <= 12; count++) {
          await page.getByRole('button',{name:'Add a bot'}).click();
          await expect(page.locator('.roster .lt-player-face .pf-av')).toHaveCount(count);
        }
        await page.keyboard.press('Escape');
        await expect(page.locator('.seat .seat-label').last()).toBeInViewport({ratio:0.98});
        await expect(page.locator('.lobby-grid .boarding-model')).toHaveAttribute('data-loaded','12',{timeout:30000});
        await expect(openPlaces).toHaveCount(0);
        expect(await original.evaluate(canvas => canvas === document.querySelector('.lobby-grid .boarding-model'))).toBe(true);
        expect((await page.locator(".roster .inspect-seat").first().boundingBox()).width).toBeGreaterThan(44);
        await shot('full-lobby');
        await page.emulateMedia({reducedMotion:'no-preference'});
        const initial = await original.screenshot();
        await expect.poll(async () => (await original.screenshot()).equals(initial)).toBe(false);
      }
      await page.locator('.team-counts').click();
      await expect(page.getByRole('dialog',{name:'Roles This Journey'})).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(start).toBeInViewport({ratio:0.99});
      const starting = page.waitForResponse(r => r.url().includes('/api/last-train') && r.request().method() === 'POST' && r.request().postDataJSON().action === 'start');
      await start.click();
      expect((await (await starting).json()).openFloor).toBe(true);
      await expect(page.locator('.intro-footer button')).toBeInViewport({ratio:0.99});
      await expect(page.locator('.team-intros')).toBeInViewport();
      await shot('briefing');
      if (width === 740) {
        // Hold the room where cabins are found. Otherwise night can fall, and close the
        // ticket, before a slow machine has looked at it.
        let cabins;
        await page.route('**/api/last-train**',async route=>{
          try {
            const response=await route.fetch(), json=await response.json();
            if(json.phase==='settling') cabins??=json;
            await route.fulfill({response,json:cabins||json});
          } catch {await route.abort().catch(()=>{});}
        });
        await page.locator('.intro-footer button').click();
        await expect(page.locator('.boarding-person')).toHaveCount(5);
        await expect(page.locator('[data-focus=pause]')).toHaveCount(0);
        await expect(page.locator('.shuffle-overlay')).toHaveCount(0);
        await expect(page.locator('.boarding-cinema')).toBeInViewport({ratio:.99});
        await expect(page.locator('.boarding-person').last()).toBeInViewport({ratio:.99});
        await page.screenshot({path:info.outputPath('five-boarding.png')});
        await expect(page.locator('.role-dock.revealed')).toBeVisible();
        await expect(page.locator('.boarding-departure')).toHaveCount(0);
        await expect(page.locator('.ticket-face')).toBeInViewport({ratio:.99});
      }
    } finally {await context.close();}
  });
}

test('largest briefing shows every public role and opens abilities in place', async ({browser,baseURL},info)=>{
  const {call}=require('../helpers'), handler=require('../../api/last-train');
  const rules=require('../../lib/last-train-rules'), store=require('../../lib/last-train-store');
  const make=async(action,extra)=>(await call(handler,{action,requestId:crypto.randomUUID(),...extra})).j;
  const host=await make('create',{name:'Host'});
  for(let i=1;i<12;i++) await make('join',{name:'Guest '+i,code:host.code});
  const room=await store.load(host.code);
  room.settings.roles={passengers:['careful','brave','witness','speaker'],crew:['inspector','porter','signalman'],bad:['blocker','smuggler']};
  room.settings.autoShuffle=false;
  rules.start(room);
  // Keep the briefing visible across all three sizes, even when screenshot
  // rendering takes longer than the real game's twenty-second countdown.
  const briefing=rules.view(room,room.players.find(p=>p.id===host.meId));
  const page=await browser.newPage({baseURL,userAgent:'GameRoomMobile/3',reducedMotion:'reduce',viewport:{width:568,height:320}});
  try {
    await page.addInitScript(s=>localStorage.setItem('lt-seat',JSON.stringify(s)),{code:host.code,pid:host.meId,tok:host.tok});
    await page.route('**/api/last-train**',route=>route.fulfill({json:briefing}));
    await page.goto('/last-train.html');
    const cards=page.locator('.brief-role');
    await expect(cards).toHaveCount(11);
    for(const [width,height] of [[568,320],[852,393],[1024,768]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(insets=>document.documentElement.style.cssText=insets,width===852?'--app-left:59px;--app-right:59px;--app-bottom:21px':'');
      await page.screenshot({path:info.outputPath('teams-'+width+'.png')});
      await expect(page.locator('.intro-footer button')).toBeInViewport({ratio:.99});
      for(const card of await cards.all()) await expect(card).toBeInViewport({ratio:.99});
    }
    await cards.first().click();
    await expect(page.locator('.brief-dialog .brief-detail')).toBeVisible();
    await page.locator('.brief-dialog button').click();
    await expect(cards.first()).toBeFocused();
  } finally {await page.close()}
});

test('boarding and private tickets fit landscape without scrolling', async ({browser,baseURL},info)=>{
  const {call}=require('../helpers'), handler=require('../../api/last-train');
  const rules=require('../../lib/last-train-rules'), store=require('../../lib/last-train-store');
  const make=async(action,extra)=>(await call(handler,{action,requestId:crypto.randomUUID(),...extra})).j;
  const host=await make('create',{name:'Traveller'});
  for(let i=1;i<12;i++) await make('join',{name:'Guest '+i,code:host.code});
  const room=await store.load(host.code);
  room.settings.roles={passengers:['careful','brave','witness','speaker'],crew:['inspector','conductor','signalman'],bad:['blocker','smuggler']};
  room.settings.autoShuffle=false;
  rules.start(room);
  rules.board(room);
  let me=room.players.find(p=>p.role==='smuggler');
  const page=await browser.newPage({baseURL,userAgent:'GameRoomMobile/3',reducedMotion:'reduce',viewport:{width:568,height:320}});
  const sizes=[[568,320],[852,393],[1024,768]];
  async function preview(name,selector){
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      await page.evaluate(insets=>document.documentElement.style.cssText=insets,width===852?'--app-left:59px;--app-right:59px;--app-bottom:21px':'');
      const clock=page.locator(name==='boarding'?'.platform-scene .journey-clock':'.drawer-handle .journey-clock');
      // The page may redraw the clock while it is being measured.
      await expect.poll(()=>clock.evaluate(el=>{
        const a=el.getBoundingClientRect(), b=el.querySelector('small').getBoundingClientRect();
        return b.left>a.left && b.right<a.right && b.top>a.top && b.bottom<a.bottom;
      })).toBe(true);
      await page.screenshot({path:info.outputPath(name+'-'+width+'.png')});
      if(name==='boarding'){
        const rows=page.locator('.boarding-person');
        expect((await rows.first().boundingBox()).height).toBeGreaterThan(26);
        await expect(rows.last()).toBeInViewport({ratio:.99});
        await expect(page.locator('.bp-stub b').last()).toBeInViewport({ratio:.99});
      }
      const box=page.locator(selector);
      await expect(box).toBeInViewport({ratio:.99});
      expect(await box.evaluate(n=>[n.scrollHeight-n.clientHeight,n.scrollWidth-n.clientWidth])).toEqual([0,0]);
    }
  }
  try{
    await page.addInitScript(s=>localStorage.setItem('lt-seat',JSON.stringify(s)),{code:host.code,pid:me.id,tok:host.tok});
    await page.route('**/api/last-train**',route=>route.fulfill({json:rules.view(room,me)}));
    await page.goto('/last-train.html');
    await expect(page.locator('.boarding-person')).toHaveCount(12);
    await expect(page.locator('.boarding-model.ready')).toHaveAttribute('data-loaded','12',{timeout:15000});
    await expect(page.locator('.boarding-video')).toHaveCount(0);
    await preview('boarding','.platform-scene');
    rules.beginNight(room);
    room.version++;
    await expect(page.locator('.role-dock.revealed')).toBeVisible();
    await expect(page.locator('.ticket-cabin b')).toHaveText(String(rules.view(room,me).players.find(p=>p.id===me.id).seat).padStart(2,'0'));
    await expect(page.locator('.ticket-model.ready')).toBeVisible();
    await expect(page.locator('.ally-models.ready')).toHaveAttribute('data-loaded','2');
    await expect(page.locator('.ticket-ally.has-model')).toHaveCount(2);
    await preview('role','.drawer-content');
    await page.getByRole('button',{name:'Hide Role'}).click();
    await expect(page.locator('.ticket-copy')).toBeHidden();
    await expect(page.locator('.ally-models')).toHaveCount(0);
    await page.getByRole('button',{name:'Show Role'}).click();
    await expect(page.locator('.ticket-copy')).toBeVisible();
    me=room.players.find(p=>p.role==='conductor');
    room.version++;
    await expect(page.locator('.ticket-copy b')).toHaveText('Conductor');
    await expect(page.locator('.ally-models')).toHaveCount(0);
    await preview('crew','.drawer-content');
  } finally {await page.close()}
});

test('landscape guests see the compact read-only rules and team counts', async ({browser,baseURL},info)=>{
  const {call}=require('../helpers'), handler=require('../../api/last-train');
  const make=async(action,extra)=>(await call(handler,{action,requestId:crypto.randomUUID(),...extra})).j;
  const host=await make('create',{name:'Host'});
  let guest;
  for(let i=1;i<5;i++) guest=await make('join',{name:'Guest '+i,code:host.code});
  const page=await browser.newPage({baseURL,userAgent:'GameRoomMobile/3',reducedMotion:'reduce',viewport:{width:568,height:320}});
  try {
    await page.addInitScript(s=>localStorage.setItem('lt-seat',JSON.stringify(s)),{code:host.code,pid:guest.meId,tok:guest.tok});
    await page.route('**/api/last-train**',route=>route.fulfill({json:guest}));
    await page.goto('/last-train.html');
    await expect(page.locator('.rules-summary')).toBeHidden();
    await page.getByRole('button',{name:'Show room settings'}).click();
    await expect(page.locator('.rules-summary')).toBeInViewport({ratio:.99});
    await expect(page.locator('.team-counts')).toBeInViewport({ratio:.99});
    await expect(page.locator('.waiting-panel.panel :is(button,input,summary):visible')).toHaveCount(0);
    await page.screenshot({path:info.outputPath('guest.png')});
  } finally {await page.close()}
});

test('landscape lobby keeps players beside the sign, bots and invites on the platform and the rest in the menu, without a game switcher', async ({browser,baseURL},info)=>{
  const {call}=require('../helpers'), handler=require('../../api/last-train');
  const make=async(action,extra)=>(await call(handler,{action,requestId:crypto.randomUUID(),...extra})).j;
  const host=await make('create',{name:'Host'});
  await make('join',{name:'Friend',code:host.code});
  const page=await browser.newPage({baseURL,userAgent:'GameRoomMobile/3',reducedMotion:'reduce',viewport:{width:812,height:375}});
  try {
    await page.addInitScript(s=>localStorage.setItem('lt-seat',JSON.stringify(s)),{code:host.code,pid:host.meId,tok:host.tok});
    await page.route('**/api/last-train**',async route=>{
      const req=route.request();
      const res=await call(handler,req.method()==='POST'?req.postDataJSON():null,Object.fromEntries(new URL(req.url()).searchParams),req.headers());
      await route.fulfill({status:res.s,json:res.j});
    });
    await page.goto('/last-train.html');
    await page.evaluate(()=>document.documentElement.style.cssText='--app-left:59px;--app-right:59px;--app-bottom:21px');
    await expect(page.locator('.pf-switch-game')).toBeHidden();
    await expect(page.locator('#pf-dock')).toBeHidden();
    const menu=page.locator('.train-menu');
    const beside=page.locator('.platform-side');
    const bots=page.locator('.bot-stack');
    await bots.getByRole('button',{name:'Add a bot'}).click();
    await expect(beside.getByRole('button',{name:'Players',exact:true})).toBeInViewport({ratio:0.99});
    for(const name of ['Add a bot','Remove a bot'])await expect(bots.getByRole('button',{name,exact:true})).toBeInViewport({ratio:0.99});
    await menu.locator('summary').click();
    const sheet=await boxOf(menu.locator('.lt-topbar'));
    expect(sheet.x).toBeGreaterThanOrEqual(59);
    expect(sheet.y+sheet.height).toBeLessThanOrEqual(375-21);
    await page.screenshot({path:info.outputPath('host-controls.png')});
    // Reduced motion used to keep the wider platform's seat coordinates after resize.
    await expect(page.locator('.boarding-model.ready')).toBeVisible({timeout:30000});
    await page.setViewportSize({width:568,height:320});
    await page.evaluate(()=>document.documentElement.style.cssText='');
    await expect.poll(()=>page.evaluate(()=>{
      const footer=document.querySelector('.departure-controls').getBoundingClientRect();
      const settings=document.querySelector('.waiting-panel.panel').getBoundingClientRect();
      const invites=[...document.querySelectorAll('.invite-seat')];
      return invites.length>0 && invites.every(button=>{
        const box=button.getBoundingClientRect();
        return box.width>0 && box.left>=0 && box.right<=settings.left && box.bottom<=footer.top;
      });
    })).toBe(true);
    await page.keyboard.press('Escape');
    await page.locator('.invite-seat').first().click();
    await expect(page.locator('.lt-invite-menu')).toBeInViewport({ratio:0.99});
    await page.keyboard.press('Escape');
    await page.locator('.platform-head').getByRole('button',{name:'Profile'}).click();
    await expect(page.getByRole('dialog').first()).toBeVisible();
  } finally {await page.close()}
});

test('landscape browser carries the live cast from the lobby onto the platform and the train',async({browser,baseURL},info)=>{
  const {call}=require('../helpers'), handler=require('../../api/last-train');
  const rules=require('../../lib/last-train-rules'), store=require('../../lib/last-train-store');
  const make=async(action,extra)=>(await call(handler,{action,requestId:crypto.randomUUID(),...extra})).j;
  const host=await make('create',{name:'Traveller'});
  for(let i=1;i<5;i++) await make('join',{name:'Guest '+i,code:host.code});
  const room=await store.load(host.code), me=room.players[0];
  const page=await browser.newPage({baseURL,reducedMotion:'no-preference',viewport:{width:852,height:393}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try {
    await page.addInitScript(s=>localStorage.setItem('lt-seat',JSON.stringify(s)),{code:host.code,pid:host.meId,tok:host.tok});
    await page.route('**/api/last-train**',route=>route.fulfill({json:rules.view(room,me)}));
    await page.goto('/last-train.html');
    await expect(page.locator('.compact-room .seat:not(.open-seat)')).toHaveCount(5);
    // One scene from the lobby to the train pulling away.
    await expect(page.locator('.lobby-grid .boarding-model.ready')).toHaveAttribute('data-loaded','5',{timeout:30000});
    const canvas=await page.locator('.boarding-model').elementHandle();
    rules.start(room);room.version++;
    room.paused=true;room.pauseRemaining=10000;room.deadline=null;
    await expect(page.locator('.role-intro .boarding-model.ready')).toHaveAttribute('data-loaded','5',{timeout:30000});
    expect(await canvas.evaluate(n=>n.isConnected)).toBe(true);
    rules.board(room);room.version++;
    room.paused=true;room.pauseRemaining=3850;room.deadline=null;
    await expect(page.locator('.boarding-cinema .boarding-model.ready')).toBeInViewport({ratio:.99});
    expect(await canvas.evaluate(n=>n.isConnected)).toBe(true);
    await expect(page.locator('.boarding-video')).toHaveCount(0);
    await page.screenshot({path:info.outputPath('web-platform.png')});
    Object.assign(room,{phase:'finished',paused:false,deadline:null,winner:'good',winReason:'No saboteurs remain.'});
    room.version++;
    const cast=page.locator('.winner-person');
    await expect(cast).toHaveCount(room.players.filter(p=>rules.group(p)!=='saboteur').length);
    // The live party on the train roof: everyone loaded, and the winners' plates hung by the scene.
    await expect(page.locator('.ending-stage.ready canvas')).toHaveAttribute('data-loaded',String(room.players.length),{timeout:30000});
    await expect(cast.first()).toBeVisible({timeout:15000});
    await expect(page.getByRole('heading',{name:'The good team wins!'})).toBeInViewport({ratio:.99});
    const party=await page.locator('.ending-stage canvas').elementHandle();
    room.version++;
    await page.waitForTimeout(1500);
    expect(await party.evaluate(n=>n.isConnected)).toBe(true);
    await expect(page.locator('.victory-actions .departure-button')).toBeInViewport({ratio:.99});
    await page.screenshot({path:info.outputPath('web-results.png')});
    expect(errors).toEqual([]);
  } finally {await page.close();}
});
