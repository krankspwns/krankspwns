const { test, expect } = require('@playwright/test');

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
