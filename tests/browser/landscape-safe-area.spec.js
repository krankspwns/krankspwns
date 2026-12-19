const { test, expect } = require('@playwright/test');

for (const [width, height, left, right] of [[852, 393, 59, 59], [844, 280, 47, 47], [932, 430, 0, 62]]) {
  test(`Crown Clash keeps the table and tools inside safe areas at ${width}×${height}`, async ({ page }) => {
    const bottom = 21;
    await page.setViewportSize({ width, height });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left, right, bottom } });
    await page.goto('/reckoning.html');
    await page.evaluate(() => {
      clearTimeout(timer); rtClose(); session = {}; render = () => {};
      ui.table = true; ui.voice = false; SND.setMode(0);
      const entries = Array.from({ length: 12 }, (_, i) => ({
        id: 'p' + i, name: 'Player ' + i, cards: ['8D', '8H', 'JC'], hand: 'pair',
      }));
      const res = { row: 3, entries, penalty: 5, losers: ['p11'] };
      st = {
        code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, currentRow: 3, rowResults: [res],
        wallet: { pts: 20, gifts: { [GIFT_KEYS[0]]: 3 } },
        players: entries.map(e => ({ ...e, ready: true, avatar: 'fox',
          board: ['3H', '3D', '4H', '4D', ...e.cards].map(c => ({ c, up: true })) })),
      };
      stageRow = 3; app.dataset.screen = 'stage'; syncEmoteUi();
      // Reproduce the extra host action in the shared platform dock.
      document.querySelector('#pf-dock').prepend(el('button', { class: 'pf-switch-game' }, 'Switch game'));
      revealPlan = planReveal(res, st, null, 1300);
      app.replaceChildren(stagePanel(st.players));
    });
    const tools = page.locator('#pf-dock button, .emotefab');
    await expect(tools).toHaveCount(5);
    const rects = selector => page.locator(selector).evaluateAll(nodes => nodes.map(node => {
      const { left, top, right, bottom } = node.getBoundingClientRect();
      return { left, top, right, bottom };
    }));
    const column = (await rects('#pf-dock button, .emotefab')).sort((a, b) => a.top - b.top);
    for (const [i, box] of column.entries()) {
      expect(box.right).toBe(width - right - 8);
      expect(box.top).toBeGreaterThanOrEqual(i ? column[i - 1].bottom : 0);
      expect(box.bottom).toBeLessThanOrEqual(height - bottom);
    }
    const checkInside = async selector => {
      const boxes = await rects(selector);
      expect(boxes.length).toBeGreaterThan(0);
      for (const box of boxes) {
        expect(box.left, selector).toBeGreaterThanOrEqual(left);
        expect(box.right, selector).toBeLessThan(column[0].left);
        expect(box.top, selector).toBeGreaterThanOrEqual(0);
        expect(box.bottom, selector).toBeLessThanOrEqual(height - bottom);
      }
    };
    await checkInside('.arbar button, .aseat, .arhand, .ardock, .arfelt.live');
    for (const tool of ['emote', 'gift']) {
      await page.locator('#' + tool + 'Fab').click();
      await expect(page.locator('#' + tool + 'Tray')).toBeVisible();
      await checkInside('#' + tool + 'Tray');
      await page.locator('#' + tool + 'Fab').click();
    }
    await page.evaluate(() => {
      arCancelReveal(); st.rowResults = []; stageRow = st.currentRow = 0;
      st.predWin = { from: serverNow(), until: serverNow() + 15000 };
      app.replaceChildren(stagePanel(st.players));
    });
    await expect(page.locator('.ppchip')).toHaveCount(44);
    await checkInside('.arpred button');
    await page.evaluate(() => { st.settings.chat = false; syncEmoteUi(); });
    await expect(tools).toHaveCount(4);
    const gift = await page.locator('#giftFab').boundingBox();
    const emote = await page.locator('#emoteFab').boundingBox();
    expect(gift.y + gift.height).toBeLessThan(emote.y);
    expect(emote.y - gift.y - gift.height).toBeLessThanOrEqual(8);
  });
}
