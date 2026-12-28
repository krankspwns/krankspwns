const { test, expect } = require('@playwright/test');
// CI runners have no GPU, and current Chrome only falls back to its software WebGL (SwiftShader) when told to.
// The 3D battle figures need WebGL, so only this file turns it on: software 3D is too slow for the heavier
// 3D scenes elsewhere (the museum heist), which fall back to their flat views on CI instead.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) } });

test('battle models keep equipment and poses across redraws, with a portrait fallback per seat', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.route('**/models/avatars/frog.glb', route => route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = null; ui.table = true; ui.calm = true;
    st = { code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, currentRow: 3, rowResults: [],
      players: ['fox', 'lion', 'frog'].map((avatar, i) => ({
        id: 'p' + i, name: 'Player ' + i, ready: true, avatar, acc: i === 1 ? 'crown' : '',
        board: Array.from({ length: 7 }, () => ({ c: '3D', up: true })),
      })) };
    stageRow = 3; app.dataset.screen = 'stage';
    render = () => app.replaceChildren(stagePanel(st.players));
    render();
  });
  const models = page.locator('.arena .arfigure.standing canvas');
  await expect(models).toHaveCount(2);
  await expect(page.locator('.arhand .standing[data-model=fox]')).toBeVisible();
  await expect(page.locator('.aseat .standing[data-model=lion][data-acc=crown]')).toBeVisible();
  await expect(page.locator('[data-model=frog] .avatar')).toHaveCSS('opacity', '1');
  expect(await models.evaluateAll(nodes => nodes.every(canvas => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    return data.some((v, i) => i % 4 === 3 && v > 0);
  }))).toBe(true);
  await page.evaluate(() => {
    window.myFigure = document.querySelector('.arhand .standing canvas');
    render();
  });
  await expect.poll(() => page.evaluate(() => window.myFigure.isConnected)).toBe(true);
});

test('battle gestures follow the cast and hit, then the Hall of Fame reuses the equipped figures', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.route('https://**', route => route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = null; ui.table = true; ui.calm = false; SND.setMode(0);
    document.body.classList.remove('calm', 'autocalm');
    const entries = ['fox', 'frog', 'lion', 'panda'].map((avatar, i) => ({
      id: 'p' + i, name: 'Player ' + i, avatar, acc: i ? '' : 'headphones',
      cards: i ? ['2D', '5H', '8C'] : ['QS', 'KS', 'AS'], hand: i ? 'none' : 'royal',
    }));
    const res = { row: 3, entries, penalty: 5, losers: ['p3'] };
    st = { code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, currentRow: 3, rowResults: [res],
      players: entries.map(e => ({ ...e, ready: true,
        board: ['3H','3D','4D','4C', ...e.cards].map(c => ({ c, up: true })) })) };
    ATK_STYLES.fill('fist'); stageRow = 3; atkHeld.add('p3'); app.dataset.screen = 'stage';
    render = () => app.replaceChildren(stagePanel(st.players));
    render();
  });
  await expect(page.locator('.arfigure.standing')).toHaveCount(4);
  const poses = await page.evaluate(async () => {
    const result = [];
    const observer = new MutationObserver(records => {
      for (const { target } of records) result.push(target.dataset.model + ':' + target.dataset.pose);
    });
    observer.observe(app, { subtree: true, attributes: true, attributeFilter: ['data-pose'] });
    await runShowdown(st.rowResults[0]);
    observer.disconnect();
    return result;
  });
  expect(poses).toEqual(expect.arrayContaining(['fox:charge', 'fox:cast', 'panda:fear', 'panda:hurt']));
  await expect(page.locator('.projected')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    st.winners = ['p0']; st.latePen = { p1: 1, p2: 2 };
    render = () => app.replaceChildren(hallPanel());
    render();
  });
  await expect(page.locator('.podium .standing')).toHaveCount(3);
  await expect(page.locator('.pd1 .standing[data-pose=winner][data-acc=headphones]')).toBeVisible();
  await expect(page.locator('.hrow .standing[data-model=panda]')).toBeVisible();
  // Software rendering can exceed the game's idle timer during the showdown.
  // Keep the player active while testing the separate motion preference.
  await page.keyboard.press('Shift');
  const winner = page.locator('.pd1 .standing canvas');
  await expect.poll(() => winner.evaluate(c => c.getAnimations()[0]?.currentTime || 0)).toBeGreaterThan(1250);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => winner.evaluate(c => c.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => winner.evaluate(c => c.getAnimations().length)).toBe(1);
});

test('tear origins follow the rendered eyes through a head turn on every rig', async ({ page }) => {
  await page.route('https://**', route => route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(async () => {
    const { mount } = await import('/avatars3d/battle.js');
    const { avatars } = await (await fetch('/models/avatars/manifest.json')).json();
    const arena = document.createElement('div');
    document.body.replaceChildren(arena);
    for (const { id } of avatars) {
      const seat = document.createElement('div'), slot = document.createElement('div');
      seat.dataset.pid = slot.dataset.model = id;
      slot.className = 'arfigure';
      slot.dataset.yaw = '-0.3';
      seat.append(slot);
      arena.append(seat);
    }
    mount(arena);
  });
  const missing = () => page.locator('.arfigure').evaluateAll(slots => slots.filter(slot => {
    const eyes = slot.querySelector('canvas')?.tearOrigins;
    if (eyes?.length !== 2 || !eyes.every(p => Math.abs(p.x) < .35 && p.y < -.25 && p.y > -.85)) return true;
    const center = (eyes[0].x + eyes[1].x) / 2;
    // An asymmetric weapon can shift the figure's center away from its face.
    return Math.abs(eyes[0].x - eyes[1].x) < .06 ||
      (slot.dataset.start !== undefined && center <= Number(slot.dataset.start) + .025);
  }).map(slot => slot.dataset.model));
  await expect.poll(missing, { timeout: 30000 }).toEqual([]);
  await page.evaluate(async () => {
    const { mount } = await import('/avatars3d/battle.js');
    for (const slot of document.querySelectorAll('.arfigure')) {
      const turned = slot.cloneNode(false);
      const [a, b] = slot.querySelector('canvas').tearOrigins;
      turned.dataset.start = String((a.x + b.x) / 2);
      turned.dataset.yaw = '0.3';
      slot.replaceWith(turned);
    }
    mount(document.querySelector('.arfigure').parentElement.parentElement);
  });
  await expect.poll(missing, { timeout: 30000 }).toEqual([]);
});

test('idle poses replay from cache and a new attack takes over immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('https://**', route => route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(async () => {
    const { mount } = await import('/avatars3d/battle.js');
    document.body.className = '';
    document.body.innerHTML = '<section data-pid="seat"><div class="arfigure" data-model="fox" data-yaw="0"></div></section>';
    mount(document.querySelector('section'));
  });
  await expect(page.locator('.standing')).toHaveCount(1);
  const result = await page.evaluate(async () => {
    // Sample two identical 2.4 s loops independently of GPU speed.
    const canvas = document.querySelector('.standing canvas');
    const original = CanvasRenderingContext2D.prototype.drawImage;
    let draws = 0, renders = 0;
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (this.canvas === canvas) draws++;
      if (image instanceof HTMLCanvasElement && image.width === canvas.width) renders++;
      return original.call(this, image, ...args);
    };
    let t = 10000;
    performance.now = () => t;
    const step = () => new Promise(resolve => requestAnimationFrame(resolve));
    const loop = async () => {
      draws = renders = 0;
      for (let i = 0; i < 96; i++) { t += 25; await step(); }
      return { draws, renders };
    };
    const first = await loop(), second = await loop();
    const fx = document.createElement('div');
    fx.className = 'atkfx';
    fx.battleRoles = new Map([['seat', 'hurt']]);
    document.body.append(fx);
    t += 25;
    await step();
    return { first, second, pose: canvas.parentNode.dataset.pose, live: renders };
  });
  expect(result.first.draws).toBeGreaterThanOrEqual(70);
  expect(result.second.draws).toBe(72);
  expect(result.second.renders).toBe(0);
  expect(result.pose).toBe('hurt');
  expect(result.live).toBeGreaterThan(0);
});

test('every avatar keeps the same standing height and baseline with headgear', async ({page}) => {
  await page.goto('/avatars3d/studio.js');
  const ids=await page.evaluate(async()=>{
    const {character,standAt,seatFrame}=await import('/avatars3d/studio.js');
    const {avatars}=await (await fetch('/models/avatars/manifest.json')).json();
    const near=(a,b)=>Math.abs(a-b)<.00001;
    for(const {id} of avatars){
      let scale;
      for(const acc of ['', 'icecrown']){
        const model=await character(id,acc);
        const box=model.standingBounds;
        const frame=seatFrame(model);
        const height=box.max.y-box.min.y;
        if(id==='ghost'&&!near(height,1.215))throw Error('Ghost must be measured from hem to dome');
        const tier=avatars.find(a=>a.id===id).tier;
        if(['free','shop'].includes(tier)&&!model.scene.getObjectByName('Outfit_Torso'))
          throw Error('Missing outfit: '+id);
        if(!near(height*frame.scale/frame.span,1/1.12)||!near(frame.center.y-height/2,box.min.y))
          throw Error('Uneven seat: '+id);
        standAt(model,1.85,.04);
        const s=model.scene.scale.y;
        if(!near(s*height,1.85)||!near(model.scene.position.y+box.min.y*s,.04)||(scale&&!near(scale,s)))
          throw Error('Uneven world height: '+id);
        scale=s;
        model.scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});
      }
    }
    return avatars.map(a=>a.id);
  });
  expect(ids.length).toBeGreaterThanOrEqual(40);
});

test('starter animals keep both paws down throughout idle and can still gesture and talk',async({page})=>{
  await page.goto('/avatars3d/studio.js');
  const ids=require('../../lib/catalog').AVATARS;
  await page.evaluate(async animals=>{
    const {character}=await import('/avatars3d/studio.js');
    const {face}=await import('/last-train-face.js');
    const {Vector3}=await import('/vendor/three-0.170.0.module.min.js');
    for(const id of animals){
      const {scene,mixer,animations}=await character(id);
      const node=name=>scene.getObjectByName(name);
      const height=n=>n.getWorldPosition(new Vector3()).y;
      const drops=()=>['L','R'].map(side=>height(node('Arm_'+side))-height(node('HandSocket_'+side)));
      const checkIdle=()=>{
        const [l,r]=drops();
        if(Math.min(l,r)<.115||Math.abs(l-r)>.015)throw Error('Uneven resting paws on '+id);
      };
      checkIdle();
      mixer.clipAction(animations.find(a=>a.name==='Idle')).play();
      for(let frame=0;frame<48;frame++){
        mixer.setTime(frame*.05);
        checkIdle();
      }
      mixer.stopAllAction();
      mixer.clipAction(animations.find(a=>a.name==='Celebrate')).play();
      mixer.setTime(.8);
      if(Math.min(...drops())>=0)throw Error('Missing celebration on '+id);
      const speak=face(node('Head'),id);
      speak(1);
      speak(0);
      scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    }
  },ids);
});
