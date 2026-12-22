const { test, expect } = require('@playwright/test');

for (const [width,height] of [[568,320],[740,369],[1024,768]]) {
  test('Last Train app landscape at '+width, async ({browser,baseURL},info) => {
    const context = await browser.newContext({baseURL,viewport:{width,height},userAgent:'GameRoomMobile/3',reducedMotion:'reduce'});
    try {
      const page = await context.newPage();
      const shot = async name => {
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await page.screenshot({path:info.outputPath(name+'.png')});
      };
      await page.goto('/last-train.html');
      await expect(page.locator('.join-go')).toBeInViewport({ratio:0.99});
      await expect(page.locator('.intro')).toBeInViewport();
      await shot('ticket');
      await page.locator('#lt-name').fill('Traveller');
      await page.locator('.cta-create').click();
      await expect(page.locator('.room-code')).toBeVisible();
      const start=page.getByRole('button',{name:'START JOURNEY'});
      await expect(start).toBeInViewport({ratio:0.99});
      for(let i=2;i<=5;i++){
        await page.getByRole('button',{name:'Add a bot'}).click();
        await expect(page.locator('.seat')).toHaveCount(i);
      }
      await expect(start).toBeEnabled();
      await expect(page.getByRole('button',{name:'Open lounge'})).toHaveClass(/selected/);
      await shot('lobby');
      await page.locator('.panel.waiting-panel').evaluate(n=>n.scrollTop=n.scrollHeight);
      await expect(start).toBeInViewport({ratio:0.99});
      await start.click();
      await expect(page.locator('.intro-footer button')).toBeInViewport({ratio:0.99});
      await expect(page.locator('.team-intros')).toBeInViewport();
      await shot('briefing');
    } finally {await context.close();}
  });
}
