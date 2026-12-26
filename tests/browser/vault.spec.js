const {test,expect}=require('@playwright/test');
test.use({launchOptions:require('./last-train-webgl')});

test('Vault Rush landscape gate, shared team lobby and 3D run', async({page,request},info)=>{
  test.setTimeout(110000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/vault.html');
  await expect(page.locator('#rotate-game')).toBeVisible();
  await page.setViewportSize({width:852,height:393});
  await expect(page.locator('#rotate-game')).toBeHidden();
  await expect(page.locator('#labels [data-loaded=yes]')).toHaveCount(1);
  const shot=async name=>page.screenshot({path:info.outputPath(name+'.png')});
  await shot('entry');
  await page.locator('#name').fill('Sky');
  await page.locator('#create').click();
  await expect(page.locator('#mode')).toBeDisabled();
  await expect(page.locator('#mode')).toHaveText('Solo run');
  await shot('solo');
  const code=await page.locator('#roomCode').innerText();
  const post=async data=>(await request.post('/api/vault',{data:{code,...data}})).json();
  const guest=await post({action:'join',name:'Riley'});
  const seat={pid:guest.meId,tok:guest.tok};
  await expect(page.locator('#mode')).toBeEnabled();
  await page.locator('#mode').click();
  await expect(page.locator('#mode')).toContainText('Teams');
  await expect(page.locator('#labels [data-loaded=yes]')).toHaveCount(2);
  await shot('team');
  await page.locator('#start').click();
  await expect(page.locator('#stats')).toContainText('Jade');
  const r=await post({...seat,action:'state'});
  expect(r.team).toBe(true);
  await page.waitForTimeout(3200);
  await shot('run');
  await page.keyboard.down('s');
  await expect.poll(async()=>(await post({...seat,action:'state'})).players[0].z).toBeGreaterThan(4);
  await page.keyboard.up('s');
  await page.locator('#jump').click();
  await page.locator('#punch').click();
  await expect.poll(async()=>(await post({...seat,action:'state'})).players[0].swing).toBeTruthy();
  await shot('bridge');
  expect(errors).toEqual([]);
});

test('Vault selection wakes the server before room creation and the lobby tracks readiness',async({page},info)=>{
  await page.setViewportSize({width:780,height:360});
  let probes=0;
  await page.route('**/api/vault?health=1',route=>{
    probes++;
    return route.fulfill({json:probes===1?{authenticated:false,status:'timeout'}:{authenticated:true,protocol:1}});
  });
  await page.goto('/?games=1');
  expect(probes).toBe(0);
  await page.locator('.vault-card').click();
  await expect.poll(()=>probes).toBe(1);
  await page.locator('#name').fill('River');
  await page.locator('#create').click();
  const badge=page.locator('#serverStatus');
  await expect(badge).toHaveText('Waking server');
  await expect(page.locator('#start')).toBeEnabled();
  await expect(badge).toHaveText('Server ready',{timeout:15000});
  await page.locator('#add').click();
  await expect(page.locator('#mode')).toBeEnabled();
  await expect(badge).toHaveText('Server ready');
  expect(probes).toBe(2);
  await page.screenshot({path:info.outputPath('ready.png')});
  await page.locator('#start').click();
  await expect(badge).toBeHidden();
});

test('a second finger jumps while the joystick remains held',async({page,browserName},info)=>{
  test.skip(browserName!=='chromium','Uses Chromium multi-touch emulation');
  await page.setViewportSize({width:740,height:320});
  const client=await page.context().newCDPSession(page);
  await client.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:3});
  const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
  await page.goto('/vault.html');
  await page.locator('#name').fill('Sky');
  await page.locator('#create').click();
  await page.locator('#start').click();
  await expect(page.locator('#stats')).toContainText('Bag');
  await page.waitForTimeout(3100);
  const stick=await page.locator('#stick').boundingBox(),jump=await page.locator('#jump').boundingBox();
  const left={id:1,x:stick.x+stick.width/2,y:stick.y+stick.height*.18};
  const right={id:2,x:jump.x+jump.width/2,y:jump.y+jump.height/2};
  const moves=[];
  page.on('request',req=>{
    if(req.url().endsWith('/api/vault')){
      const input=req.postDataJSON()?.input;
      if(input)moves.push(input);
    }
  });
  await touch('touchStart',left);
  await touch('touchStart',left,right);
  await touch('touchEnd',right);
  await expect.poll(()=>moves.some(m=>m.z<-.9&&m.actions?.some(a=>a.op==='jump'))).toBe(true);
  await expect.poll(()=>moves.length).toBeGreaterThan(2);
  expect(moves.at(-1).z).toBeLessThan(-.9);
  await touch('touchEnd');
  await expect.poll(()=>moves.at(-1)?.z).toBe(0);
  await page.screenshot({path:info.outputPath('touch.png')});
});

test('first person turns a held movement vector and chase view keeps the heading',async({page},info)=>{
  await page.setViewportSize({width:852,height:393});
  const errors=[],moves=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',req=>{
    if(req.url().endsWith('/api/vault')&&req.postDataJSON()?.input)moves.push(req.postDataJSON().input);
  });
  await page.goto('/vault.html');
  await page.locator('#name').fill('Sky');
  await page.locator('#create').click();
  await page.locator('#start').click();
  const button=page.locator('#cameraMode');
  await expect(button).toHaveText('1P');
  await expect(page.locator('#labels span:visible')).toHaveCount(0);
  await page.keyboard.down('w');
  await expect.poll(()=>moves.at(-1)?.z).toBe(-1);
  await page.mouse.move(320,190);
  await page.mouse.down();
  await page.mouse.move(546,190);
  await page.mouse.up();
  await expect.poll(()=>moves.at(-1)?.x).toBeGreaterThan(.99);
  await page.keyboard.up('w');
  await expect.poll(()=>moves.at(-1)?.x).toBe(0);
  await page.screenshot({path:info.outputPath('turned.png')});
  await button.click();
  await expect(button).toHaveText('3P');
  await page.keyboard.down('w');
  await expect.poll(()=>moves.at(-1)?.x).toBeGreaterThan(.99);
  await page.keyboard.up('w');
  await page.screenshot({path:info.outputPath('chase.png')});
  await page.keyboard.press('v');
  await expect(button).toHaveText('1P');
  expect(errors).toEqual([]);
});
