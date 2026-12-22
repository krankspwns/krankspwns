const { test, expect } = require('@playwright/test');

for (const [width,height] of [[568,320],[740,369],[852,393],[1024,768]]) {
  test('Last Train app landscape at '+width, async ({browser,baseURL},info) => {
    const context = await browser.newContext({baseURL,viewport:{width,height},userAgent:'GameRoomMobile/3',reducedMotion:'reduce'});
    try {
      const page = await context.newPage();
      const shot = async name => {
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        if (name.includes('lobby')) {
          const panel = page.locator('.waiting-panel.panel');
          expect(await panel.evaluate(n => n.scrollHeight <= n.clientHeight + 1 && n.scrollWidth <= n.clientWidth + 1)).toBe(true);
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
      await expect(page.getByRole('group',{name:'Speaking mode'})).toHaveCount(0);
      await expect(page.getByText('How will everyone talk each round?')).toHaveCount(0);
      await expect(page.getByRole('group',{name:'Journey pace'})).toBeInViewport();
      await expect(page.locator('.roster .lt-player-face .pf-av')).toHaveCount(5);
      await expect(page.locator('.lobby-grid .portrait-passengers,.lobby-grid .portrait-roles,.lobby-grid .portrait-role-additional')).toHaveCount(0);
      await expect(page.locator('.roster .traveller-model').last()).toBeInViewport({ratio:0.98});
      await expect(page.locator('.lt-topbar .notebook-launcher')).toBeVisible();
      await expect(page.locator('.traveller-model.standing canvas')).toHaveCount(5);
      await shot('lobby');
      if (width === 852) {
        const original = await page.locator('.seat.mine canvas').elementHandle();
        for (let count = 6; count <= 12; count++) {
          await page.getByRole('button',{name:'Add a bot'}).click();
          await expect(page.locator('.roster .lt-player-face .pf-av')).toHaveCount(count);
        }
        await expect(page.locator('.roster .traveller-model').last()).toBeInViewport({ratio:0.98});
        await expect(page.locator('.traveller-model.standing canvas')).toHaveCount(12);
        expect(await original.evaluate(canvas => canvas === document.querySelector('.seat.mine canvas'))).toBe(true);
        await shot('full-lobby');
        await page.emulateMedia({reducedMotion:'no-preference'});
        const initial = await original.evaluate(canvas => canvas.toDataURL());
        await expect.poll(() => original.evaluate((canvas, first) => canvas.toDataURL() !== first, initial)).toBe(true);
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
    } finally {await context.close();}
  });
}
