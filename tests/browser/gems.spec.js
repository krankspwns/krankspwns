const { test, expect } = require('@playwright/test');
const { catalog } = require('../../lib/gems');
const C = require('../../lib/catalog');

test('Immortal uses Gems with confirmation and keeps the selection in the account shop', async ({ page }, info) => {
  const account = { id: 'member', ...C.emptyWallet(25), gems: 500, eq: { av:'fox' } };
  const calls = [];
  await page.route('https://**', r => r.abort());
  await page.route('**/api/platform', async route => {
    const body = route.request().postDataJSON();
    if (body) {
      calls.push(body.action);
      if (body.action === 'gemBuy') {
        account.gems -= catalog().prices[body.kind];
        (account.owned[body.kind] ||= []).push(body.key);
      }
      if (body.action === 'equip') account.eq[body.kind] = body.key;
    }
    await route.fulfill({json: {config:{enabled:false}, gems:{...catalog(), enabled:false}, account, catalog:C.PRICES}});
  });
  await page.setViewportSize({width:390,height:844});
  await page.goto('/reckoning.html');
  await page.locator('.namerow .avbadge').click();
  await page.locator('.pf-gem-link').click();
  const panel = page.locator('.pf-gem-view');
  await expect(panel.locator('.pf-gem-wallet')).toContainText('S$1 = 100 Gems');
  await expect(panel.locator('.pf-packs button:enabled')).toHaveCount(0);
  await expect(panel.locator('[data-cc-deck]')).toHaveCount(3);
  await page.locator('.pf-gems .pf-box').screenshot({path:info.outputPath('decks.png')});
  const item = panel.locator('.pf-immortal').filter({hasText:'Seraph'});
  await item.getByRole('button').click();
  expect(calls).toEqual([]);
  await panel.getByRole('button',{name:/Confirm/}).click();
  await expect(panel.locator('.pf-gem-wallet')).toContainText('400 Gems');
  await item.getByRole('button',{name:'Use'}).click();
  await expect(item.getByRole('button',{name:'In use'})).toBeDisabled();
  expect(calls).toEqual(['gemBuy','equip']);
  expect(account.eq.deck).toBe('seraph');
  expect(account.pts).toBe(25);
  await panel.getByRole('button',{name:'Tables'}).click();
  await expect(panel.locator('[data-cc-table]')).toHaveCount(3);
  await page.locator('.pf-gems .pf-box').screenshot({path:info.outputPath('tables.png')});
  for (const [width,height] of [[320,640],[844,390]]) {
    await page.setViewportSize({width,height});
    expect(await panel.evaluate(n=>n.scrollWidth <= n.clientWidth + 1)).toBe(true);
  }
});

test('a guest can browse Immortal from the room shop without paying', async ({page}) => {
  await page.route('https://**', r => r.abort());
  await page.goto('/reckoning.html');
  await page.fill('#player-name','Guest');
  await page.getByRole('button',{name:'Create a new room'}).click();
  await page.locator('#shopBtn').click();
  await page.locator('.shopbox .pf-gem-link').click();
  await expect(page.locator('.pf-gem-view').getByRole('button',{name:'Sign in'})).toBeVisible();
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
  await expect(page.locator('.pf-gem-wallet b')).toContainText('100 Gems');
  expect(new URL(page.url()).hash).toBe('');
  await page.goto('/reckoning.html#gems=cancel');
  await page.reload();
  await expect(page.locator('.pf-gem-status')).toContainText('Checkout cancelled');
  expect(confirmations).toBe(1);
});
