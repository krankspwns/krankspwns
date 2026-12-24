const { narrowLayout } = require('./narrow-layout');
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
    const corners = await page.locator('.arena.land.docked').evaluate(table => {
      const style = getComputedStyle(table);
      return [style.borderTopLeftRadius, style.borderTopRightRadius,
        style.borderBottomLeftRadius, style.borderBottomRightRadius].map(parseFloat);
    });
    expect(Math.min(...corners)).toBeGreaterThanOrEqual(Math.max(left, right));
    const tools = page.locator('#pf-dock button, .emotefab, #toolToggle');
    await expect(tools).toHaveCount(6);
    const rects = selector => page.locator(selector).evaluateAll(nodes => nodes.map(node => {
      const { left, top, right, bottom } = node.getBoundingClientRect();
      return { left, top, right, bottom };
    }));
    const column = (await rects('#pf-dock button, .emotefab, #toolToggle')).sort((a, b) => a.top - b.top);
    for (const [i, box] of column.entries()) {
      expect(box.right).toBe(width - right - 8);
      expect(box.top).toBeGreaterThanOrEqual(i ? column[i - 1].bottom : 0);
      expect(box.bottom).toBeLessThanOrEqual(height - bottom);
    }
    const checkInside = async (selector, rightEdge = width - right) => {
      const boxes = await rects(selector);
      expect(boxes.length).toBeGreaterThan(0);
      for (const box of boxes) {
        expect(box.left, selector).toBeGreaterThanOrEqual(left);
        expect(box.right, selector).toBeLessThanOrEqual(rightEdge);
        expect(box.top, selector).toBeGreaterThanOrEqual(0);
        expect(box.bottom, selector).toBeLessThanOrEqual(height - bottom);
      }
    };
    const tableParts = '.arbar, .arseats, .arhand, .ardock, .arfelt.live';
    await checkInside('.arbar button, .aseat, .arhand, .ardock, .arfelt.live');
    const expanded = await rects(tableParts);
    const seats = await page.locator('.arseats').boundingBox();
    expect(seats.x + seats.width).toBeGreaterThan(column[0].left);
    const toggle = page.locator('#toolToggle');
    await toggle.click();
    await expect(tools.filter({ visible: true })).toHaveCount(1);
    expect(await rects(tableParts)).toEqual(expanded);
    await toggle.click();
    await expect(tools.filter({ visible: true })).toHaveCount(6);
    for (const tool of ['emote', 'gift']) {
      await page.locator('#' + tool + 'Fab').click();
      await expect(page.locator('#' + tool + 'Tray')).toBeVisible();
      await checkInside('#' + tool + 'Tray', column[0].left);
      await page.locator('#' + tool + 'Fab').click();
    }
    await page.evaluate(() => {
      arCancelReveal(); st.rowResults = []; stageRow = st.currentRow = 0;
      st.predWin = { from: serverNow(), until: serverNow() + 15000 };
      app.replaceChildren(stagePanel(st.players));
    });
    await expect(page.locator('.ppchip')).toHaveCount(44);
    await checkInside('.arpred button');
    const rows = await rects('.arpred .pprow');
    expect(rows[0].right).toBeGreaterThan(column[0].left);
    await toggle.click();
    expect(await rects('.arpred .pprow')).toEqual(rows);
    await toggle.click();
    await page.evaluate(() => { st.settings.chat = false; syncEmoteUi(); });
    await expect(tools).toHaveCount(5);
    const gift = await page.locator('#giftFab').boundingBox();
    const emote = await page.locator('#emoteFab').boundingBox();
    expect(gift.y + gift.height).toBeLessThan(emote.y);
    expect(emote.y - gift.y - gift.height).toBeLessThanOrEqual(8);
  });
}

async function setupArrangement(page) {
  await page.goto('/reckoning.html');
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = {}; SND.setMode(0);
    screenAnim = dealAnim = false;
    st = {
      code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', isHost: true, maxPlayers: 12,
      settings: { mult: 2 }, currentRow: 0, rowResults: [], hand: ['KH', '8H', '8D', 'QS', '5D', '4S', '7D'],
      players: ['Benny', 'Ken'].map((name, i) => ({
        id: 'p' + i, name, isHost: !i, avatar: 'fox', ready: false, board: Array(7).fill(null),
      })),
    };
    render();
  });
}

for (const [width, height, bottom] of [[390, 780, 34], [320, 568, 0]]) {
  test(`portrait controls collapse over the full-width game at ${width}×${height}`, async ({ page }) => {
    await narrowLayout(page);
    await page.setViewportSize({ width, height });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom } });
    await setupArrangement(page);
    await page.evaluate(() => {
      st.wallet = { pts: 20, gifts: { [GIFT_KEYS[0]]: 139900 } };
      syncEmoteUi();
      document.querySelector('#pf-dock').prepend(el('button', { class: 'pf-switch-game' }, 'Switch game'));
    });
    await page.locator('.handpanel').scrollIntoViewIfNeeded();
    const tools = page.locator('#pf-dock button, .emotefab, #toolToggle');
    await expect(tools).toHaveCount(6);
    const column = await tools.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()).sort((a,b) => a.top - b.top));
    for (const [i, box] of column.entries()) {
      expect(box.right).toBe(width - 8);
      expect(box.top).toBeGreaterThanOrEqual(i ? column[i-1].bottom + 4 : 0);
      expect(box.bottom).toBeLessThanOrEqual(height - bottom);
    }
    const clear = async selector => {
      const bounds = await page.locator(selector).evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
      expect(bounds.length).toBeGreaterThan(0);
      for (const box of bounds) {
        expect(box.left, selector).toBeGreaterThanOrEqual(0);
        expect(box.right, selector).toBeLessThan(column[0].left);
      }
    };
    const hand = page.locator('.handpanel');
    const full = await hand.boundingBox();
    expect(full.width).toBe(width - 24);
    const toggle = page.locator('#toolToggle');
    await expect(toggle).toHaveAccessibleName('Collapse controls');
    await expect(page.locator('#giftFab .cbadge')).toBeInViewport({ratio: 1});
    for (const id of ['gift', 'emote']) {
      await page.locator('#' + id + 'Fab').click();
      await clear('#' + id + 'Tray');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toHaveAccessibleName('Expand controls');
      await expect(page.locator('#' + id + 'Tray')).toBeHidden();
      await page.evaluate(() => syncEmoteUi());
      await expect(tools.filter({ visible: true })).toHaveCount(1);
      expect(await hand.boundingBox()).toEqual(full);
      await toggle.click();
      await expect(tools.filter({ visible: true })).toHaveCount(6);
      expect(await hand.boundingBox()).toEqual(full);
    }
  });
}

test('collapsed controls survive rejoining and rotation without hiding the landing profile', async ({ page }) => {
  await narrowLayout(page);
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/reckoning.html');
  await page.getByRole('button', { name: 'Create a new room' }).click();
  await page.locator('#player-name').fill('Host'); await page.locator('.rd-setup .rd-open').click();
  await page.getByRole('button', { name: 'Collapse controls' }).click();
  await page.reload();
  const expand = page.getByRole('button', { name: 'Expand controls' });
  await expect(expand).toBeVisible();
  await page.setViewportSize({ width: 852, height: 393 });
  await expect(page.locator('#pf-dock')).toBeHidden();
  await expand.click();
  await expect(page.locator('#pf-dock')).toBeVisible();
  await page.getByRole('button', { name: 'Collapse controls' }).click();
  await page.evaluate(() => { localStorage.removeItem('sct'); sessionStorage.removeItem('sct'); });
  await page.reload();
  await expect(page.locator('.rd-host')).toBeVisible();
  await expect(page.locator('#player-name')).toHaveCount(0);
  await expect(page.locator('#toolToggle')).toHaveCount(0);
  await expect(page.locator('#pf-dock')).toBeVisible();
});

test('landscape arrangement keeps both panels level and all four hints clear of the slots', async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 393 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 59, right: 59, bottom: 21 } });
  await setupArrangement(page);
  const hand = page.locator('.handpanel');
  const panels = await hand.boundingBox();
  expect(panels.x + panels.width).toBe(852 - 59 - 14);
  await page.locator('#toolToggle').click();
  expect(await hand.boundingBox()).toEqual(panels);
  await page.locator('#toolToggle').click();
  const board = page.locator('.ownpanel');
  const hints = board.locator('.rowinfo');
  await expect(hints).toHaveCount(4);
  await expect(board.locator('.slot')).toHaveCount(7);
  for (const placed of [0, 4, 7]) {
    if (placed) await page.evaluate(count => {
      const slots = st.players[0].board;
      while (st.hand.length > 7 - count) slots[slots.indexOf(null)] = { c: st.hand.shift(), up: false };
      render();
    }, placed);
    const left = await board.boundingBox();
    const right = await page.locator('.handpanel').boundingBox();
    expect(left.y).toBe(right.y);
    expect(left.height).toBe(right.height);
    expect(left.x + left.width).toBeLessThan(right.x);
    for (const [i, hint] of (await hints.all()).entries()) {
      const slot = await board.locator('.rw').nth(i).locator('.slot').first().boundingBox();
      const button = await hint.boundingBox();
      expect(button.y + button.height).toBeLessThanOrEqual(slot.y);
      expect(await hint.evaluate(el => getComputedStyle(el, '::before').content)).toBe('"' + (i + 1) + '"');
      expect((await hint.locator('.cico').boundingBox()).width).toBeLessThan(24);
    }
  }
  await hints.last().click();
  const dialog = page.locator('.arrule-ov [role=dialog]');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName(await hints.last().getAttribute('aria-label'));
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
