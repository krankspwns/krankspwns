const { test, expect } = require('@playwright/test');
// The animated table (Settings → Animated table): seats around the felt, your own cards in your hands,
// a card-by-card reveal, the whole-table sheet and the switch back to the classic grid.
async function start(page, bots) {
  await page.addInitScript(() => {
    localStorage.setItem('sct-snd', '0'); localStorage.setItem('sct-lang', 'en');
    localStorage.setItem('sct-ui', JSON.stringify({ voice: false }));
  });
  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.goto('/reckoning.html');
  await page.getByLabel('Your name', { exact: true }).fill('Jamie');
  await page.getByRole('button', { name: 'Create a new room', exact: true }).click();
  await expect(page.locator('.bigcode')).toBeVisible();
  for (let i = 0; i < bots; i++) { await page.getByRole('button', { name: 'Add a bot' }).click(); await expect(page.locator('.seat:not(.empty)')).toHaveCount(i + 2); }
  await page.locator('.waitroom > button.big').click();
  await expect(page.locator('.hand .card')).toHaveCount(7);
  for (let i = 0; i < 7; i++) { await page.locator('.hand .card').first().click(); await expect(page.locator('.hand .card')).toHaveCount(6 - i); }
  await page.locator('.readybtn').click();
  await expect(page.locator('.stcontrol button.big')).toBeEnabled({ timeout: 60000 });
}
for (const [label, viewport, bots] of [['phone, 12 players', { width: 320, height: 700 }, 11], ['desktop, 4 players', { width: 1200, height: 900 }, 3]]) {
  test(`animated table on ${label}: seats, private hand, reveal, whole table and classic switch`, async ({ page }) => {
    test.setTimeout(150000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize(viewport);
    await start(page, bots);
    await expect(page.locator('.arena .aseat')).toHaveCount(bots);
    await expect(page.locator('.arena .arhand .card')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // Your own unopened card is face up to you, and marked as private.
    if (!(await page.evaluate(() => arUp(st.players.find((p) => p.id === st.meId), 0)))) await expect(page.locator('.arhand .aronly')).toBeVisible();
    await page.locator('.stcontrol button.big').click();
    // The reveal is planned best card first, then the shared shuffled order.
    await page.waitForFunction(() => !!revealPlan && revealPlan.row === 0);
    const plan = await page.evaluate(() => { const r = st.rowResults.find((x) => x.row === 0); const s = (id) => strengthOf(r, r.entries.find((e) => e.id === id)); return { order: revealPlan.order, best: revealPlan.order.length ? Math.max(...revealPlan.order.map(s)) : null, first: revealPlan.order.length ? s(revealPlan.order[0]) : null }; });
    expect(plan.first).toBe(plan.best);
    await expect(page.locator('.arpot .arpv').first()).toBeAttached();
    await expect(page.locator('.arena .tstat.lost, .arena .tstat.safe').first()).toBeVisible({ timeout: 30000 });
    // Everyone's whole board.
    await page.locator('.arwhole').click();
    await expect(page.locator('.arwb')).toHaveCount(bots + 1);
    await expect(page.locator('.arwb.me .arwr').first().locator('.card:not(.back)')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.arov')).toHaveCount(0);
    // Switch to the classic grid and back.
    await page.locator('.armode-btn').click();
    await expect(page.locator('.stage .tiles .tile')).toHaveCount(bots + 1);
    await expect(page.locator('.arena')).toHaveCount(0);
    await page.locator('.armode-btn').click();
    await expect(page.locator('.arena')).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}
