const {test,expect}=require('@playwright/test');
const {randomUUID}=require('node:crypto');
const {call}=require('../helpers');
const kv=require('../../lib/kv'),P=require('../../lib/platform'),C=require('../../lib/catalog');
const api=require('../../api/platform'),train=require('../../api/last-train');
for(const [crown,locked] of [[false,false],[true,false],[false,true],[true,true]]) test((locked?'Private ':'')+(crown?'Crown Clash':'Last Train')+' friends can connect, invite from a lobby and join',async({browser,baseURL},info)=>{
  test.setTimeout(90000);
  const game=crown?require('../../api/game'):train;
  const path=crown?'/reckoning.html':'/last-train.html';
  const open=async(nick,av)=>{
    const u={...C.emptyWallet(100),id:randomUUID(),nick,provider:'google'};
    u.eq.av=av;
    await kv.set('acct:'+u.id,u);
    const cookie='kp_session='+await P.createSession(u);
    const page=await browser.newPage({baseURL,viewport:{width:740,height:360}});
    await page.route('**/api/**', async route=>{
      const req=route.request(),url=new URL(req.url()),body=req.postDataJSON();
      const handler={'/api/platform':api,'/api/last-train':train,'/api/game':game}[url.pathname];
      if(!handler)return route.continue();
      const result=await call(handler,body,Object.fromEntries(url.searchParams),{...req.headers(),host:url.host,cookie});
      await route.fulfill({json:result.j,status:result.s});
    });
    page.setDefaultTimeout(15000);
    await page.goto('/');
    const click=label=>page.getByRole('button',{name:label,exact:true}).click();
    await click('Friends');
    await click('Add Friend +');
    const code=page.locator('.pf-friend-code b');
    await expect(code).toHaveText(/^[0-9A-F]{5}-[0-9A-F]{5}$/);
    return {page,click,cookie,code:await code.innerText()};
  };
  const a=await open('Sky','fox'),b=await open('Riley','koala');
  try{
    await b.click('Close Add Friend');
    await a.page.getByLabel('Friend code',{exact:true}).fill(b.code);
    await a.click('Add friend');
    await expect(a.page.locator('.pf-friend-status')).toHaveText('Request sent');
    await b.click('Refresh');
    await b.click('Requests');
    await expect(b.page.getByRole('button',{name:'Accept',exact:true})).toBeVisible();
    await b.page.screenshot({path:info.outputPath('request.png')});
    await b.click('Accept');
    await expect(b.page.locator('.pf-friend-status')).toHaveText('Friend added');
    const {j}=await call(game,{action:'create',name:'Sky',requestId:randomUUID(),...(locked?{privateRoom:true,password:'Rail88'}:{})},{},{cookie:a.cookie});
    await a.page.evaluate(([key,s])=>localStorage.setItem(key,JSON.stringify(s)),[crown?'sct':'lt-seat',{code:j.code,pid:j.meId,tok:j.tok}]);
    await a.page.goto(path);
    await a.page.locator(crown?'.invwrap>button':'.invite-seat').first().click();
    if (!crown) {
      const items=a.page.locator('.lt-invite-menu [role="menuitem"]');
      await expect(items).toHaveCount(4);
      await expect(items.locator('img,svg')).toHaveCount(4);
      await a.page.screenshot({path:info.outputPath('menu.png')});
      await a.page.context().grantPermissions(['clipboard-read','clipboard-write']);
      await a.page.bringToFront();
      await a.page.getByRole('menuitem',{name:'Copy Room Code'}).click();
      await expect.poll(()=>a.page.evaluate(()=>navigator.clipboard.readText())).toBe(j.code);
      await a.page.locator('.invite-seat').first().click();
    }
    await a.page.getByRole('menuitem',{name:'Invite friends'}).click();
    await a.page.locator('.pf-friends').getByRole('button',{name:'Invite',exact:true}).click();
    await expect(a.page.locator('.pf-friend-status')).toContainText('Invite sent');
    await b.click('Refresh');
    await b.click('Requests');
    await expect(b.page.locator('.pf-friends')).toContainText(j.code);
    await expect(b.page.getByRole('button',{name:'Reject',exact:true})).toBeVisible();
    await b.page.screenshot({path:info.outputPath('invite.png')});
    await b.click('Accept');
    // Crown Clash clears the invitation from its address as soon as it opens.
    await expect(b.page).toHaveURL(new RegExp(path+(crown?'(?:[?]room='+j.code+')?$':'[?]room='+j.code)));
    await expect(b.page.locator(crown?'.bigcode':'.room-code').first()).toHaveText(j.code);
    await expect(b.page.locator('.rd-password')).toHaveCount(0);
    await b.page.screenshot({path:info.outputPath('joined.png')});
    await expect.poll(async()=> (await call(api,{action:'friends',op:'count'},{},{cookie:b.cookie,'x-kp':'1'})).j.count).toBe(0);
  }finally{await a.page.close();await b.page.close();}
});
