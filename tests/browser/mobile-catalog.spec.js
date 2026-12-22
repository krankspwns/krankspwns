const {test,expect} = require('@playwright/test');

for (const version of [1,3]) test('landscape app catalogue, WebView '+version, async ({browser,baseURL}, testInfo) => {
  const page = await browser.newPage({baseURL,userAgent:'GameRoomMobile/'+version});
  try {
    await page.addInitScript(()=>localStorage.setItem('br-seat',JSON.stringify({tok:'old-browser-seat'})));
    await page.goto('/');
    const cards = page.locator('.game-card');
    await expect(cards.locator('h2')).toHaveText(['Crown Clash','Last Train']);
    await expect(cards.first()).toHaveAttribute('href','/reckoning.html');
    await expect(cards.last()).toHaveAttribute('href','/last-train.html');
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

test('a portrait Expo window still has two playable landscape cards',async ({browser,baseURL},info)=>{
  const page=await browser.newPage({baseURL,userAgent:'GameRoomMobile/3',viewport:{width:390,height:763},hasTouch:true,isMobile:true});
  try {
    for(const [index,route] of ['/reckoning.html','/last-train.html'].entries()){
      await page.goto('/?games=1');
      const cards=page.locator('.game-card');
      await expect(cards).toHaveCount(2);
      const [a,b]=await cards.evaluateAll(items=>items.map(item=>item.getBoundingClientRect()));
      expect(a.left).toBeCloseTo(b.left);
      expect(a.bottom).toBeLessThan(b.top);
      expect(b.bottom).toBeLessThanOrEqual(763);
      expect(a.width).toBeGreaterThan(a.height*0.7);
      await expect(cards.nth(index)).toBeInViewport({ratio:0.99});
      if(!index) await page.screenshot({path:info.outputPath('portrait-host.png')});
      await cards.nth(index).tap();
      await expect(page).toHaveURL(baseURL+route);
    }
  } finally {await page.close();}
});
