const { test, expect } = require('@playwright/test');

for (const style of ['katana', 'ice']) {
  test(`${style} in landscape draws the weapon and resolves the hand cleanly`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/reckoning.html');
    const result = await page.evaluate(async style => {
      clearTimeout(timer); rtClose(); session = null; render = () => {};
      ui.calm = false; ui.table = true; SND.setMode(0);
      document.body.classList.remove('calm', 'autocalm');
      const entries = ['AS', 'KS', '2D', '2H'].map((card, i) => ({
        id: 'p' + i, name: ['Jamie', 'Alex', 'Jess', 'Gabe'][i], cards: [card], val: [14, 13, 2, 2][i],
      }));
      const res = { row: 0, entries, penalty: 2, losers: ['p2', 'p3'] };
      st = {
        code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, currentRow: 0, rowResults: [res],
        players: entries.map(e => ({ ...e, ready: true, avatar: 'fox', board: [{ c: e.cards[0], up: true }] })),
      };
      ATK_STYLES.fill(style); stageRow = 0; app.dataset.screen = 'stage';
      res.losers.forEach(id => atkHeld.add(id));
      app.replaceChildren(stagePanel(st.players));

      // Count successful draws. The canvas loop isolates failed painters from the rest of the battle.
      const draws = {};
      for (const key of ['katana', 'swing', 'cut', 'ice', 'glacier', 'shatter']) {
        const draw = BattleArt[key];
        draws[key] = 0;
        BattleArt[key] = (...args) => {
          const value = draw(...args);
          draws[key]++;
          return value;
        };
      }
      let split = false;
      const obs = new MutationObserver(() => {
        if (!split && document.querySelectorAll('.tcards[aria-hidden="true"]').length === 2) {
          split = true;
          // Skip halfway through the slice, while a second hand is still queued.
          document.querySelector('.atkskip').click();
        }
      });
      obs.observe(app, { childList: true, subtree: true });
      await runShowdown(res);
      obs.disconnect();
      return { draws, split, held: atkHeld.size };
    }, style);
    if (style === 'katana') {
      expect(result.draws.katana).toBeGreaterThan(1);
      expect(result.draws.swing).toBeGreaterThan(0);
      expect(result.draws.cut).toBeGreaterThan(0);
      expect(result.split).toBe(true);
    } else {
      expect(result.draws.ice).toBeGreaterThan(1);
      expect(result.draws.glacier).toBeGreaterThan(1);
      expect(result.draws.shatter).toBe(2);
    }
    expect(result.held).toBe(0);
    await expect(page.locator('.tile.lose')).toHaveCount(2);
    await expect(page.locator('.tile.lose .tcards:visible')).toHaveCount(2);
    await expect(page.locator('.atkfx, .tcards[aria-hidden="true"]')).toHaveCount(0);
  });
}

test('damage layers decode without painting on impact and cut cards separate without spinning', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/reckoning.html');
  const check = await page.evaluate(async () => {
    clearTimeout(timer); rtClose(); session = null;
    ui.calm = false; document.body.classList.remove('calm', 'autocalm');
    const results = [];
    for (const style of ATK_STYLES) {
      prepareDamage(style);
      const tex = ENDTEX[damageKind(style)];
      if (tex) await Promise.all(tex.images.map(image => image.decode()));
      const box = tornCard('3C', true, null, 0, style);
      app.replaceChildren(el('section', { class: 'stage' }, el('div', { class: 'tcards' }, box)));
      await Promise.resolve();
      if (tex?.mask && !box.querySelector('.endc')?.style.maskImage) throw Error('Missing mask for ' + style);
      const piece = box.querySelector('.ksp, .sp');
      if (piece) results.push([style, ...piece.getAnimations().map(a => a.animationName)]);
    }
    return results;
  });
  expect(check).toEqual([['ninja', 'card-split'], ['katana', 'card-split']]);
});
