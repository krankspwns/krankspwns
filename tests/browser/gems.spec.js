const { narrowLayout } = require('./narrow-layout');
const { test, expect } = require('@playwright/test');
const { catalog } = require('../../lib/gems');
const C = require('../../lib/catalog');

test.use({ launchOptions: {
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader'],
} });

test('Immortal uses Royals with confirmation and keeps the selection in the account shop', async ({ page }, info) => {
  const account = { id: 'member', ...C.emptyWallet(25), gems: 500, eq: { av:'fox' } };
  const calls = [];
  await page.route('https://**', r => r.abort());
  await page.route('**/api/platform', async route => {
    const body = route.request().postDataJSON();
    if (body) {
      calls.push(body.action);
      if (body.action === 'gemBuy') {
        account.gems -= C.royalCost(body.kind,body.key);
        (account.owned[body.kind] ||= []).push(body.key);
      }
      if (body.action === 'equip') account.eq[body.kind] = body.key;
    }
    await route.fulfill({json: {config:{enabled:false}, gems:{...catalog(), enabled:false}, account, catalog:C.PRICES}});
  });
  await narrowLayout(page); await page.setViewportSize({width:390,height:844});
  await page.goto('/reckoning.html');
  await page.locator('.namerow .avbadge').click();
  await page.locator('.pf-gem-link').click();
  const panel = page.locator('.pf-gem-view');
  await expect(panel.locator('.pf-gem-tabs button')).toHaveText(['Legendary', 'Immortal']);
  await expect(panel.locator('.pf-gem-wallet')).toContainText('S$1 = 100 Royals');
  await expect(panel.locator('.pf-packs button:enabled')).toHaveCount(0);
  await expect(panel.locator('[data-cc-deck]')).toHaveCount(3);
  await page.locator('.pf-gems .pf-box').screenshot({path:info.outputPath('decks.png')});
  const item = panel.locator('.pf-immortal').filter({hasText:'Seraph'});
  await item.getByRole('button').click();
  const review = panel.locator('dialog[open]');
  await expect(review).toContainText('Balance after purchase · 400 Royals');
  await page.screenshot({path:info.outputPath('review.png')});
  await page.keyboard.press('Escape');
  await expect(review).toHaveCount(0);
  await expect(item.getByRole('button')).toBeFocused();
  await item.getByRole('button').click();
  await review.getByRole('button',{name:'Cancel'}).click();
  await expect(review).toHaveCount(0);
  await item.getByRole('button').click();
  expect(calls).toEqual([]);
  await panel.getByRole('button',{name:/Confirm/}).click();
  await expect(panel.locator('.pf-gem-wallet')).toContainText('400 Royals');
  await item.getByRole('button',{name:'Use'}).click();
  await expect(item.getByRole('button',{name:'In use'})).toBeDisabled();
  expect(calls).toEqual(['gemBuy','equip']);
  expect(account.eq.deck).toBe('seraph');
  expect(account.pts).toBe(25);
  await panel.getByRole('button',{name:'Tables'}).click();
  await expect(panel.locator('[data-cc-table]')).toHaveCount(3);
  await page.locator('.pf-gems .pf-box').screenshot({path:info.outputPath('tables.png')});
  for (const category of ['Avatars','Borders','Gear']) {
    await panel.getByRole('button',{name:category,exact:true}).click();
    await expect(panel.locator('.pf-immortal')).toHaveCount(category === 'Avatars' ? 8 : 3);
    if (category === 'Avatars') for (const id of ['chronarch','oni','lotus','mermaid','moongoddess']) {
      const card = panel.locator(`[data-regalia=${id}]`);
      await expect(card.getByRole('button',{name:/400/})).toBeEnabled();
      await expect(card.locator('image').first()).toHaveAttribute('href','/avatars/chibi/'+id+'.webp');
    }
    await page.locator('.pf-gems .pf-box').screenshot({path:info.outputPath(category+'.png')});
  }
  for (const id of ['suncrest','aureole','tidehorns']) {
    const card = panel.locator(`[data-regalia=${id}]`);
    await expect(card.locator('image')).toHaveAttribute('href','/avatars/chibi/fox-'+id+'.webp');
    await card.getByRole('button',{name:/100/}).click();
    await expect(review.locator('canvas')).toBeVisible();
    await page.screenshot({path:info.outputPath(id+'.png')});
    await review.getByRole('button',{name:'Cancel'}).click();
  }
  expect(calls).toEqual(['gemBuy','equip']);
  await panel.getByRole('button',{name:'Legendary'}).click();
  for (const category of ['Gear','Borders']) {
    await panel.getByRole('button',{name:category,exact:true}).click();
    await expect(panel.locator('.pf-immortal')).toHaveCount(3);
    await expect(panel.getByRole('button',{name:'50 Royals',exact:true})).toHaveCount(3);
    await page.locator('.pf-gems .pf-box').screenshot({path:info.outputPath('Legendary'+category+'.png')});
  }
  await panel.getByRole('button',{name:'Avatars'}).click();
  await expect(panel.locator('.pf-immortal')).toHaveCount(11);
  const warrior = panel.locator('[data-regalia=samurai]');
  await warrior.getByRole('button',{name:/200/}).click();
  await panel.getByRole('button',{name:/Confirm/}).click();
  await warrior.getByRole('button',{name:'Use',exact:true}).click();
  await expect(warrior.getByRole('button',{name:'In use'})).toBeDisabled();
  expect(account.eq.av).toBe('samurai');
  expect(account.gems).toBe(200);
  expect(account.pts).toBe(25);
  for (const [width,height] of [[320,640],[844,390]]) {
    await page.setViewportSize({width,height});
    expect(await panel.evaluate(n=>n.scrollWidth <= n.clientWidth + 1)).toBe(true);
    await panel.getByRole('button',{name:'Gear',exact:true}).click();
    await panel.locator('[data-regalia=laurel]').getByRole('button',{name:/50/}).click();
    await expect(review).toContainText('Balance after purchase · 150 Royals');
    await expect(review.getByRole('button',{name:'Confirm'})).toBeInViewport();
    await page.screenshot({path:info.outputPath('review-'+width+'.png')});
    await review.getByRole('button',{name:'Cancel'}).click();
  }
});

test('a guest can browse Immortal from the room shop without paying', async ({page}) => {
  await page.route('https://**', r => r.abort());
  await page.goto('/reckoning.html');
  await page.getByRole('button',{name:'Create a new room'}).click();
  await page.fill('#player-name','Guest'); await page.locator('.rd-setup .rd-open').click();
  await page.locator('#shopBtn').click();
  await expect(page.locator('.shopbox .pf-gem-link')).toBeVisible();
  const samurai = page.locator('.shopitem').filter({hasText:'Samurai'}).locator('.pf-royal-buy');
  await expect(samurai).toHaveAccessibleName('200 Royals');
  await samurai.click();
  await expect(page.locator('[data-regalia=samurai] [aria-pressed=true]')).toBeVisible();
  await page.locator('.pf-gem-view').getByRole('button',{name:'Immortal'}).click();
  await page.locator('[data-regalia=sunfox] button').last().click();
  await expect(page.locator('dialog[open]').getByRole('button',{name:'Sign in'})).toBeVisible();
  await expect(page.locator('.pf-packs button:enabled')).toHaveCount(0);
});

test('checkout return confirms with the server and clears the reference from the address', async ({page}) => {
  const account = { id:'member', ...C.emptyWallet(), gems:0 };
  let confirmations = 0;
  await page.route('https://**', r => r.abort());
  await page.route('**/api/platform', async route => {
    const body = route.request().postDataJSON();
    if (body?.action === 'gemConfirm') {
      expect(body.session).toBe('cs_test_example');
      confirmations++;
      account.gems = 100;
    }
    await route.fulfill({json:{config:{enabled:false}, gems:{...catalog(),enabled:true,test:true}, account, catalog:C.PRICES}});
  });
  await page.goto('/reckoning.html#gems=cs_test_example');
  await expect(page.locator('.pf-gem-status')).toContainText('Payment confirmed');
  await expect(page.locator('.pf-gem-wallet b')).toContainText('100 Royals');
  expect(new URL(page.url()).hash).toBe('');
  await page.goto('/reckoning.html#gems=cancel');
  await page.reload();
  await expect(page.locator('.pf-gem-status')).toContainText('Checkout cancelled');
  expect(confirmations).toBe(1);
});

test('Midnight shop pages and top up fit a small landscape phone', async ({ page }) => {
  const account = { id:'member', ...C.emptyWallet(25), gems:500, eq:{av:'fox'} };
  await page.route('https://**', route => route.abort());
  await page.route('**/api/platform', route => route.fulfill({json:{
    config:{enabled:false}, gems:{...catalog(),enabled:false}, account, catalog:C.PRICES,
  }}));
  await page.setViewportSize({width:568,height:320});
  await page.goto('/?games=1');
  await page.waitForFunction(() => window.Platform?.account());
  await page.evaluate(() => Platform.openShop(false,'av'));
  const pager = page.locator('.pf-pages');
  for (const selector of ['.pf-grid','.pf-immortals']) {
    const grid = page.locator(selector);
    await pager.getByRole('button',{name:'Next page'}).click();
    await expect(pager.locator('[aria-current]')).toHaveText('2');
    expect(await grid.evaluate(g => g.scrollTop)).toBeGreaterThan(0);
    const box = await grid.boundingBox(), controls = await pager.boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(controls.y);
    expect(controls.y + controls.height).toBeLessThanOrEqual(320);
    if (selector === '.pf-grid') await page.locator('.pf-gem-link').click();
  }
  await page.locator('.pf-top-up').click();
  await expect(page.locator('.pf-packs')).toBeVisible();
  await expect(pager).toBeHidden();
  await page.locator('.pf-top-up').click();
  await expect(pager.locator('[aria-current]')).toHaveText('2');
  await expect(page.locator('.pf-packs')).toBeHidden();
});
