const { narrowLayout } = require('./narrow-layout');
const { test, expect } = require('@playwright/test');

test.describe('3-tier evolved attack animations', () => {
  test('attackTierOf classifies 1, 2, and 3+ tied strongest hands across all row types', async ({ page }) => {
    await page.goto('/reckoning.html');
    const tiers = await page.evaluate(() => {
      const r1Single = {
        row: 0, penalty: 2, losers: ['p3'],
        entries: [
          { id: 'p1', name: 'A', cards: ['AS'], val: 14 },
          { id: 'p2', name: 'B', cards: ['KH'], val: 13 },
          { id: 'p3', name: 'C', cards: ['4D'], val: 4 },
        ],
      };
      const r1Pair = {
        row: 0, penalty: 4, losers: ['p3'],
        entries: [
          { id: 'p1', name: 'A', cards: ['AS'], val: 14 },
          { id: 'p2', name: 'B', cards: ['AH'], val: 14 },
          { id: 'p3', name: 'C', cards: ['4D'], val: 4 },
        ],
      };
      const r1Triple = {
        row: 0, penalty: 8, losers: ['p4'],
        entries: [
          { id: 'p1', name: 'A', cards: ['AS'], val: 14 },
          { id: 'p2', name: 'B', cards: ['AH'], val: 14 },
          { id: 'p3', name: 'C', cards: ['AD'], val: 14 },
          { id: 'p4', name: 'D', cards: ['5C'], val: 5 },
        ],
      };
      const r2Quad = {
        row: 1, penalty: 16, losers: ['p5'],
        entries: [
          { id: 'p1', name: 'A', cards: ['2S'], val: 2 },
          { id: 'p2', name: 'B', cards: ['2H'], val: 2 },
          { id: 'p3', name: 'C', cards: ['2D'], val: 2 },
          { id: 'p4', name: 'D', cards: ['2C'], val: 2 },
          { id: 'p5', name: 'E', cards: ['KS'], val: 13 },
        ],
      };
      const r4Triple = {
        row: 3, penalty: 9, losers: ['p4'],
        entries: [
          { id: 'p1', name: 'A', cards: ['QS', 'KS', 'AS'], hand: 'royal' },
          { id: 'p2', name: 'B', cards: ['QH', 'KH', 'AH'], hand: 'royal' },
          { id: 'p3', name: 'C', cards: ['QD', 'KD', 'AD'], hand: 'royal' },
          { id: 'p4', name: 'D', cards: ['2C', '5D', '8S'], hand: 'none' },
        ],
      };
      return {
        r1Single: attackTierOf(r1Single),
        r1Pair: attackTierOf(r1Pair),
        r1Triple: attackTierOf(r1Triple),
        r2Quad: attackTierOf(r2Quad),
        r4Triple: attackTierOf(r4Triple),
      };
    });
    expect(tiers).toEqual({ r1Single: 1, r1Pair: 2, r1Triple: 3, r2Quad: 3, r4Triple: 3 });
  });

  for (const [style, champsCount, expectedTier] of [
    ['dragon', 2, 2],
    ['dragon', 3, 3],
    ['blackhole', 2, 2],
    ['ufo', 3, 3],
    ['cannon', 2, 2],
    ['fist', 3, 3],
    ['katana', 2, 2],
    ['kitsune', 3, 3],
    ['wolf', 2, 2],
    ['cards', 3, 3],
    ['kraken', 2, 2],
    ['swords', 3, 3],
  ]) {
    test(`${style} Tier ${expectedTier} (${champsCount} tied champions) fuses, displays evolution badge, and cleans up`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await narrowLayout(page); await page.setViewportSize({ width: 390, height: 760 });
      await page.goto('/reckoning.html');
      await page.evaluate(({ style, champsCount }) => {
        clearTimeout(timer); rtClose(); session = null; render = () => {};
        ui.calm = false; SND.setMode(0); document.body.classList.remove('calm', 'autocalm');
        const entries = [];
        for (let i = 0; i < champsCount; i++) {
          entries.push({ id: 'w' + i, name: 'Champ' + (i + 1), cards: ['AS'], val: 14 });
        }
        entries.push({ id: 'loser', name: 'Target', cards: ['3C'], val: 3 });
        st = {
          code: 'TIER', round: 1, phase: 'dealt', meId: 'w0', settings: {}, rowResults: [],
          players: entries.map((e) => ({ ...e, ready: true, avatar: 'fox', board: [{ c: e.cards[0], up: true }] })),
        };
        ATK_STYLES.fill(style);
        const grid = el('div', { class: 'tiles', style: 'grid-template-columns:repeat(2,1fr);gap:14px;padding:18px' },
          ...entries.map((e) => el('article', { class: 'tile', 'data-pid': e.id, style: 'height:120px;position:relative' },
            el('div', { class: 'tcards' }, ...e.cards.map((c) => cardEl(c))),
            el('span', { class: 'tstat pend' }))));
        app.replaceChildren(el('section', { class: 'stage' }, grid));
        atkHeld.clear(); atkHeld.add('loser');
        window.__tierDone = false;
        window.__sawFuse = false;
        window.__maxCombos = 0;
        window.__fusedAvatars = 0;
        const obs = new MutationObserver(() => {
          const pCount = document.querySelectorAll('.atkf-p').length;
          if (pCount > window.__maxCombos) window.__maxCombos = pCount;
          const fb = document.querySelector('.atkfuse');
          if (fb) {
            window.__sawFuse = true;
            window.__fusedAvatars = fb.querySelectorAll('.atkfuse-av').length;
          }
        });
        obs.observe(document.body, { childList: true, subtree: true });
        runShowdown({ row: 0, penalty: 4, losers: ['loser'], entries }).then(() => {
          obs.disconnect();
          window.__tierDone = true;
        });
      }, { style, champsCount });

      await page.waitForSelector(`.atkfx[data-tier="${expectedTier}"][data-style="${style}"]`, { timeout: 5000 });
      await page.waitForFunction(() => window.__sawFuse, { timeout: 6000 });
      const comboInfo = await page.evaluate(() => ({ maxCombos: window.__maxCombos, fusedAvatars: window.__fusedAvatars }));
      expect(comboInfo.maxCombos).toBe(Math.min(champsCount, 4));
      expect(comboInfo.fusedAvatars).toBe(Math.min(champsCount, 4));
      // Click Skip after fusion crest appears so the test suite stays crisp while still exercising full fusion + evolved strike
      await page.locator('.atkskip').click();
      await page.waitForFunction(() => window.__tierDone, { timeout: 10000 });
      await expect(page.locator('.tile[data-pid="loser"].lose')).toHaveCount(1);
      await expect(page.locator('.atkfx')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});
