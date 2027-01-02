const {test,expect} = require('@playwright/test');

for (const version of [1,3]) test('landscape app catalogue, WebView '+version, async ({browser,baseURL}, testInfo) => {
  const page = await browser.newPage({baseURL,userAgent:'GameRoomMobile/'+version});
  try {
    await page.addInitScript(()=>localStorage.setItem('br-seat',JSON.stringify({tok:'old-browser-seat'})));
    await page.goto('/');
    const cards = page.locator('.game-card');
    await expect(cards.locator('h2')).toHaveText(['Crown Clash','Last Train','Vault Rush','Vault Rush (Prototype)']);
    await expect(cards.first()).toHaveAttribute('href','/reckoning.html');
    await expect(cards.last()).toHaveAttribute('href','/vault-prototype.html');
    await expect(page.locator('.arcade-header #pf-dock button')).toHaveCount(2);
    for (const [width,height] of [[568,320],[740,369],[844,390],[1024,768]]) {
      await page.setViewportSize({width,height});
      await cards.evaluateAll(nodes=>Promise.all(nodes.map(n=>n.querySelector('img').decode())));
      const [left,right] = await cards.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect()));
      expect(left.top).toBe(right.top);
      expect(left.right).toBeLessThan(right.left);
      expect(right.bottom).toBeLessThanOrEqual(height);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight)).toBe(true);
      if(width===740) await page.screenshot({path:testInfo.outputPath('landscape.png')});
    }
    await page.getByRole('button',{name:'Profile',exact:true}).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  } finally { await page.close(); }
});

test('a portrait Expo window still has four playable landscape cards',async ({browser,baseURL},info)=>{
  const page=await browser.newPage({baseURL,userAgent:'GameRoomMobile/3',viewport:{width:390,height:763},hasTouch:true,isMobile:true});
  try {
    for(const [index,route] of ['/reckoning.html','/last-train.html','/vault.html','/vault-prototype.html'].entries()){
      await page.goto('/?games=1');
      const cards=page.locator('.game-card');
      await expect(cards).toHaveCount(4);
      const [a,b]=await cards.evaluateAll(items=>items.map(item=>item.getBoundingClientRect()));
      expect(a.left).toBeCloseTo(b.left);
      expect(a.bottom).toBeLessThan(b.top);
      expect(b.bottom).toBeLessThanOrEqual(763);
      expect(a.width).toBeGreaterThan(a.height*0.7);
      await cards.nth(index).scrollIntoViewIfNeeded();
      await expect(cards.nth(index)).toBeInViewport({ratio:0.99});
      if(!index) await page.screenshot({path:info.outputPath('portrait-host.png')});
      await cards.nth(index).tap();
      await expect(page).toHaveURL(baseURL+route);
    }
  } finally {await page.close();}
});

test('game selection shares title animations and preserves translated names', async ({page},info)=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?games=1');
  const titles=page.locator('.game-card h2.turn-name');
  await expect(titles).toHaveText(['Crown Clash','Last Train','Vault Rush']);
  const effects=()=>titles.locator('span').evaluateAll(words=>words.map(w=>w.getAnimations().map(a=>a.animationName)));
  const crown=['turn-clash','turn-glint'],train=['turn-arrive','turn-glint'];
  expect(await effects()).toEqual([crown,crown,train,train,crown,crown]);
  await expect(titles.last()).toHaveClass(/offscreen/);
  for(const title of await titles.all()){
    await title.scrollIntoViewIfNeeded();
    await expect(title).not.toHaveClass(/offscreen/);
    await title.evaluate(n=>Promise.all(n.getAnimations({subtree:true}).filter(a=>a.animationName!=='turn-glint').map(a=>a.finished)));
  }
  await page.screenshot({path:info.outputPath('games.png')});
  await page.emulateMedia({reducedMotion:'reduce'});
  expect(await effects()).toEqual([[],[],[],[],[],[]]);
  await page.evaluate(()=>GameI18n.set('zh'));
  await expect(titles).toHaveText(['王冠对决','末班列车','Vault Rush']);
  await page.evaluate(()=>GameI18n.set('en'));
  await expect(titles).toHaveText(['Crown Clash','Last Train','Vault Rush']);
});
