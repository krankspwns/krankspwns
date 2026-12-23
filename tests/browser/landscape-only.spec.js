const {test,expect}=require('@playwright/test');

test.use({launchOptions:require('./last-train-webgl')});
const catalog=require('../../lib/catalog');

for (const [game,field] of [['reckoning','#player-name'],['last-train','#lt-name']]) {
  for (const mobile of [false,true]) test(game+' requires landscape in '+(mobile?'Expo':'browser'),async({browser,baseURL},info)=>{
    const upright={width:390,height:844}, wide={width:844,height:390};
    const page=await browser.newPage({baseURL,viewport:upright,hasTouch:true,isMobile:true,
      reducedMotion:mobile?'reduce':'no-preference',
      ...(mobile ? {userAgent:'GameRoomMobile/3'} : {})});
    try {
      const eq=game==='reckoning'?{av:'samurai',acc:'aureole'}:{av:'panda',acc:'crown'};
      const account={id:'sample',nick:'Traveller',...catalog.emptyWallet(25),eq};
      await page.route('**/api/platform',route=>route.fulfill({json:{config:{enabled:false},catalog:catalog.PRICES,account}}));
      await page.goto('/'+game+'.html');
      const gate=page.locator('#rotate-game');
      await expect(gate).toBeVisible();
      await expect(gate).toHaveAccessibleName('Rotate to landscape');
      await page.keyboard.press('Escape');
      expect(await gate.evaluate(d=>d.matches(':modal'))).toBe(true);
      const model=gate.locator('.turn-face .ready');
      await expect(model.locator('canvas')).toBeVisible();
      await expect(model).toHaveAttribute('data-model',eq.av);
      await expect(model).toHaveAttribute('data-acc',eq.acc);
      const phone=gate.locator('.turn-phone');
      const animations=await phone.evaluate(el=>el.getAnimations().map(a=>a.animationName));
      if(mobile) expect(animations).toEqual([]);
      const title=gate.locator('.turn-name');
      const motion=await title.locator('span').evaluateAll(words=>words.map(w=>w.getAnimations().map(a=>a.animationName)));
      const effects=mobile ? [] : [game==='reckoning'?'turn-clash':'turn-arrive','turn-glint'];
      expect(motion).toEqual([effects,effects]);
      await phone.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
      const bounds=await phone.boundingBox();
      expect(bounds.width).toBeGreaterThan(240);
      expect((await model.locator('canvas').boundingBox()).height).toBeGreaterThan(115);
      await page.screenshot({path:info.outputPath('rotate.png')});
      await page.setViewportSize({width:320,height:568});
      await expect(gate.getByRole('link',{name:'Back to games'})).toBeInViewport({ratio:.99});
      await expect(gate.locator('.turn-name')).toBeInViewport({ratio:.99});
      await page.screenshot({path:info.outputPath('compact.png')});
      await page.setViewportSize(wide);
      await expect(gate).toHaveCount(0);
      await expect(page.locator(field)).toHaveCount(0);
      await expect(page.locator('.rd-profile strong')).toHaveText('Traveller');
      await page.evaluate(()=>{
        const d=document.createElement('dialog');
        d.id='sample'; d.textContent='Open game menu';
        document.body.append(d); d.showModal();
      });
      await page.setViewportSize(upright);
      await expect(gate).toBeVisible();
      expect(await page.evaluate(()=>document.elementFromPoint(40,40).closest('dialog')?.id)).toBe('rotate-game');
      await page.setViewportSize(wide);
      await expect(gate).toHaveCount(0);
      await expect(page.locator('#sample')).toBeVisible();
      await page.evaluate(()=>document.querySelector('#sample').close());
      await expect(page.locator('.rd-profile strong')).toHaveText('Traveller');
      await page.setViewportSize(upright);
      await gate.getByRole('link').click();
      await expect(page).toHaveURL(baseURL+'/?games=1');
      await expect(gate).toHaveCount(0);
    } finally {await page.close();}
  });
}

for (const [game,code] of [['reckoning','.bigcode'],['last-train','.room-code']]) {
  test(game+' keeps a live room across rotation',async({page})=>{
    await page.setViewportSize({width:852,height:393});
    await page.goto('/'+game+'.html');
    await page.getByLabel('Your name',{exact:true}).fill('Traveller');
    await page.getByRole('button',{name:/^Create (a new room|A Room)$/i}).click();
    await page.locator('.rd-setup .rd-open').click();
    await expect(page.locator(code)).toBeVisible();
    const room=await page.locator(code).textContent();
    await page.setViewportSize({width:393,height:852});
    await expect(page.locator('#rotate-game')).toBeVisible();
    await page.evaluate(()=>{
      const d=document.createElement('dialog');
      document.body.append(d);
      d.showModal();
    });
    await expect.poll(()=>page.evaluate(()=>document.elementFromPoint(40,40).closest('dialog')?.id)).toBe('rotate-game');
    await page.setViewportSize({width:852,height:393});
    await expect(page.locator('#rotate-game')).toHaveCount(0);
    await page.evaluate(()=>document.querySelector('dialog[open]').close());
    await expect(page.locator(code)).toHaveText(room);
  });
}

test('the rotation guide follows equipment changes and falls back to the equipped portrait', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  const account={id:'sample',nick:'Traveller',...catalog.emptyWallet(25),eq:{av:'rabbit',acc:'flower'}};
  await page.route('**/api/platform',route=>route.fulfill({json:{config:{enabled:false},catalog:catalog.PRICES,account}}));
  await page.goto('/last-train.html');
  const face=page.locator('#rotate-game .turn-face');
  await expect(face.locator('.ready[data-model="rabbit"] canvas')).toBeVisible();
  await page.route('**/models/avatars/tiger.glb',route=>route.abort());
  account.eq={av:'tiger',acc:'shades'};
  const failed=page.waitForEvent('requestfailed',req=>req.url().endsWith('/tiger.glb'));
  await page.evaluate(()=>Platform.refreshAccount());
  await failed;
  await expect(face.locator('[data-model="tiger"][data-acc="shades"] svg')).toBeVisible();
  await expect(face.locator('canvas')).toHaveCount(1);
});
