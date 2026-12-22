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
