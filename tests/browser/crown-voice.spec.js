const {test,expect}=require('@playwright/test');
const {randomUUID}=require('node:crypto');

test.use({launchOptions:{executablePath:process.env.CHROMIUM_PATH || undefined,
  args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}});
test('Crown Clash room voice connects across a deal, mutes and leaves',async({browser,request,baseURL},info)=>{
  const pages=[];
  async function enter(name,code) {
    const res=await request.post('/api/game',{data:{action:code?'join':'create',code,name,requestId:randomUUID()}});
    expect(res.ok()).toBeTruthy();
    const room=await res.json();
    const seat={code:room.code,pid:room.meId,tok:room.tok};
    const page=await browser.newPage({baseURL,viewport:{width:852,height:393}});
    pages.push(page);
    await page.context().grantPermissions(['microphone']);
    await page.addInitScript(s=>{
      localStorage.setItem('sct',JSON.stringify(s));
      const Peer=window.RTCPeerConnection;
      window.testPeers=[];
      window.RTCPeerConnection=class extends Peer {
        constructor(config){super(config);window.testPeers.push(this);}
      };
      const capture=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async constraints=>{
        const stream=await capture(constraints);
        window.testMic=stream.getAudioTracks()[0];
        return stream;
      };
    },seat);
    await page.goto('/reckoning.html');
    await page.locator('#chatFab').click();
    expect(await page.evaluate(()=>!!window.testMic)).toBe(false);
    if(!code) await page.screenshot({path:info.outputPath('join.png')});
    await page.getByRole('button',{name:'Join voice'}).click();
    await expect(page.locator('.cc-voice')).toHaveAttribute('data-mic','live');
    return {page,seat};
  }
  try {
    const a=await enter('Sky'),b=await enter('Riley',a.seat.code);
    for(const p of pages){
      await expect.poll(()=>p.evaluate(()=>testPeers.length)).toBe(1);
      // As in Last Train, run the media assertion where ICE routes are available.
      if(process.env.TRAIN_RTC){
        await expect(p.locator('.cc-voice button').first()).toHaveText('Mute',{timeout:30000});
        await expect.poll(()=>p.evaluate(()=>Array.from(document.querySelectorAll('audio')).some(n=>n.srcObject && !n.paused && n.currentTime>0))).toBe(true);
      }
    }
    await a.page.screenshot({path:info.outputPath('voice.png')});
    await a.page.locator('.cc-voice button').first().click();
    expect(await a.page.evaluate(()=>testMic.enabled)).toBe(false);
    await a.page.locator('.chatbox .gx').click();
    const deal=await request.post('/api/game',{data:{...a.seat,action:'deal',round:0,requestId:randomUUID()}});
    expect(deal.ok()).toBeTruthy();
    await expect.poll(()=>a.page.evaluate(()=>st.phase)).toBe('dealt');
    await a.page.locator('#chatFab').click();
    await expect(a.page.locator('.cc-voice button').first()).toHaveText('Unmute');
    await a.page.locator('.cc-voice button').first().click();
    expect(await a.page.evaluate(()=>testMic.enabled)).toBe(true);
    await b.page.getByRole('button',{name:'Leave voice'}).click();
    expect(await b.page.evaluate(()=>testMic.readyState)).toBe('ended');
    await expect.poll(()=>a.page.evaluate(()=>testPeers[0].connectionState)).toBe('closed');
    await expect(a.page.locator('.cc-voice button').first()).toHaveText('Mute');
    await expect(a.page.locator('.cc-voice small')).toHaveText('Waiting for others');
    await request.post('/api/game',{data:{...a.seat,action:'settings',chat:false}});
    await expect.poll(()=>a.page.evaluate(()=>testMic.readyState)).toBe('ended');
  } finally { await Promise.all(pages.map(p=>p.close())); }
});

test('voice signaling is private, audio only and bound to current seats',async({request})=>{
  const post=async data=>request.post('/api/game',{data});
  async function seat(name,code){
    const res=await post({action:code?'join':'create',name,code,requestId:randomUUID()});
    const room=await res.json();
    return {code:room.code,tok:room.tok,pid:room.meId};
  }
  const host=await seat('Sky'),guest=await seat('Riley',host.code),other=await seat('Lynn',host.code);
  const [a,b]=[host,guest].sort((x,y)=>x.pid<y.pid?-1:1);
  for(const person of [a,b,other]){
    person.session=randomUUID();
    expect((await post({...person,action:'voice',op:'join'})).ok()).toBeTruthy();
  }
  const sync=person=>post({...person,action:'voice',op:'sync'});
  expect((await sync({...other,tok:'invalid'})).status()).toBe(404);
  expect((await sync({...a,session:randomUUID()})).status()).toBe(409);
  const offer=sdp=>post({...a,action:'voice',op:'signal',to:b.pid,peer:b.session,description:{type:'offer',sdp}});
  expect((await offer('m=audio 1\r\nm=video 1')).status()).toBe(400);
  expect((await offer('m=audio 1')).ok()).toBeTruthy();
  expect((await (await sync(b)).json()).inbox[a.pid].sdp).toBe('m=audio 1');
  expect((await (await sync(other)).json()).inbox).toEqual({});
  const state=await request.get('/api/game',{params:{code:host.code,pid:host.pid},headers:{'x-tok':host.tok}});
  expect(await state.text()).not.toContain(a.session);
  expect((await post({...host,action:'kick',target:guest.pid})).ok()).toBeTruthy();
  expect((await sync(guest)).status()).toBe(404);
  expect((await (await sync(host)).json()).calls[guest.pid]).toBeUndefined();
});
