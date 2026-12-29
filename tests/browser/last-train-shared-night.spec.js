const { narrowContext } = require('./narrow-layout');
const { test, expect } = require('@playwright/test');
const options=require('./last-train-webgl');
test.use({launchOptions:{...options,args:[...options.args,'--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}});
const { call: rawCall } = require('../helpers');
const api = require('../../api/last-train'), rules = require('../../lib/last-train-rules'), store = require('../../lib/last-train-store');
const call = (body, query = {}, headers = {}) => rawCall(api, body, query, { ...headers, 'x-forwarded-for': test.info().testId });
async function setup(browser, count=9) {
  const make = async (action, extra) => { const r = await call({ action, requestId: crypto.randomUUID(), ...extra }); expect(r.s).toBe(200); return r.j; };
  const host = await make('create', { name: 'Host' }), seats = [host];
  for(let i=1;i<count;i++)seats.push(await make('join',{code:host.code,name:'Rider '+i}));
  const room = await store.load(host.code); rules.start(room);
  ['passenger','careful','brave','witness','inspector','medic','trainee','saboteur','blocker'].forEach((role,i)=>Object.assign(room.players[i],{role,originalRole:role}));
  rules.beginNight(room); rules.advance(room); room.deadline=Date.now()+120000;
  // Leave time for software WebGL screenshots between clicks. The rules suite
  // tests the real 15-second patrol deadline and first-night lock separately.
  room.night.hall={0:Object.fromEntries(room.players.map(p=>[p.id,{left:90000}]))};
  await store.save(room);
  const contexts=[];
  const open=async(role,width=390)=>{
    const person=room.players.find(p=>p.role===role),s=seats.find(s=>s.meId===person.id),context=await narrowContext(browser, {viewport:{width,height:844}}); contexts.push(context);
    await context.addInitScript(s=>location.protocol==='http:'&&window.top===window&&localStorage.setItem('lt-seat',JSON.stringify(s)),{code:s.code,pid:s.meId,tok:s.tok});
    const requests=[];
    await context.route('**/api/last-train**',async route=>{const req=route.request(),url=new URL(req.url()),body=req.method()==='POST'?JSON.parse(req.postData()):null;if(body)requests.push(body);const r=await call(body,Object.fromEntries(url.searchParams),req.headers());await route.fulfill({status:r.s,contentType:'application/json',body:JSON.stringify(r.j)});});
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/last-train.html');await expect(page.locator('.room-code')).toHaveText(host.code);return {page,person,requests,errors};
  };
  const save=async room=>{room.deadline=Date.now()+120000;await store.save(room);};
  return {room,host,open,save,close:()=>Promise.all(contexts.map(c=>c.close()))};
}
// Where to stand and look for each hiding place, in the server's order. The last places the traveller on foot.
const STAND=[[-1.38,1.19,2.36,.05],[-1.54,.92,2.75,.3],[-1.63,1.23,2.36,.6],[-1.8,.91,1.18,.05],[-2.15,-1.29,2.32,.05],[-1.25,.35,1.57,.3],[-1.61,-1.23,.79,.3],[-1,-1.22,.39,.05],[.67,-1.03,.79,.6],[.45,1.8,-1.57,.3],[1.08,1.25,-2.21,.05],[.76,1.54,-1.96,.6],[2.19,-1.37,-2.38,.05],[1.42,.62,-1.96,.3],[1.35,.35,-1.57,.3]];
const stand=async(page,...at)=>{
  await expect(page.locator('.lt-walk[open].free')).toBeVisible({timeout:30000});
  await page.evaluate(at=>document.querySelector('.lt-walk').stand(...at),at);
};
// Walk to the neighbouring door with the keyboard buttons.
const hop=async(scene,button='.next')=>{
  await expect(scene).toHaveClass(/aisle/);
  await scene.locator(button).focus();
  await scene.locator(button).press('Enter');
};
test('shared nights give everyone private activities, preserve notes and keep power results private',async({browser},info)=>{
  const b=await setup(browser);
  try {
    b.room.seatOrder=b.room.players.map(p=>p.id);
    await b.save(b.room);
    const passenger=await b.open('passenger'),inspector=await b.open('inspector'),blocker=await b.open('blocker');
    await expect(passenger.page.locator('.scene-hud h1')).toHaveText('Night phase 1 of 2.');
    await expect(inspector.page.getByRole('button',{name:'Choose',exact:true})).toHaveCount(0);
    const marks=passenger.page.getByRole('group',{name:'Your view of '+blocker.person.name,exact:true}),chip=label=>marks.getByRole('button',{name:new RegExp(label)});
    await chip('Suspect').click();await passenger.page.reload();await expect(chip('Suspect')).toHaveAttribute('aria-pressed','true');
    expect(passenger.requests).toHaveLength(0);
    await blocker.page.locator('.team-chat summary').click();
    expect(await blocker.page.getByLabel('Whisper To Your Team',{exact:true}).evaluate(n=>parseFloat(getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
    const doors=blocker.page.locator('.lt-door-vote');
    await expect(blocker.page.locator('.team-proposal.mine')).toBeDisabled();
    await doors.getByText('Leave cabin').click();
    await doors.getByText('Right ›').click();
    await expect(doors).toContainText(passenger.person.name);
    await blocker.page.screenshot({path:info.outputPath('door.png')});
    await doors.getByText('Vote here').click();
    await expect(blocker.page.locator('.team-proposal.mine')).toHaveAttribute('data-target',passenger.person.id);
    let d;
    await blocker.page.getByRole('button',{name:'Use Blocker Power',exact:true}).click();d=blocker.page.getByRole('dialog');await d.locator('[data-id="'+inspector.person.id+'"]').click();await d.getByRole('button',{name:/^Confirm:/}).click();
    await expect(blocker.page.locator('.bad-console')).toContainText('Block used: '+inspector.person.name);
    let room=await store.load(b.host.code);expect(room.phase).toBe('night');expect(room.duration).toBe(45);expect(room.night.choices[blocker.person.id].attackId).toBe(passenger.person.id);
    rules.advance(room);await b.save(room);
    await expect(blocker.page.locator('.lt-strike')).toContainText(passenger.person.name);
    await blocker.page.waitForTimeout(1100);
    await blocker.page.screenshot({path:info.outputPath('strike.png')});
    await expect(passenger.page.locator('.lt-strike')).toHaveCount(0);
    await expect(passenger.page.locator('.scene-hud h1')).toHaveText('Night phase 2 of 2.');
    await expect(chip('Suspect')).toHaveAttribute('aria-pressed','true');await chip('Trust').click();await passenger.page.reload();await expect(chip('Trust')).toHaveAttribute('aria-pressed','true');await expect(chip('Suspect')).toHaveAttribute('aria-pressed','false');
    await expect(passenger.page.getByRole('heading',{name:'Who do you trust?',exact:true})).toBeVisible();
    await expect(passenger.page.getByLabel('Your private cover story',{exact:true})).toHaveCount(0);
    const story=blocker.page.getByLabel('Your private cover story',{exact:true});await story.fill('I watched the corridor and saw nothing.');await blocker.page.reload();await expect(story).toHaveValue('I watched the corridor and saw nothing.');
    expect(blocker.requests.some(r=>JSON.stringify(r).includes('I watched the corridor'))).toBe(false);
    expect(await story.evaluate(n=>parseFloat(getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
    await inspector.page.getByRole('button',{name:'Choose',exact:true}).click();d=inspector.page.getByRole('dialog');await d.locator('[data-id="'+blocker.person.id+'"]').click();await d.getByRole('button',{name:/^Confirm:/}).click();await expect(inspector.page.getByRole('dialog',{name:'Your private result',exact:true})).toContainText('blocked');
    await expect(passenger.page.getByRole('dialog',{name:'Your private result',exact:true})).toHaveCount(0);
    const medic=await b.open('medic');await expect(medic.page.locator('.patient-heading')).toContainText(passenger.person.name+' was attacked.');
    await passenger.page.screenshot({path:info.outputPath('passenger-night-notebook-mobile.png'),fullPage:true});
    await passenger.page.getByRole('button',{name:/^Open private letters/}).click();await passenger.page.locator('.letters-person').first().click();const message=passenger.page.locator('.thread-compose textarea');expect(await message.evaluate(n=>parseFloat(getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);await message.fill('Hello');await passenger.page.keyboard.press('Escape');
    room=await store.load(b.host.code);rules.medicineChoice(room,room.players.find(p=>p.role==='medic'),{power:'heal'});rules.advance(room);rules.advance(room);rules.advance(room);room.speakerIndex=room.speakingOrder.indexOf(blocker.person.id);await b.save(room);
    await expect(blocker.page.locator('.private-question')).toContainText('I watched the corridor and saw nothing.');
    await expect(passenger.page.locator('.private-question')).toHaveCount(0);
    room=await store.load(b.host.code);rules.beginNight(room);rules.advance(room);rules.advance(room);await b.save(room);
    await expect(blocker.page.getByLabel('Your private cover story',{exact:true})).toHaveValue('');
    await expect(chip('Trust')).toHaveAttribute('aria-pressed','true');
    expect(await passenger.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect([...passenger.errors,...inspector.errors,...blocker.errors,...medic.errors]).toEqual([]);
  } finally {await b.close();}
});
test('morning and journey log show attack, poison and overdose without exact role disclosure',async({browser},info)=>{
  const b=await setup(browser);
  try {
    const room=b.room,passenger=room.players.find(p=>p.role==='passenger'),medic=room.players.find(p=>p.role==='medic'),brave=room.players.find(p=>p.role==='brave');
    rules.nightChoice(room,room.players.find(p=>p.role==='saboteur'),{attackId:passenger.id});rules.advance(room);rules.medicineChoice(room,medic,{power:'poison',targetId:brave.id});rules.advance(room);rules.advance(room);await b.save(room);
    const a=await b.open('inspector');await expect(a.page.locator('.morning-reveal .revealed-out')).toHaveCount(2);await expect(a.page.locator('.morning-reveal')).toContainText('Attacked');await expect(a.page.locator('.morning-reveal')).toContainText('Poisoned');await expect(a.page.locator('.morning-reveal')).toContainText('Their role stays secret');await expect(a.page.locator('.journey-log')).toContainText('Poisoned');
    room.history[0].outs[0].causes=['overdose'];await b.save(room);await expect(a.page.locator('.morning-reveal')).toContainText('Overdose');await a.page.screenshot({path:info.outputPath('morning-death-causes-mobile.png'),fullPage:true});expect(a.errors).toEqual([]);
  } finally {await b.close();}
});


test('mobile controls keep text at 16px including lobby, discussion, private letters and notebook',async({browser})=>{
  const b=await setup(browser);
  try {
    const a=await b.open('passenger',320),page=a.page;
    await page.getByRole('button',{name:'Open private notebook',exact:true}).click();
    const notebook=page.locator('dialog.notebook');
    const textMode=notebook.getByRole('button',{name:'Type',exact:true});await textMode.click();
    expect(await notebook.locator('textarea').evaluate(n=>parseFloat(getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
    await page.keyboard.press('Escape');
    let room=await store.load(b.host.code);rules.beginDiscussion(room);room.speakerIndex=room.speakingOrder.indexOf(a.person.id);room.settings.discussion='chat';await b.save(room);
    await page.getByRole('button',{name:'Type Message'}).click();await expect(page.getByLabel('Your findings',{exact:true})).toBeVisible();
    expect(await page.getByLabel('Your findings',{exact:true}).evaluate(n=>parseFloat(getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
    await page.getByRole('button',{name:/^Open private letters/}).click();
    await page.getByRole('dialog',{name:'Private Letters'}).locator('.letters-person').first().click();
    const letterFields=page.locator('.thread-compose textarea');await expect(letterFields).toHaveCount(1);
    for(const control of await letterFields.all())expect(await control.evaluate(n=>parseFloat(getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
    await page.keyboard.press('Escape');
    await page.evaluate(()=>localStorage.removeItem('lt-seat'));await page.goto('/last-train.html');
    const typeMessage=page.getByRole('button',{name:'Type Message'});if(await typeMessage.isVisible().catch(()=>false))await typeMessage.click();
    const fields=page.locator('input:not([type=checkbox]):not([type=radio]),textarea,select');expect(await fields.count()).toBeGreaterThan(0);
    for(const control of await fields.all())expect(await control.evaluate(n=>parseFloat(getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(16);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(a.errors).toEqual([]);
  }finally{await b.close();}
});

test('landscape walkers commit on entry to occupied cabins',async({browser},info)=>{
  test.setTimeout(180000);
  const b=await setup(browser);
  try {
    const ids=['saboteur','careful','witness','inspector','trainee','brave'].map(role=>b.room.players.find(p=>p.role===role).id);
    b.room.seatOrder=[...ids,...b.room.seatOrder.filter(id=>!ids.includes(id))];
    rules.remove(b.room,[ids[1],ids[4]]);
    await b.save(b.room);
    for(const role of ['saboteur','inspector']){
      if(role==='inspector'){
        const room=await store.load(b.host.code);
        rules.advance(room);await b.save(room);
      }
      const {page,person,requests,errors}=await b.open(role);
      await page.setViewportSize({width:844,height:390});
      const scene=page.locator('.lt-walk[open]');
      await expect(scene).toBeVisible({timeout:30000});
      await page.waitForTimeout(1200);
      await page.screenshot({path:info.outputPath(role+'-home.png')});
      await expect(scene.locator('.walk-notes')).toBeVisible();
      const chat=scene.getByRole('button',{name:'Whisper To Your Team',exact:true});
      if(role==='saboteur'){
        const shared=await store.load(b.host.code), ally=shared.players.find(p=>p.role==='blocker');
        rules.whisper(shared,ally,'Cabin three?');
        await b.save(shared);
        await expect(chat).toHaveClass(/unread/);
        await page.screenshot({path:info.outputPath('whisper-unread.png')});
        await chat.click();
        const talk=page.getByRole('dialog',{name:'Whisper To Your Team'});
        const log=talk.getByRole('log',{name:'Private Saboteur chat'}), box=talk.getByLabel('Whisper To Your Team',{exact:true}).last();
        await expect(log).toContainText('Cabin three?');
        await box.fill('Yes, da');
        // An ally's message lands without clearing the draft or walking the carriage.
        const later=await store.load(b.host.code);
        rules.whisper(later,ally,'Go together.');
        await b.save(later);
        await expect(log).toContainText('Go together.');
        await expect(box).toHaveValue('Yes, da');
        await expect(box).toBeFocused();
        await box.press('End');await box.pressSequentially('d');
        await page.screenshot({path:info.outputPath('whisper-chat.png')});
        await box.press('Enter');
        await expect(log).toContainText('Yes, dad');
        await expect(box).toHaveValue('');
        await talk.getByRole('button',{name:'Close',exact:true}).click();
        await expect(scene).toBeVisible();
        await expect(chat).not.toHaveClass(/unread/);
      }else await expect(chat).toHaveCount(0);
      // Walk up to the door. The way out stays one button, on screen or on E.
      await expect(scene).toHaveClass(/free/);
      await stand(page,0,1.5,Math.PI);
      await expect(scene.locator('.search')).toBeHidden();
      await page.screenshot({path:info.outputPath(role+'-door.png')});
      const early=role==='inspector'&&page.evaluate(()=>new Promise(done=>{
        const view=document.querySelector('.lt-walk'),look=()=>{
          if(!view.classList.contains('aisle'))return requestAnimationFrame(look);
          view.querySelector('.next').click();done();
        };look();
      }));
      if(role==='saboteur')await page.keyboard.press('e');
      else await scene.locator('.leave').click();
      await expect(scene).toHaveClass(/aisle/);
      if(role==='inspector'){
        // Pressed the moment the hallway shows, while the door is still closing: the step must not be lost.
        await early;
      }
      else {
        // Walking freely down the corridor reports every door on the way.
        const from=await page.evaluate(()=>document.querySelector('.lt-walk').where());
        await page.keyboard.down('w');
        // Let go on the frame that reaches the next door. A slow runner would walk past it.
        await page.evaluate(cell=>new Promise(done=>{
          const look=()=>{
            if(document.querySelector('.lt-walk').where().cell!==cell)return requestAnimationFrame(look);
            document.activeElement.dispatchEvent(new KeyboardEvent('keyup',{key:'w',code:'KeyW',bubbles:true}));done();
          };look();
        }),from.cell+1);
        await page.keyboard.up('w');
        await expect(scene.locator('section small')).toHaveText('Cabin closed');
        expect((await page.evaluate(()=>document.querySelector('.lt-walk').where())).cell).toBe(from.cell+1);
        await expect.poll(()=>requests.filter(r=>r.op==='step').length).toBe(1);
      }
      await expect(scene.locator('section small')).toHaveText('Cabin closed');
      await expect(scene.locator('.secret')).toBeEnabled();
      await expect(scene.locator('.act')).toBeHidden();
      await page.screenshot({path:info.outputPath(role+'-closed.png')});
      await page.keyboard.press('e');
      await hop(scene);
      const target=b.room.seatOrder[(b.room.seatOrder.indexOf(person.id)+2)%b.room.seatOrder.length];
      await expect(scene.locator('.act')).toBeEnabled();
      await page.waitForTimeout(1100);
      await page.screenshot({path:info.outputPath(role+'-hall.png')});
      await expect(scene.locator('b')).toContainText(b.room.players.find(p=>p.id===target).name);
      expect(requests.some(r=>r.op==='enter')).toBe(false);
      await expect(scene.locator('.act')).toContainText(role==='saboteur'?'Attack':'Inspect');
      await scene.locator('.act').click();
      await expect(scene.locator('[role=status] b')).toHaveText(role==='inspector'?'Action saved':'Attack vote locked');
      if(role==='inspector')await expect(page.locator('.night-result-dialog')).toBeVisible();
      else await expect(page.locator('.team-proposal.mine')).toHaveAttribute('data-target',target);
      const actions=requests.filter(r=>r.action==='corridor'&&r.op==='enter');
      expect(actions).toHaveLength(1);
      expect(actions[0].targetId).toBe(target);
      expect(errors).toEqual([]);
      await page.close();
    }
  } finally {await b.close();}
});

test('landscape night respects inactive roles, rotation and WebGL fallback',async({browser},info)=>{
  const b=await setup(browser);
  try {
    b.room.night.receivers[b.room.players[0].id].spots=[6,4];
    const adjacent=['inspector','passenger'];
    b.room.seatOrder=[...adjacent.map(role=>b.room.players.find(p=>p.role===role).id),...b.room.players.filter(p=>!adjacent.includes(p.role)).map(p=>p.id)];
    await b.save(b.room);
    const passenger=await b.open('passenger');
    await passenger.page.emulateMedia({reducedMotion:'no-preference'});
    await passenger.page.setViewportSize({width:740,height:360});
    await expect(passenger.page.locator('.lt-walk[open] .lt-radio.searching')).toBeVisible();
    await expect(passenger.page.locator('.lt-walk .night-shortcuts button')).toHaveCount(3);
    await passenger.page.locator('.night-shortcuts [aria-label="Your role"]').click();
    await passenger.page.locator('.lt-dialog[open]').last().getByRole('button',{name:'Close',exact:true}).click();
    const scene=passenger.page.locator('.lt-walk[open]');
    await expect(scene.locator('.scout')).toBeHidden();
    await expect(scene.locator('.lt-radio.searching')).toBeVisible();
    await passenger.page.waitForTimeout(900);
    await passenger.page.screenshot({path:info.outputPath('search.png')});
    await expect(scene.locator('.roam')).toBeVisible();
    await expect(scene.locator('.search')).toBeHidden();
    // Keys walk the traveller, and a drag turns the view.
    const at=()=>passenger.page.evaluate(()=>document.querySelector('.lt-walk').where());
    const from=await at();
    await passenger.page.keyboard.down('d');await passenger.page.waitForTimeout(700);await passenger.page.keyboard.up('d');
    expect((await at()).x).toBeGreaterThan(from.x+.15);
    const turned=(await at()).yaw;
    await passenger.page.mouse.move(420,150);await passenger.page.mouse.down();await passenger.page.mouse.move(300,150,{steps:4});await passenger.page.mouse.up();
    expect(Math.abs((await at()).yaw-turned)).toBeGreaterThan(.2);
    await scene.locator('.walk-notes').click();
    const book = passenger.page.locator('dialog.notebook[open]');
    await expect(book.locator('.notebook-people')).toBeVisible();
    await passenger.page.screenshot({path:info.outputPath('landscape-notebook.png')});
    await book.locator('[data-note-mode="type"]').click();
    await book.locator('textarea').fill('Cabin 02');
    await book.locator('textarea').press('ArrowRight');
    await book.locator('.notebook-close').click();
    await expect(scene.locator('.walk-notes')).toBeFocused();
    expect(passenger.requests.some(r=>r.op==='roam')).toBe(false);
    await stand(passenger.page,...STAND[6]);
    await scene.locator('.search[data-spot="6"]').click();
    await expect(scene.locator('.lt-radio')).toContainText('1/2 parts');
    await expect(scene.locator('.lt-radio.tuned')).toHaveCount(0);
    await expect(scene.locator('.receiver-icon')).toHaveAttribute('data-halves','1');
    await passenger.page.screenshot({path:info.outputPath('half.png')});
    const spot=4;
    await stand(passenger.page,...STAND[spot]);
    await expect(scene.locator('.search[data-spot="4"]')).toHaveAccessibleName('Clock');
    await passenger.page.screenshot({path:info.outputPath('desk.png')});
    await scene.locator('.search[data-spot="4"]').click();
    await expect(scene.locator('.lt-radio.checking')).toBeVisible();
    await expect(scene.locator('.search')).toBeHidden();
    await expect(scene.locator('.lt-radio.attaching')).toBeVisible();
    await expect(scene.locator('.receiver-icon')).toHaveAttribute('data-halves','2');
    const early=await store.load(b.host.code);
    const earlyWalker=early.players.find(p=>p.role==='inspector');
    rules.corridor(early,earlyWalker,{op:'out'});
    rules.corridor(early,earlyWalker,{op:'step',dir:1});
    rules.corridor(early,earlyWalker,{op:'return'});
    await store.save(early);
    await passenger.page.waitForTimeout(1000);
    await passenger.page.screenshot({path:info.outputPath('approach.png')});
    await expect(scene.locator('.lt-radio.tuned')).toBeVisible();
    await expect(scene.locator('.lt-radio li')).toHaveCount(0);
    await passenger.page.screenshot({path:info.outputPath('door-listening.png')});
    const shared=await store.load(b.host.code);
    const walker=shared.players.find(p=>p.role==='inspector');
    rules.corridor(shared,walker,{op:'out'});
    for(const dir of [1,1,-1,-1,1]){
      shared.deadline-=350;
      rules.corridor(shared,walker,{op:'step',dir});
    }
    await store.save(shared);
    await expect(scene.locator('.lt-radio li')).toHaveCount(3);
    await expect(scene.locator('.lt-radio li span')).toHaveText(['From left →','← From right','From left →']);
    await expect(scene.locator('.lt-radio strong')).toContainText('1 walker / 3 passes');
    await passenger.page.screenshot({path:info.outputPath('listening.png')});
    await expect(passenger.page.locator('.lt-walk nav')).toBeHidden();
    await passenger.page.setViewportSize({width:390,height:844});
    await expect(passenger.page.locator('.night-panels .lt-radio canvas')).toBeVisible();
    await expect(passenger.page.locator('.night-panels .lt-radio li')).toHaveCount(3);
    await passenger.page.locator('.notebook-launcher').click();
    await expect(book.locator('textarea')).toHaveValue('Cabin 02');
    expect(passenger.errors).toEqual([]);
    await passenger.page.close();
    const {page,requests,errors}=await b.open('brave');
    await page.setViewportSize({width:640,height:320});
    await expect(page.locator('.lt-walk[open]')).toBeVisible();
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('.lt-walk,.lt-enter-walk')).toHaveCount(0);
    // There is no flat version. A phone that cannot draw the cabin is told so.
    await page.evaluate(()=>{HTMLCanvasElement.prototype.getContext=()=>null;});
    await page.setViewportSize({width:640,height:320});
    const stuck=page.getByRole('heading',{name:'The 3D cabin could not open'});
    await expect(stuck).toBeVisible();
    await expect(page.locator('.lt-walk[open]')).toHaveCount(0);
    await page.getByRole('button',{name:'Try again'}).click();
    await expect(stuck).toBeVisible();
    expect(requests.some(r=>r.action==='night')).toBe(false);
    expect(errors).toEqual([]);
  } finally {await b.close();}
});

test('a walk to the next door keeps real time on a very slow device',async({browser})=>{
  const b=await setup(browser);
  try{
    const {page,requests,errors}=await b.open('saboteur');
    await page.evaluate(()=>{const draw=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>draw(()=>setTimeout(()=>f(performance.now()),1500));});
    await page.setViewportSize({width:844,height:390});
    const scene=page.locator('.lt-walk[open]');
    await expect(scene).toBeVisible({timeout:30000});
    await scene.locator('.leave').click();
    await expect(scene.locator('nav')).toBeVisible();
    await hop(scene);
    await expect(scene.locator('.act')).toBeEnabled();
    expect(requests.filter(r=>r.op==='step')).toHaveLength(1);
    expect(errors).toEqual([]);
  }finally{await b.close();}
});
test('shared corridor shows anonymous encounters and allows an empty-cabin bomb vote',async({browser},info)=>{
  const b=await setup(browser);
  try{
    const room=b.room,byRole=role=>room.players.find(p=>p.role===role);
    const order=['blocker','saboteur','inspector','passenger'];
    room.seatOrder=[...order.map(role=>byRole(role).id),...room.players.filter(p=>!order.includes(p.role)).map(p=>p.id)];
    await b.save(room);
    const {page,requests,errors}=await b.open('saboteur');
    await page.setViewportSize({width:844,height:390});
    const scene=page.locator('.lt-walk[open]');
    await expect(scene).toBeVisible({timeout:30000});
    const others=await store.load(room.code);
    for(const role of ['blocker','inspector'])rules.corridor(others,others.players.find(p=>p.role===role),{op:'out'});
    await store.save(others);
    await scene.locator('.leave').click();
    await expect(scene.locator('.route')).toBeVisible();
    await expect(scene.locator('.notice')).toContainText('Movement nearby');
    await expect(scene.locator('aside')).toContainText(byRole('blocker').name);
    await hop(scene);
    await expect(scene.locator('.act')).toBeEnabled();
    await page.screenshot({path:info.outputPath('encounter.png')});
    await scene.locator('.act').click();
    await expect(scene.locator('.act')).toHaveText('Plant bomb');
    await expect(scene.locator('.act')).toHaveAttribute('data-action','bomb');
    await expect(scene.locator('.act')).toHaveCSS('background-image','none');
    await expect(scene.locator('.leave')).toHaveAttribute('data-action','leave');
    await expect(scene.locator('.act')).toBeEnabled();
    expect((await store.load(room.code)).night.choices[byRole('saboteur').id]).toBeUndefined();
    await scene.locator('.act').click();
    await expect(scene.locator('[role=status] b')).toHaveText('Bomb planted · vote locked');
    await expect(scene.locator('.leave')).toBeHidden();
    await expect(scene.locator('.act')).toBeHidden();
    await expect(scene.locator('canvas')).toBeVisible();
    await page.screenshot({path:info.outputPath('planted.png')});
    expect(requests.filter(r=>r.op==='bomb')).toHaveLength(1);
    expect(errors).toEqual([]);
    await page.close();
    const next=await store.load(room.code);next.round=2;await b.save(next);
    const rider=await b.open('passenger');
    await rider.page.setViewportSize({width:740,height:360});
    await expect(rider.page.locator('.lt-walk[open]')).toBeVisible();
    const patrol=await store.load(room.code);
    const ins=patrol.players.find(p=>p.role==='inspector');
    rules.corridor(patrol,ins,{op:'return'});
    const guard=patrol.players.find(p=>p.role==='careful');
    rules.corridor(patrol,guard,{op:'out'});
    await store.save(patrol);
    const scout=rider.page.locator('.lt-walk[open]');
    await scout.locator('.scout').click();
    await expect(scout).toHaveClass(/aisle/);
    await expect(scout.locator('.notice')).toContainText('Movement nearby');
    await expect(scout.locator('aside')).toBeEmpty();
    await expect(scout.locator('.act')).toHaveText('Go home');
    await rider.page.screenshot({path:info.outputPath('scout.png')});
    await scout.locator('.act').click();
    await expect(scout.locator('.scout')).toBeVisible();
    expect(rider.errors).toEqual([]);
  }finally{await b.close();}
});

test('Inspector can dust a vacant cabin and gets a private result after voting closes',async({browser},info)=>{
  const b=await setup(browser);
  try{
    const room=b.room,ins=room.players.find(p=>p.role==='inspector'),bad=room.players.find(p=>p.role==='saboteur');
    room.seatOrder=[ins.id,bad.id,...room.seatOrder.filter(id=>id!==ins.id&&id!==bad.id)];
    await b.save(room);
    const {page,errors}=await b.open('inspector');
    await page.setViewportSize({width:844,height:390});
    const scene=page.locator('.lt-walk[open]');
    await expect(scene).toBeVisible({timeout:30000});
    const shared=await store.load(room.code);
    rules.corridor(shared,shared.players.find(p=>p.id===bad.id),{op:'out'});
    await store.save(shared);
    await scene.locator('.leave').click();
    await expect(scene).toHaveClass(/aisle/);
    await hop(scene);
    await expect(scene.locator('.act')).toBeEnabled();
    await scene.locator('.act').click();
    await expect(scene.locator('.act')).toHaveText('Dust for traces');
    await expect(scene.locator('.leave')).toBeEnabled();
    await expect(scene.locator('.act')).toHaveAttribute('data-action','dust');
    const dust=await scene.locator('.act').boundingBox();
    const exit=await scene.locator('.leave').boundingBox();
    expect(exit.x + exit.width).toBeLessThan(dust.x);
    expect(Math.min(exit.width,exit.height,dust.width,dust.height)).toBeGreaterThanOrEqual(44);
    expect(dust.y+dust.height/2).toBeLessThan(390*.65);
    await page.screenshot({path:info.outputPath('empty.png')});
    await scene.locator('.act').click();
    await expect(scene.locator('[role=status] b')).toHaveText('Traces collected');
    const saved=await store.load(room.code);
    expect(saved.night.choices[ins.id]).toMatchObject({power:'check',dust:true,targetId:bad.id});
    rules.advance(saved);await b.save(saved);
    await expect(page.locator('.night-result-dialog')).toContainText('Bomb residue detected');
    expect(errors).toEqual([]);
  }finally{await b.close();}
});

test('passengers can walk through all fifteen spots and supporting saboteurs vote at the door in 3D',async({browser},info)=>{
  test.setTimeout(150000);
  const b=await setup(browser);
  try {
    b.room.seatOrder=b.room.players.map(p=>p.id);
    await b.save(b.room);
    const rider=await b.open('passenger');
    await rider.page.emulateMedia({reducedMotion:'no-preference'});
    await rider.page.setViewportSize({width:844,height:390});
    await expect(rider.page.locator('.lt-walk[open]')).toBeVisible();
    const cabin=rider.page.locator('.lt-walk[open]');
    await expect(cabin).toHaveClass(/free/,{timeout:20000});
    for (const [spot,place] of STAND.entries()) {
      await stand(rider.page,...place);
      await expect(cabin.locator('.search'),'hiding place '+spot).toHaveAttribute('data-spot',String(spot));
      await expect(cabin.locator('.search')).toBeVisible();
      if([1,9,13].includes(spot))await rider.page.screenshot({path:info.outputPath('spot-'+spot+'.png')});
    }
    expect(rider.errors).toEqual([]);
    await rider.page.close();
    const voter=await b.open('blocker');
    await voter.page.setViewportSize({width:844,height:390});
    await expect(voter.page.locator('.lt-walk[open]')).toBeVisible();
    const hall=voter.page.locator('.lt-walk[open]');
    await hall.locator('.scout').click();
    await expect(hall.locator('.act')).toHaveText('Go home');
    await expect(hall.locator('.act')).toBeEnabled(); // a tap while still stepping out is ignored
    await hop(hall);
    await expect(hall.locator('.act')).toHaveText('Vote here');
    await expect(hall.locator('.act')).toBeEnabled();
    await voter.page.screenshot({path:info.outputPath('vote-3d.png')});
    await hall.locator('.act').click();
    await expect(voter.page.locator('.team-proposal.mine')).toHaveAttribute('data-target',rider.person.id);
    await expect(hall.locator('.scout')).toBeVisible();
    expect(voter.errors).toEqual([]);
  }finally{await b.close();}
});

test('open lounge votes on time, chats, pins and waits for the sealed ballot',async({browser},info)=>{
  test.setTimeout(240000);
  const b=await setup(browser);
  try{
    const room=b.room;room.openFloor=true;
    while(room.phase==='night')rules.advance(room);
    // Hold the arrival scene while the software renderer starts up.
    await b.save(room);
    const rider=await b.open('passenger',844),page=rider.page;
    const panel=page.locator('.train-floor[open]');
    await page.setViewportSize({width:844,height:390});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await expect(panel.locator('canvas')).toBeVisible();
    const shot=slug=>page.screenshot({path:info.outputPath(slug+'.png')});
    await expect(panel.locator(".floor-caption")).toHaveText("Cabin doors open");
    const arrival=await store.load(room.code);
    arrival.deadline=Date.now()+4000;await store.save(arrival);
    await expect(panel.locator('.floor-caption')).toHaveText('Enter the lounge');
    const expire=async()=>{const r=await store.load(room.code);r.deadline=Date.now()-1;await store.save(r)};
    await expire();
    await expect(page.locator('.floor-minutes')).toBeVisible();
    // Verify the real timer before allowing slow software WebGL to finish the two edits.
    const morning=await store.load(room.code);
    expect(morning.duration).toBe(10);
    morning.deadline=Date.now()+30000;await store.save(morning);
    const signs=page.locator('.floor-minutes button');
    await expect(signs).toHaveCount(4);
    // Nobody has chosen while they stand on the medallion.
    await expect(page.locator('.floor-minutes [aria-pressed=true]')).toHaveCount(0);
    await signs.last().click();
    await expect(signs.last()).toHaveAttribute('aria-pressed','true');
    await signs.first().click();
    await expect(signs.first()).toHaveAttribute('aria-pressed','true');
    await expect.poll(async()=>(await store.load(room.code)).minutes[rider.person.id]).toBe(2);
    await expect(panel.locator('.time-rider.mine.model-ready')).toHaveCount(1,{timeout:20000});
    await shot('minutes');
    await page.evaluate(()=>{window.dawnCanvas=document.querySelector('.time-lounge canvas')});
    await expire();
    // One continuous shot: the same scene carries on, and the controls wait for everyone to be in place.
    await expect(panel.locator('.salon.assembling')).toBeVisible();
    expect(await page.evaluate(()=>window.dawnCanvas===document.querySelector('.salon canvas'))).toBe(true);
    await expect(panel.locator('.salon')).not.toHaveClass(/assembling/,{timeout:20000});
    await expect(panel.locator('input')).toBeHidden();
    // Leave room for voice negotiation on software-rendered browsers before testing alerts.
    const discussion=await store.load(room.code);expect(discussion.duration).toBe(120);
    discussion.deadline=Date.now()+240000;await store.save(discussion);
    const friend=await b.open('inspector');
    const other=friend.page.locator('.train-floor[open]');
    await expect(other.locator('.floor-end')).toBeHidden();
    await expect(panel.locator('.floor-controls .voice-exit')).toBeHidden();
    await expect(panel.locator('.floor-controls .voice-toggle')).toBeVisible();
    await expect(panel.locator('.salon-player.model-ready')).toHaveCount(9);
    await shot('salon');
    await panel.locator('.salon-punch').click();
    await expect(panel.locator('.salon-punch')).toBeDisabled();
    await expect(panel.locator('.salon-impact:visible').filter({hasText:'💥'})).toBeVisible();
    await shot('punch');
    await expect.poll(async()=>(await store.load(room.code)).punches?.length).toBe(1);
    await expect(panel.locator('.salon-punch')).toBeEnabled();
    const carpet=await panel.locator('.salon').boundingBox();
    // A tap made in the middle of a swing is remembered, not lost.
    await panel.locator('.salon-punch').click();
    await page.mouse.click(carpet.x+carpet.width*.52,carpet.y+carpet.height*.68);
    await expect.poll(async()=>(await store.load(room.code)).loungeSpots[rider.person.id].y).toBeCloseTo(.5,1);
    // Both screens must show the walk finished before the stick takes over.
    for(const view of [panel,other]) await expect.poll(()=>view.locator('[data-rider="'+rider.person.id+'"]').evaluate(n=>parseFloat(n.style.top)/n.parentNode.clientHeight),{timeout:30000}).toBeCloseTo(.68,1);
    const stick=await panel.locator('.salon-stick').boundingBox();
    // Pressing the stick in the middle of a swing counts too.
    await expect(panel.locator('.salon-punch')).toBeEnabled();
    await panel.locator('.salon-punch').click();
    await page.mouse.move(stick.x+stick.width/2,stick.y+stick.height/2);
    await page.mouse.down();
    await page.mouse.move(stick.x+stick.width,stick.y+stick.height/2);
    // The stick is held down throughout, so a slow machine only needs longer to cover the distance.
    await expect.poll(async()=>(await store.load(room.code)).loungeSpots[rider.person.id].x,{timeout:20000}).toBeGreaterThan(.57);
    await page.mouse.up();
    await expect.poll(()=>other.locator('[data-rider="'+rider.person.id+'"]').evaluate(n=>parseFloat(n.style.left)/n.parentNode.clientWidth)).toBeGreaterThan(.55);
    await panel.locator('.salon-chat').click();
    await panel.locator('input').fill('Check cabin 7');
    await panel.getByText('Send',{exact:true}).click();
    await expect(other.locator('.floor-feed')).toContainText('Check cabin 7');
    await expect(other.locator('.salon-bubble:visible')).toHaveText('Check cabin 7');
    await friend.page.screenshot({path:info.outputPath('bubble.png')});
    await shot('drawer');
    await panel.locator('.salon-chat').click();
    await panel.locator('.salon-player:enabled').first().click();
    await expect(panel.locator('[aria-pressed=true]')).toHaveCount(1);
    await shot('open');
    await friend.page.screenshot({path:info.outputPath('open-portrait.png')});
    if(process.env.TRAIN_RTC){
      for(const client of [page,friend.page]){
        await client.context().grantPermissions(['microphone']);
        await client.getByText('Join voice',{exact:true}).click();
      }
      for(const view of [panel,other])await expect(view.locator('.floor-controls')).toContainText('Mute · 1',{timeout:18000});
      for(const view of [panel,other]){
        await expect.poll(()=>view.locator('audio').evaluate(a=>!a.paused && a.currentTime>0 && a.srcObject.getAudioTracks()[0].readyState==='live')).toBe(true);
      }
      await expect(panel.locator('.salon-player.mine.talking')).toBeVisible();
      await expect(other.locator('[data-rider="'+rider.person.id+'"].talking')).toBeVisible();
      await shot('voice');
      await panel.getByText('Mute · 1',{exact:true}).click();
      await expect(panel.locator('.floor-controls')).toContainText('Unmute');
      await expect(panel.locator('.voice-exit')).toBeVisible();
      await expect(panel.locator('.salon-player.mine.talking')).toHaveCount(0);
      await expect(other.locator('[data-rider="'+rider.person.id+'"].talking')).toHaveCount(0);

    }
    for(const n of [90,60,30]){
      const r=await store.load(room.code);r.deadline=Date.now()+n*1000;await store.save(r);
      await expect(panel.locator('.floor-notice')).toHaveText(n+' seconds left');
    }
    await panel.locator('.floor-end').click();
    await panel.locator('.end-confirm button').first().click();
    expect((await store.load(room.code)).phase).toBe('discussion');
    await panel.locator('.floor-end').click();
    await panel.locator('.floor-confirm').click();
    // Observe the server clock before software WebGL loads the ballot models.
    await expect.poll(async()=>(await store.load(room.code)).phase).toBe('voting');
    const voting=await store.load(room.code);
    expect(voting.duration).toBe(15);
    voting.deadline=Date.now()+60000;await store.save(voting);
    await expect(panel.locator('.floor-seal')).toBeVisible();
    // One 3D line by the exit door, with a tap target over every traveller.
    await expect(panel.locator('.line-tag.model-ready')).toHaveCount(voting.players.filter(p=>p.alive).length,{timeout:20000});
    await expect(panel.locator('.line-tag .floor-face').first()).toBeHidden();
    for(const tag of await panel.locator('.line-tag').all())await expect(tag).toBeInViewport({ratio:.8});
    await page.evaluate(()=>{window.lineCanvas=document.querySelector('.line-stage canvas')});
    await expect(panel.locator(".ballot-actions [data-pick]")).toBeInViewport({ratio:.99});
    await expect(page.locator('.floor-controls audio')).toHaveCount(0);
    await panel.locator('[data-pick="'+friend.person.id+'"]').click();
    await panel.locator('.floor-seal').click();
    await expect(panel.locator('.floor-seal')).toContainText('sealed');
    await shot('ballot');
    await expect(other.locator('.floor-total')).toHaveCount(0);
    await expire();
    await expect(panel.locator('.floor-total')).toContainText(['1']);
    // The same scene carries on from the vote into the cannon.
    expect(await page.evaluate(()=>window.lineCanvas===document.querySelector('.voteResult .line-stage canvas'))).toBe(true);
    // Don't stall the browser with GPU readbacks while it polls for the
    // short alignment reveal. Check the cutscene first, then capture the seal.
    await expect(panel.locator('.vestibule canvas')).toBeVisible();
    await expect(panel).toHaveAttribute('data-team','good');
    await shot('green');
    await friend.page.close();
    const red=await store.load(room.code);
    rules.beginNight(red);rules.advance(red);
    while(red.phase==='night')rules.advance(red);
    rules.advance(red);rules.advance(red);rules.advance(red);
    const suspect=red.players.find(p=>p.role==='saboteur');
    rules.vote(red,red.players[0],{targetId:suspect.id});
    rules.advance(red);red.deadline-=5700;await store.save(red);
    await expect(panel).toHaveAttribute('data-team','bad');
    await page.waitForTimeout(850);
    await shot('red');
    expect([...rider.errors,...friend.errors]).toEqual([]);
  } finally{await b.close()}
});

test('every lounge avatar moves its face and restores its resting mesh on silence',async({page})=>{
  await page.goto('/');
  const failures=await page.evaluate(async()=>{
    const {character}=await import('/avatars3d/studio.js');
    const {face}=await import('/last-train-face.js');
    const {avatars}=await (await fetch('/models/avatars/manifest.json')).json();
    const failures=[];
    for(const {id} of avatars){
      const {scene}=await character(id);
      const head=scene.getObjectByName('Head');
      const speak=face(head,id);
      const vertices=[];
      // Sculpted avatars keep the head inside one skinned body.
      scene.traverse(node=>{
        if(node.isMesh){
          const position=node.geometry.attributes.position.array;
          vertices.push({position,rest:position.slice()});
        }
      });
      const grin=scene.getObjectByName('MouthOpen'),closed=grin?.scale.clone();
      const changed=()=>vertices.some(({position,rest})=>position.some((value,i)=>value!==rest[i]))||Boolean(grin&&!grin.scale.equals(closed));
      speak(1);
      if(!changed())failures.push(id+' did not move');
      speak(.3);
      speak(0);
      if(changed())failures.push(id+' did not reset');
      scene.traverse(node=>{node.geometry?.dispose();node.material?.map?.dispose();node.material?.dispose()});
    }
    return failures;
  });
  expect(failures).toEqual([]);
});

test('lounge identifies simultaneous speakers, preserves chat bubbles and clears on silence',async({browser},info)=>{
  const b=await setup(browser);
  try {
    const {page,errors}=await b.open('passenger');
    // Exercise the indicator layout independently of microphone permissions and TURN.
    await page.evaluate(()=>{
      const call=window.trainCall;
      window.trainCall=(...args)=>({...call(...args),level(id,own,now,bars){
        bars.fill(.08);
        return window.testSpeakers.includes(id) ? .7 : 0;
      }});
    });
    const room=b.room;
    room.openFloor=true;
    while(room.phase==='night')rules.advance(room);
    rules.advance(room);rules.advance(room);
    const ids=room.seatOrder;
    const speakers=[ids[2],ids[4],ids[7],ids[8]];
    await page.evaluate(ids=>window.testSpeakers=ids,speakers);
    await b.save(room);
    const panel=page.locator('.train-floor[open]');
    await expect(panel.locator('.salon-player.model-ready')).toHaveCount(9);
    await expect(panel.locator('.salon-wave:visible')).toHaveCount(4);
    await expect(panel.locator('.salon-names b')).toHaveText('+1');
    await page.screenshot({path:info.outputPath('portrait.png')});
    await page.setViewportSize({width:844,height:390});
    await page.evaluate(ids=>window.testSpeakers=ids,speakers.slice(0,2));
    await expect(panel.locator('.salon-wave:visible')).toHaveCount(2);
    await page.screenshot({path:info.outputPath('landscape.png')});
    await page.evaluate(id=>window.testSpeakers=[id],speakers[1]);
    await expect(panel.locator('.salon-wave:visible')).toHaveCount(1);
    await page.screenshot({path:info.outputPath('solo.png')});
    room.loungeChat=[{id:speakers[1],text:'I heard footsteps',at:Date.now()}];
    await b.save(room);
    await expect(panel.locator('.speaking .salon-label .salon-wave')).toBeVisible();
    await expect(panel.locator('.speaking .salon-bubble')).toHaveText('I heard footsteps');
    const badge=await panel.locator('.speaking .salon-label').boundingBox();
    const message=await panel.locator('.speaking .salon-bubble').boundingBox();
    expect(badge.y).toBeGreaterThanOrEqual(message.y+message.height);
    await page.screenshot({path:info.outputPath('with-chat.png')});
    await page.evaluate(()=>window.testSpeakers=[]);
    await expect(panel.locator('.salon-live')).toBeHidden();
    await expect(panel.locator('.salon-wave:visible')).toHaveCount(0);
    expect(errors).toEqual([]);
  }finally{await b.close()}
});

test('only teammates can open, mute and leave the night mic',async({browser},info)=>{
  const b=await setup(browser);
  try {
    const a=await b.open('saboteur'), other=await b.open('blocker');
    const bar=a.page.locator('.team-voice');
    const mic=bar.locator('button').first();
    await a.page.setViewportSize({width:740,height:360});
    await expect(a.page.locator('.lt-walk[open] .team-voice')).toBeVisible({timeout:30000});
    const icons=a.page.locator('.lt-walk[open] header :is(.night-tool,.walk-notes)');
    await expect(icons).toHaveCount(5);
    const cells=await icons.evaluateAll(async buttons=>{
      await Promise.all(['arcade.webp','station-icons.svg'].map(file=>{
        const atlas=new Image();
        atlas.src='/last-train/'+file;
        return atlas.decode();
      }));
      return buttons.map(button=>{
        const art=getComputedStyle(button,'::before');
        const station=['chat','map'].includes(button.dataset.tool);
        if(!art.backgroundImage.includes(station?'station-icons.svg':'arcade.webp') || !(parseFloat(art.width)>=22 && parseFloat(art.height)>=22))
          throw Error('Missing artwork for '+button.getAttribute('aria-label'));
        return art.backgroundImage+art.backgroundPosition;
      });
    });
    expect(new Set(cells).size).toBe(5);
    await expect(bar.getByText('Leave voice')).toBeHidden();
    for(const client of [a,other]) {
      await client.page.evaluate(()=>{
        const acquire=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia=async options=>{
          const media=await acquire(options);
          window.mic=media.getAudioTracks()[0];
          return media;
        };
      });
      await client.page.locator('.team-voice').getByText('Open team mic').click();
    }
    for (const client of [a,other]) await expect(client.page.locator('.team-voice')).toContainText('Mute ·');
    await expect.poll(async()=>Object.keys((await store.load(b.room.code)).rtc).length).toBe(2);
    if (process.env.TRAIN_RTC) {
      await expect(mic).toHaveText('Mute · 1',{timeout:30000});
      await expect.poll(()=>other.page.evaluate(()=>Array.from(document.querySelectorAll('audio')).some(n=>n.srcObject && !n.paused && n.currentTime>0))).toBe(true);
    }
    if (process.env.TRAIN_RTC) await expect(bar.locator('output')).toBeEmpty();
    await a.page.screenshot({path:info.outputPath('team.png')});
    await mic.click();
    await expect(mic).toContainText('Unmute ·');
    expect(await a.page.evaluate(()=>window.mic.enabled)).toBe(false);
    const phaseOne=await store.load(b.room.code);
    rules.advance(phaseOne);
    await b.save(phaseOne);
    await expect(a.page.locator('.lt-walk[open] [role=status] b')).toHaveText('Vote closed');
    await expect(a.page.locator('.lt-walk[open] .team-voice')).toBeVisible();
    await expect(mic).toContainText('Unmute ·');
    if (process.env.TRAIN_RTC) await expect(mic).toHaveText('Unmute · 1');
    await mic.click();
    expect(await a.page.evaluate(()=>window.mic.enabled)).toBe(true);
    await expect(bar.getByText('Leave voice')).toBeHidden();
    await mic.click();
    await bar.getByText('Leave voice').click();
    await expect(mic).toHaveText('Open team mic');
    expect(await a.page.evaluate(()=>window.mic.readyState)).toBe('ended');
    await expect.poll(async()=>Object.keys((await store.load(b.room.code)).rtc).length).toBe(1);
    const room=await store.load(b.room.code);
    room.players.find(p=>p.id===a.person.id).departed=true;
    await b.save(room);
    await expect(other.page.locator('.team-voice')).toHaveCount(0);
    expect(await other.page.evaluate(()=>window.mic.readyState)).toBe('ended');
    expect([...a.errors,...other.errors]).toEqual([]);
  } finally {await b.close()}
});

test('twelve travellers walk the dawn vote by stick, tap, sign and keyboard', async({browser})=>{
  const b=await setup(browser,12);
  try {
    const room=b.room;
    room.openFloor=true;
    while(room.phase==='night')rules.advance(room);
    rules.advance(room);
    await b.save(room);
    const {page,person,errors}=await b.open('passenger',852);
    await page.setViewportSize({width:852,height:393});
    const stage=page.locator('.time-lounge'), signs=page.locator('.floor-minutes button');
    const vote=async()=>(await store.load(room.code)).minutes[person.id]??null;
    await expect(page.locator('.time-rider.model-ready')).toHaveCount(12,{timeout:40000});
    expect(await vote()).toBe(null);
    // A crowded quarter keeps every traveller inside it, with their name on screen.
    const next=await store.load(room.code);
    for(const p of next.players)if(p.id!==person.id)rules.floorAction(next,p,{action:'minutes',minutes:5});
    await b.save(next);
    await expect(signs.last()).toHaveAttribute('data-count','11');
    await expect.poll(()=>page.locator('.time-rider:not(.mine)').evaluateAll(tags=>{
      const box=document.querySelector('.time-lounge').getBoundingClientRect(),spots=tags.map(t=>t.getBoundingClientRect());
      return spots.every((a,i)=>a.left>box.left+box.width/2 && a.right<box.right && a.bottom<box.bottom &&
        spots.every((c,j)=>i===j || Math.hypot(a.left-c.left,a.top-c.top)>14));
    }),{timeout:20000}).toBe(true);
    await signs.nth(1).click();
    await expect.poll(vote).toBe(3);
    // Tap the floor in the front left quarter.
    const box=await stage.boundingBox();
    await page.mouse.click(box.x+box.width*.36,box.y+box.height*.78);
    await expect.poll(vote).toBe(4);
    await expect(signs.nth(2)).toHaveAttribute('aria-pressed','true');
    // The vote counts from the tap. Let them cross the floor before steering from there.
    await expect.poll(()=>page.locator('.time-rider.mine').evaluate(tag=>{
      const stage=document.querySelector('.time-lounge').getBoundingClientRect(),me=tag.getBoundingClientRect();
      return (me.left+me.width/2-stage.left)/stage.width;
    }),{timeout:20000}).toBeLessThan(.42);
    // The stick walks away from the camera, into the quarter behind.
    const stick=await page.locator('.time-lounge .salon-stick').boundingBox();
    await page.mouse.move(stick.x+stick.width/2,stick.y+stick.height/2);
    await page.mouse.down();
    await page.mouse.move(stick.x+stick.width/2,stick.y);
    await expect.poll(vote).toBe(2);
    await page.mouse.up();
    await page.keyboard.down('KeyD');
    await expect.poll(vote).toBe(3);
    await page.keyboard.up('KeyD');
    expect(errors).toEqual([]);
  } finally {await b.close();}
});

test('a role without a walk still explores its cabin and uses its power from there',async({browser},info)=>{
  const b=await setup(browser);
  try{
    const {page,requests,errors}=await b.open('careful');
    await page.setViewportSize({width:844,height:390});
    const cabin=page.locator('.lt-walk[open]');
    await expect(cabin).toHaveClass(/free/,{timeout:30000});
    // Looking around is private and tells the server nothing.
    await stand(page,...STAND[3]);
    await cabin.locator('.search[data-spot="3"]').click();
    await expect(cabin.locator('.notice')).toContainText('A pressed flower');
    await expect(cabin.locator('.search[data-spot="3"]')).toHaveCount(0);
    expect(requests.some(r=>r.action==='corridor')).toBe(false);
    await expect(cabin.locator('.choose')).toHaveText('Use power');
    await page.screenshot({path:info.outputPath('power.png')});
    await cabin.locator('.choose').click();
    const panel=page.locator('.power-dialog[open]');
    await expect(panel).toBeVisible();
    await page.screenshot({path:info.outputPath('power-open.png')});
    await panel.getByRole('button',{name:/lock/i}).first().click();
    await expect.poll(()=>requests.some(r=>r.action==='night')).toBe(true);
    await expect(panel).toHaveCount(0);
    await expect(cabin.locator('.choose')).toBeHidden();
    expect(errors).toEqual([]);
  }finally{await b.close();}
});
