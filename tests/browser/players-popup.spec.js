const { test, expect } = require('@playwright/test');
const options=require('./last-train-webgl');
test.use({launchOptions:options});
test('Last Train full roster, 3D profiles and host-only controls on landscape phones', async ({browser,baseURL},info)=>{
  const {call}=require('../helpers'), handler=require('../../api/last-train');
  const make=async(action,extra)=>(await call(handler,{action,requestId:crypto.randomUUID(),...extra})).j;
  const host=await make('create',{name:'Benny'});
  const guest=await make('join',{name:'Mika',code:host.code});
  for(const name of ['Theo','Jade','Sora','Kai','Pip','Luna','Ivy','Noah','Cleo','Jin'])await make('join',{name,code:host.code});
  const page=await browser.newPage({baseURL,userAgent:'GameRoomMobile/3',reducedMotion:'reduce',viewport:{width:844,height:390}});
  try {
    const seat=s=>page.evaluate(user=>localStorage.setItem('lt-seat',JSON.stringify(user)),{code:host.code,pid:s.meId,tok:s.tok});
    await page.goto('/last-train.html');
    await seat(host);
    await page.route('**/api/last-train**',async route=>{
      const req=route.request();
      const res=await call(handler,req.method()==='POST'?req.postDataJSON():null,Object.fromEntries(new URL(req.url()).searchParams),req.headers());
      await route.fulfill({status:res.s,json:res.j});
    });
    await page.goto('/last-train.html');
    await page.evaluate(()=>document.documentElement.style.cssText='--app-left:59px;--app-right:59px;--app-bottom:21px');
    const players=page.getByRole('button',{name:'Players',exact:true});
    const roster=page.locator('.manifest[open]');
    const profile=page.locator('.passenger-card[open]');
    const more=roster.getByRole('button',{name:'Manage Mika'});
    await players.click();
    await expect(roster.locator('.players-row')).toHaveCount(12);
    await expect(roster.locator('.roster-more')).toHaveCount(11);
    for(const width of [844,568]){
      if(width===568){
        await page.setViewportSize({width,height:320});
        await page.evaluate(()=>document.documentElement.style.cssText='');
      }
      await expect.poll(()=>roster.evaluate(d=>d.scrollHeight-d.clientHeight)).toBeLessThanOrEqual(1);
      await page.screenshot({path:info.outputPath('list'+width+'.png')});
      await roster.getByRole('button',{name:'View Mika'}).click();
      await expect(profile).toHaveClass(/ready/,{timeout:20000});
      await expect(profile.locator('canvas')).toBeVisible();
      await page.screenshot({path:info.outputPath('profile'+width+'.png')});
      await profile.locator('.roster-close').click();
      await more.click();
      await expect(page.locator('.passenger-actions')).toContainText('Mika');
      await page.screenshot({path:info.outputPath('manage'+width+'.png')});
      await page.locator('.show-profile').click();
      await expect(profile).toContainText('Mika');
      await profile.locator('.roster-close').click();
    }
    await more.click();
    await page.locator('.remove-person').click();
    await expect(page.locator('.kick-confirm')).toBeVisible();
    await seat(guest);
    await page.reload();
    await players.click();
    await expect(roster.locator('.players-row')).toHaveCount(12);
    await expect(roster.locator('.roster-more')).toHaveCount(0);
  }finally{await page.close()}
});
