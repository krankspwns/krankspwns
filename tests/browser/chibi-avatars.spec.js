const { narrowLayout } = require('./narrow-layout');
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({page}) => narrowLayout(page));

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  },
});

test('shop loads only the selected model and returns to the same shop', async ({ page }) => {
  const assets = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/\.glb$|\/vendor\/three-/.test(path)) assets.push(path);
  });
  await page.goto('/hot-joker.html');
  await page.fill('#tk-name', 'Host');
  await page.getByRole('button', { name: 'Create a Room' }).tap();
  await page.locator('.pf-header-shop').tap();
  const fox = page.getByRole('button', { name: 'Preview Fox in 3D' });
  await expect(fox.locator('image')).toHaveAttribute('href', '/avatars/chibi/fox.webp');
  expect(assets).toEqual([]);
  await fox.tap();
  const dialog = page.locator('dialog.pf-model');
  await expect(dialog.locator('canvas')).toBeVisible();
  expect(assets.filter((path) => path.endsWith('.glb'))).toEqual([expect.stringMatching(/^\/packed\/[a-f0-9]{20}\/models\/avatars\/fox\.glb$/)]);
  await page.setViewportSize({ width: 844, height: 390 });
  const jump = dialog.getByRole('button', { name: 'Jump' });
  await expect(jump).toBeInViewport();
  await jump.tap();
  await expect(jump).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.getByRole('button', { name: 'Idle' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(fox).toBeVisible();
});

test('Crown Clash long press keeps the portrait available if the model fails', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sct-av', 'fox'));
  await page.route('**/models/avatars/fox.glb', (route) => route.abort());
  await page.goto('/reckoning.html');
  const avatar = page.locator('.namerow .av');
  await expect(avatar).toHaveAttribute('data-k', 'fox');
  await avatar.hover();
  await page.mouse.down();
  await expect(page.locator('.avbig')).toBeVisible();
  await page.mouse.up();
  await page.locator('.av-view').tap();
  const dialog = page.locator('dialog.pf-model');
  await expect(dialog).toContainText('3D preview unavailable');
  await expect(dialog.locator('.pf-av image')).toHaveAttribute('href', '/avatars/chibi/fox.webp');
  await dialog.getByRole('button', { name: 'Close preview' }).tap();
  await expect(dialog).toHaveCount(0);
  await expect(avatar).toBeVisible();
});

test('Crown Clash shop lets touch gestures and animations change the rendered character', async ({ page }) => {
  const start = Date.now();
  await page.clock.install({ time: start });
  await page.goto('/reckoning.html');
  await page.getByRole('button', { name: 'Create a new room' }).tap();
  await page.fill('#player-name', 'Host'); await page.locator('.rd-setup .rd-open').click();
  await page.locator('#shopBtn').tap();
  const preview = page.getByRole('button', { name: 'Preview Dragon in 3D' });
  await preview.tap();
  const dialog = page.locator('dialog.pf-model');
  const canvas = dialog.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect(dialog).toHaveJSProperty('inert', false);

  // Step through the one-shot clips so slow and fast GPUs sample the same poses.
  // Only compare the canvas, since the button highlight alone can mask a frozen model.
  await page.clock.pauseAt(start + 60_000);
  const frame = () => canvas.screenshot();
  const front = await frame();
  const { x, y, width } = await canvas.boundingBox();
  const touch = await page.context().newCDPSession(page);
  const swipe = (type, offset) => touch.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [{ x: x + width * offset, y: y + width / 2 }],
  });
  await swipe('touchStart', 0.35);
  await swipe('touchMove', 0.65);
  // Lift from a still finger: a flick under a paused clock swallows the next tap.
  await new Promise(done => setTimeout(done, 200));
  await swipe('touchEnd');
  await page.clock.runFor(50);
  expect((await frame()).equals(front)).toBe(false);
  await touch.detach();

  for (const name of ['Walk', 'Jump', 'Celebrate']) {
    const button = dialog.getByRole('button', { name });
    await button.tap();
    await page.clock.runFor(50);
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    const first = await frame();
    await page.clock.runFor(240);
    expect((await frame()).equals(first), name + ' should move the model').toBe(false);
  }
  await dialog.getByRole('button', { name: 'Idle' }).tap();
  await page.clock.runFor(50);
  await dialog.getByRole('button', { name: 'Close preview' }).tap();
  await expect(dialog).toHaveCount(0);
  await expect(preview).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.shop-ov')).toHaveCount(0);
});

test('Crown Clash lists every avatar and equips free animals without spending WP', async ({ page }) => {
  const catalog = require('../../lib/catalog');
  await page.addInitScript(() => localStorage.setItem('sct-av', 'cat'));
  await page.goto('/reckoning.html');
  await page.getByRole('button', { name: 'Create a new room' }).tap();
  await page.fill('#player-name', 'Host'); await page.locator('.rd-setup .rd-open').click();
  await page.locator('#shopBtn').tap();
  const shop = page.locator('.shopbox');
  const keys = [...catalog.AVATARS, ...Object.keys(catalog.PREMIUM)];
  const avatars = shop.locator('.pf-view3d .av');
  await expect(avatars).toHaveCount(keys.length);
  expect(await avatars.evaluateAll(nodes => nodes.map(n => n.dataset.k).sort())).toEqual(keys.sort());
  const balance = await shop.locator('.wpchip').textContent();
  const fox = shop.locator('.shopitem').filter({ has: page.locator('[data-k="fox"]') });
  await expect(fox).toContainText('Free');
  await expect(fox.locator('.pricepill')).toHaveCount(0);
  await expect(shop.locator('.pricepill')).toHaveCount(Object.keys(catalog.PREMIUM).length);
  await shop.getByRole('button', { name: 'Legendary', exact: true }).tap();
  await expect(shop.getByRole('button', { name: 'Preview Phoenix in 3D' })).toBeInViewport();
  await shop.getByRole('button', { name: 'Free', exact: true }).tap();
  await expect(fox).toBeInViewport();
  const equipped = page.waitForResponse(r => r.url().endsWith('/api/game') && r.request().postDataJSON()?.action === 'avatar');
  await fox.getByRole('button', { name: 'Use', exact: true }).tap();
  expect((await equipped).ok()).toBe(true);
  await expect(fox.getByRole('button', { name: 'In use' })).toBeDisabled();
  await expect(shop.locator('.wpchip')).toHaveText(balance);
});

test('Crown Clash buys, equips and resets a deck without changing the felt', async ({ page }) => {
  await page.route('https://**', route => route.abort());
  await page.goto('/reckoning.html');
  await page.getByRole('button', { name: 'Create a new room' }).tap();
  await page.fill('#player-name', 'Host'); await page.locator('.rd-setup .rd-open').click();
  await page.locator('#shopBtn').tap();
  const shop = page.locator('.shopbox');
  await shop.getByRole('tab', { name: 'Tables' }).tap();
  await expect(shop.locator('[data-cc-table]')).toHaveCount(12);
  await expect(shop.locator('.shopitem').first().getByRole('button')).toBeDisabled();
  await shop.getByRole('tab', { name: 'Cards' }).tap();
  await expect(shop.locator('[data-cc-deck]')).toHaveCount(12);
  for (const tier of ['Basic', 'Rare', 'Epic', 'Legendary']) {
    await expect(shop.getByText(tier, { exact: true })).toHaveCount(3);
  }
  const wave = shop.locator('.shopitem').filter({ hasText: 'Azure Tide' });
  await wave.getByRole('button', { name: /Buy/ }).tap();
  // Hold the first equip, then reject it. Preview immediately and restore Classic on failure.
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  let attempts = 0;
  await page.route('**/api/game', async route => {
    if (route.request().postDataJSON()?.action === 'avatar' && ++attempts === 1) {
      await hold;
      return route.fulfill({ status: 403, json: { error: 'Could not save deck' } });
    }
    await route.continue();
  });
  const use = wave.getByRole('button', { name: 'Use', exact: true });
  await use.tap();
  const saving = wave.locator('button[aria-busy=true]');
  await expect(saving).toBeDisabled();
  await expect(saving).toHaveText('Saving…');
  await expect(saving.locator('.spin')).toBeVisible();
  expect(await page.evaluate(() => cardEl('AS').dataset.ccDeck)).toBe('tide');
  await shop.getByRole('tab', { name: 'Tables' }).tap();
  await shop.getByRole('tab', { name: 'Cards' }).tap();
  await expect(saving).toBeDisabled();
  release();
  await expect(use).toBeEnabled();
  await expect(page.locator('.toast.shop-error')).toHaveText('Could not save deck');
  expect(await page.evaluate(() => cardEl('AS').dataset.ccDeck)).toBeUndefined();
  await use.tap();
  await expect(wave.getByRole('button', { name: 'In use' })).toBeDisabled();
  await page.reload();
  await page.locator('#shopBtn').tap();
  await shop.getByRole('tab', { name: 'Cards' }).tap();
  await expect(wave.getByRole('button', { name: 'In use' })).toBeDisabled();
  expect(await page.evaluate(() => [cardEl('?'), cardEl('AS'), cardEl('KH', { up: false })]
    .map(e => e.dataset.ccDeck))).toEqual(['tide', 'tide', 'tide']);
  await shop.locator('.shopitem').first().getByRole('button', { name: 'Use' }).tap();
  await expect(wave.getByRole('button', { name: 'Use', exact: true })).toBeEnabled();
  expect(await page.evaluate(() => st.wallet.eq)).toEqual({ table: '', deck: '' });
  await page.evaluate(() => { document.querySelector('.shop-ov').close(); openAvatarPicker('cat', () => {}); });
  const inventory = page.locator('.invbox');
  await expect(inventory.locator('[data-cc-table]')).toHaveCount(3);
  await expect(inventory.locator('[data-cc-deck]')).toHaveCount(4);
  for (const selector of ['[data-cc-table=pine]', '[data-cc-deck=tide]']) {
    const pick = inventory.getByRole('button').filter({ has: page.locator(selector) });
    await pick.tap();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
  }
  expect(await page.evaluate(() => st.wallet.eq)).toEqual({ table: 'pine', deck: 'tide' });
});

test('opponents keep their own backs, faces and damaged cards in both battle views', async ({ page }) => {
  await page.route('https://**', route => route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = null; SND.setMode(0);
    const players = ['lotus', 'viper', ''].map((deck, i) => ({
      id: 'p' + i, name: 'Player ' + i, ready: true, avatar: 'cat', deck,
      board: ['3H','3D','4D','4C','8H','9D','JS'].map((c, j) =>
        i && j === 4 ? { c: '?', up: false } : { c, up: true }),
    }));
    st = { code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, currentRow: 3,
      rowResults: [], players, wallet: { eq: { deck: 'lotus', table: 'pine' } } };
    stageRow = 3; app.dataset.screen = 'stage';
    render = () => app.replaceChildren(stagePanel(players));
  });
  for (const table of [true, false]) {
    await page.evaluate(value => { ui.table = value; render(); }, table);
    const surface = page.locator(table ? '.arena' : '.stage');
    await expect(surface).toHaveAttribute('data-cc-table', 'pine');
    await expect(surface).toHaveCSS('background-image', /pine\.svg/);
    const hand = id => page.locator('.tile[data-pid="' + id + '"] .tcards');
    await expect(hand('p0').locator('[data-cc-deck=lotus]')).toHaveCount(3);
    await expect(hand('p1').locator('.back[data-cc-deck=viper]')).toHaveCount(1);
    await expect(hand('p1').locator('[data-cc-deck=viper]')).toHaveCount(3);
    await expect(hand('p0').locator('.card').first()).toHaveCSS('background-image', /lotus\.svg/);
    await expect(hand('p1').locator('.back')).toHaveCSS('background-image', /viper\.svg/);
    await expect(hand('p2').locator('.card')).toHaveCount(3);
    await expect(hand('p2').locator('[data-cc-deck]')).toHaveCount(0);
    if (table) {
      await page.locator('.arwhole').tap();
      const boards = page.locator('.arwhole-ov .arwb');
      await expect(boards.nth(0).locator('.card[data-cc-deck=lotus]')).toHaveCount(7);
      await expect(boards.nth(1).locator('.back[data-cc-deck=viper]')).toHaveCount(1);
      await expect(boards.nth(2).locator('[data-cc-deck]')).toHaveCount(0);
      await expect(boards.nth(0).locator('.ixr').first()).toBeVisible();
      await expect(boards.nth(1).locator('.card:not(.back)').first()).toHaveCSS('background-image', /viper\.svg/);
      await page.locator('.arwclose').tap();
    }
  }
  expect(await page.evaluate(() => tornCard('8H', false, null, 0, 'shark', 'left', 'p1')
    .querySelector('.card').dataset.ccDeck)).toBe('viper');
});

test('concurrent avatars share a download but keep independent geometry and animation', async ({page}) => {
  const requests = [];
  page.on('request', req => {
    if (req.url().endsWith('/fox.glb')) requests.push(req.url());
  });
  await page.goto('/avatars3d/studio.js');
  const result = await page.evaluate(async () => {
    const {character} = await import('/avatars3d/studio.js');
    const [a,b] = await Promise.all([character('fox'), character('fox')]);
    const mesh = rig => rig.scene.getObjectByProperty('isMesh', true).geometry.attributes.position;
    const before = mesh(b).getX(0);
    mesh(a).setX(0, 77);
    const c = await character('fox');
    return [mesh(b).getX(0) === before, mesh(c).getX(0) === before,
      a.animations[0].tracks[0].values.buffer !== b.animations[0].tracks[0].values.buffer];
  });
  expect(result).toEqual([true, true, true]);
  expect(requests).toHaveLength(1);
});

test('a truncated compressed model falls back to the original GLB', async ({page}) => {
  const requests = [];
  await page.route('**/packed/**/models/vault/treasure.glb', r => r.fulfill({body:'broken'}));
  page.on('request', req => {
    if (req.url().endsWith('/treasure.glb')) requests.push(new URL(req.url()).pathname);
  });
  await page.goto('/avatars3d/studio.js');
  expect(await page.evaluate(async () => {
    const T = await import('/vendor/three-0.170.0.module.min.js');
    const {loadGLB} = await import('/avatars3d/glb-loader.js');
    return (await loadGLB(T, '/models/vault/treasure.glb')).scene.children.length;
  })).toBeGreaterThan(0);
  expect(requests).toEqual([expect.stringMatching(/^\/packed\//), '/models/vault/treasure.glb']);
});
