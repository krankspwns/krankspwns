const {test,expect}=require('@playwright/test');
const {randomUUID}=require('node:crypto');
const {call}=require('../helpers');
const kv=require('../../lib/kv'),P=require('../../lib/platform'),C=require('../../lib/catalog');
const api=require('../../api/platform'),train=require('../../api/last-train');
for(const crown of [false,true]) test((crown?'Crown Clash':'Last Train')+' friends can connect, invite from a lobby and join',async({browser,baseURL},info)=>{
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
    const code=page.locator('.pf-friend-code b');
    await expect(code).toHaveText(/^[0-9A-F]{5}-[0-9A-F]{5}$/);
    return {page,click,cookie,code:await code.innerText()};
  };
  const a=await open('Sky','fox'),b=await open('Riley','koala');
  try{
    await a.page.getByLabel('Friend code',{exact:true}).fill(b.code);
    await a.click('Add friend');
    await expect(a.page.locator('.pf-friend-status')).toHaveText('Request sent');
    await b.click('Refresh');
    await b.click('Accept');
    await expect(b.page.locator('.pf-friend-status')).toHaveText('Friend added');
    const {j}=await call(game,{action:'create',name:'Sky',requestId:randomUUID()},{},{cookie:a.cookie});
    await a.page.evaluate(([key,s])=>localStorage.setItem(key,JSON.stringify(s)),[crown?'sct':'lt-seat',{code:j.code,pid:j.meId,tok:j.tok}]);
    await a.page.goto(path);
    await a.page.locator(crown?'.invwrap>button':'[data-focus=invite]').click();
    await a.page.getByRole('menuitem',{name:'Invite friends'}).click();
    await a.page.locator('.pf-friends').getByRole('button',{name:'Invite',exact:true}).click();
    await expect(a.page.locator('.pf-friend-status')).toContainText('Invite sent');
    await b.click('Refresh');
    await expect(b.page.locator('.pf-friends')).toContainText(j.code);
    await b.page.screenshot({path:info.outputPath('invite.png')});
    await b.click('Open');
    await expect(b.page).toHaveURL(new RegExp(path+'[?]room='+j.code));
    if(crown) await b.page.locator('.joincard.invited button.big').click();
    else {
      await expect(b.page.locator('#lt-code')).toHaveValue(j.code);
      await b.click('Join Room');
    }
    await expect(b.page.locator(crown?'.bigcode':'.room-code').first()).toHaveText(j.code);
  }finally{await a.page.close();await b.page.close();}
});
