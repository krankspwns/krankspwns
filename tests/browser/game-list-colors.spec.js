const {test,expect}=require('@playwright/test');
for(const width of [320,390,1100])test('J1 public game list and filters, '+width,async({page},info)=>{
  await page.setViewportSize({width,height:900});await page.goto('/?games=1');
  await expect(page.locator('body')).toHaveCSS('background-image',/rgb\(18, 36, 71\)/);
  const titles=page.locator('.game-card:visible h2');
  await expect(titles).toHaveText(['Crown Clash','Last Train','Vault Rush','Vault Rush (Prototype)']);
  await expect(page.locator('.game-card').first()).toHaveCSS('background-color','rgb(255, 255, 255)');
  await expect(page.locator('.game-facts').first()).toHaveCSS('color','rgb(69, 89, 120)');
  await expect(page.locator('[data-filter=all]')).toHaveCSS('background-color','rgb(86, 234, 211)');
  await page.screenshot({path:info.outputPath('picker.png')});
  for(const [category,game] of [['cards','Crown Clash'],['social','Last Train'],['action','Vault Rush']]){
    await page.locator('[data-filter='+category+']').click();
    await expect(titles).toHaveText(category==='action'?[game,'Vault Rush (Prototype)']:[game]);
  }
  await page.locator('[data-filter=all]').click();
  await expect(titles).toHaveCount(4);
});

test('owner catalog follows account changes and guests cannot resume a private table',async({page})=>{
  let gm=false;
  await page.route('**/api/platform',async route=>{
    if(route.request().method()!=='GET')return route.continue();
    const response=await route.fetch(),data=await response.json();
    data.config.privateGames=['bridge','hot-joker','grand-heist','grand-con'];
    data.account=gm?{...require('../../lib/catalog').emptyWallet(100),id:'owner',gameMaster:true,nick:'Owner'}:null;
    await route.fulfill({response,json:data});
  });
  await page.addInitScript(()=>localStorage.setItem('br-seat',JSON.stringify({tok:'old'})));
  await page.goto('/');
  await page.waitForFunction(()=>Platform.accountReady());
  await expect(page.locator('.game-card')).toHaveCount(4);
  await page.goto('/bridge.html');
  await expect(page).toHaveURL(/\?games=1/);
  await page.waitForFunction(()=>window.Platform?.accountReady());
  gm=true;
  await page.evaluate(()=>Platform.refreshAccount());
  await expect(page.locator('.game-card')).toHaveCount(8);
  gm=false;
  await page.evaluate(()=>Platform.refreshAccount());
  await expect(page.locator('.game-card')).toHaveCount(4);
});
