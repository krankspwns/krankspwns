const { narrowLayout } = require('./narrow-layout');
const {test, expect} = require('@playwright/test');

for (const width of [320, 390, 1180]) {
  test('Crown Clash break precedes standings once at ' + width, async ({page}, info) => {
    if (width < 900) await narrowLayout(page);
    await page.setViewportSize({width, height:width === 320 ? 568 : 844});
    await page.goto('/reckoning.html');
    await page.evaluate(() => {
      clearTimeout(timer); rtClose(); session = null;
      const players = ['Ari','Benny'].map((name,i) => ({
        name, id:'p'+i, avatar:i?'lion':'cat', ready:true, board:Array(7).fill(null), vip:!!i
      }));
      st = { code:'TEST', meId:'p0', round:3, phase:'dealt', currentRow:4, settings:{},
        players, rowResults:[], matchBreak:'TEST.p0.3.123', winners:[] };
      stageRow = 4;
      render = () => { app.replaceChildren(stagePanel(players)); syncMatchBreak(); };
      render();
      render();
    });
    const ad = page.locator('dialog.cc-break');
    await expect(ad).toBeVisible();
    await expect(page.locator('.hallwrap')).toHaveCount(0);
    await page.screenshot({path:info.outputPath('promo.png')});
    if (width === 320) await ad.getByRole('button').click();
    if (width === 390) await page.keyboard.press('Escape');
    await expect(page.locator('.hallwrap')).toBeVisible({timeout:8000});
    await page.evaluate(() => { lastBreak=''; render(); });
    await expect(ad).toHaveCount(0);
    await expect(page.locator('.hallwrap .cc-vip').first()).toHaveText('VIP');
    await page.screenshot({path:info.outputPath('hall.png')});
  });
}
