const {test,expect}=require('@playwright/test');
const sim=require('../../public/vault/simulation');
const fixture=require('../../public/vault-prototype/match.json');

test('Skybound practice completes a five-minute game with three bots',()=>{
  const room=structuredClone(fixture);
  expect(room.end-room.start).toBe(300000);
  expect(room.players.filter(p=>p.bot)).toHaveLength(3);
  for(let t=room.start;t<=room.end;t+=100)sim.advance(room,{},t);
  expect(room.phase).toBe('results');
  expect(room.players.every(p=>Number.isFinite(p.score))).toBe(true);
});

test('first-person prototype uses Unity hands and leaves live seats alone',async({browser,baseURL},info)=>{
  const page=await browser.newPage({baseURL,viewport:{width:844,height:386},hasTouch:true,isMobile:true});
  const errors=[],posts=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/api/vault'))posts.push(r.url())});
  try{
    await page.goto('/?games=1');
    await expect(page.locator('.vault-card')).toHaveAttribute('href','/vault.html');
    await page.evaluate(()=>{localStorage.setItem('vr-seat','{"code":"KEEP"}');localStorage.setItem('vr-view','chase')});
    await page.locator('.trial-card').click();
    await page.getByRole('button',{name:'Start practice'}).click();
    await expect(page.locator('#arms')).toHaveAttribute('data-render',/^[1-8]$/,{timeout:45000});
    await expect(page.locator('#sky')).toHaveAttribute('data-ready','yes');
    await expect(page.locator('#range')).toHaveText('9 m');
    for(const id of ['stick','punch','jump','slide','radar'])await expect(page.locator('#'+id)).toBeVisible();
    await page.screenshot({path:info.outputPath('first-person.png')});
    await page.locator('#jump').tap();
    await page.locator('#punch').tap();
    await page.locator('#menu').tap();
    await page.locator('#cameraMode').tap();
    await expect(page.locator('#arms')).toHaveCSS('opacity','0');
    expect(await page.evaluate(()=>[localStorage.getItem('vr-seat'),localStorage.getItem('vr-view')])).toEqual(['{"code":"KEEP"}','chase']);
    expect(posts).toEqual([]);
    expect(errors).toEqual([]);
  }finally{await page.close()}
});
