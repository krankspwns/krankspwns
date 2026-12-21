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

test('battle gestures follow the cast and hit, then the Hall of Fame reuses the equipped figures', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.route('https://**', route => route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = null; ui.table = true; ui.calm = false; SND.setMode(0);
    document.body.classList.remove('calm', 'autocalm');
    const entries = ['fox', 'frog', 'lion', 'panda'].map((avatar, i) => ({
      id: 'p' + i, name: 'Player ' + i, avatar, acc: i ? '' : 'headphones',
      cards: i ? ['2D', '5H', '8C'] : ['QS', 'KS', 'AS'], hand: i ? 'none' : 'royal',
    }));
    const res = { row: 3, entries, penalty: 5, losers: ['p3'] };
    st = { code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, currentRow: 3, rowResults: [res],
      players: entries.map(e => ({ ...e, ready: true,
        board: ['3H','3D','4D','4C', ...e.cards].map(c => ({ c, up: true })) })) };
    ATK_STYLES.fill('fist'); stageRow = 3; atkHeld.add('p3'); app.dataset.screen = 'stage';
    render = () => app.replaceChildren(stagePanel(st.players));
    render();
  });
  await expect(page.locator('.arfigure.standing')).toHaveCount(4);
  const poses = await page.evaluate(async () => {
    const result = [];
    const observer = new MutationObserver(records => {
      for (const { target } of records) result.push(target.dataset.model + ':' + target.dataset.pose);
    });
    observer.observe(app, { subtree: true, attributes: true, attributeFilter: ['data-pose'] });
    await runShowdown(st.rowResults[0]);
    observer.disconnect();
    return result;
  });
  expect(poses).toEqual(expect.arrayContaining(['fox:charge', 'fox:cast', 'panda:fear', 'panda:hurt']));
  await expect(page.locator('.projected')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    st.winners = ['p0']; st.latePen = { p1: 1, p2: 2 };
    render = () => app.replaceChildren(hallPanel());
    render();
  });
  await expect(page.locator('.podium .standing')).toHaveCount(3);
  await expect(page.locator('.pd1 .standing[data-pose=winner][data-acc=headphones]')).toBeVisible();
  await expect(page.locator('.hrow .standing[data-model=panda]')).toBeVisible();
  const winner = page.locator('.pd1 .standing canvas');
  await expect.poll(() => winner.evaluate(c => c.getAnimations()[0]?.currentTime || 0)).toBeGreaterThan(1250);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => winner.evaluate(c => c.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => winner.evaluate(c => c.getAnimations().length)).toBe(1);
});

test('tear origins follow the rendered eyes through a head turn on every rig', async ({ page }) => {
  await page.route('https://**', route => route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(async () => {
    const { mount } = await import('/avatars3d/battle.js');
    const { avatars } = await (await fetch('/models/avatars/manifest.json')).json();
    const arena = document.createElement('div');
    document.body.replaceChildren(arena);
    for (const { id } of avatars) {
      const seat = document.createElement('div'), slot = document.createElement('div');
      seat.dataset.pid = slot.dataset.model = id;
      slot.className = 'arfigure';
      slot.dataset.yaw = '-0.3';
      seat.append(slot);
      arena.append(seat);
    }
    mount(arena);
  });
  const missing = () => page.locator('.arfigure').evaluateAll(slots => slots.filter(slot => {
    const eyes = slot.querySelector('canvas')?.tearOrigins;
    if (eyes?.length !== 2 || !eyes.every(p => Math.abs(p.x) < .35 && p.y < -.25 && p.y > -.85)) return true;
    const center = (eyes[0].x + eyes[1].x) / 2;
    // An asymmetric weapon can shift the figure's center away from its face.
    return Math.abs(eyes[0].x - eyes[1].x) < .06 ||
      (slot.dataset.start !== undefined && center <= Number(slot.dataset.start) + .025);
  }).map(slot => slot.dataset.model));
  await expect.poll(missing, { timeout: 30000 }).toEqual([]);
  await page.evaluate(async () => {
    const { mount } = await import('/avatars3d/battle.js');
    for (const slot of document.querySelectorAll('.arfigure')) {
      const turned = slot.cloneNode(false);
      const [a, b] = slot.querySelector('canvas').tearOrigins;
      turned.dataset.start = String((a.x + b.x) / 2);
      turned.dataset.yaw = '0.3';
      slot.replaceWith(turned);
    }
    mount(document.querySelector('.arfigure').parentElement.parentElement);
  });
  await expect.poll(missing, { timeout: 30000 }).toEqual([]);
});
