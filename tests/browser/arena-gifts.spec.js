const {test,expect}=require('@playwright/test');
test.use({launchOptions:require('./last-train-webgl')});
test('landscape throws track the actual 3D player and preserve the table',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:852,height:393});
  await page.route('https://**',route=>route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(()=>{
    clearTimeout(timer);rtClose();session=null;ui.table=true;ui.calm=false;SND.setMode(0);
    const players=['Fox','Ken','Bao','Season'].map((name,i)=>({
      name,id:'p'+i,avatar:['fox','unicorn','elephant','dog'][i],ready:true,isHost:i===2,gameMaster:i===0,
      board:['3H','3D','4D','4C','8H','9D','JS'].map(c=>({c,up:i===1||i===2})),
    }));
    st={code:'TEST',round:1,phase:'dealt',meId:'p0',isHost:false,version:1,wallet:{pts:25,gifts:{tomato:3}},allReady:true,settings:{},currentRow:3,rowResults:[],players};
    stageRow=3;app.dataset.screen='stage';
    render=()=>app.replaceChildren(stagePanel(st.players));
    render();
  });
  await expect(page.locator('.arfigure.standing')).toHaveCount(4,{timeout:45000});
  const hint=page.locator('.ardock .swait');
  await expect(hint).toHaveText('Flip up or wait for host');
  await page.screenshot({path:info.outputPath('table.png')});
  expect(await hint.evaluate(el=>el.offsetHeight)).toBeLessThanOrEqual(32);
  const overlap=await page.evaluate(()=>{
    const flip=document.querySelector('.arhfoot .tflip').getBoundingClientRect();
    return Math.max(...Array.from(document.querySelectorAll('.arhand .card'),el=>el.getBoundingClientRect().bottom))-flip.top;
  });
  expect(overlap).toBeLessThanOrEqual(0);

  const result=await page.evaluate(async()=>{
    // Include the local canvas, which is larger than its footer placeholder.
    for(const p of st.players){
      const canvas=document.querySelector('.tile[data-pid="'+p.id+'"] .arfigure canvas');
      if(giftAnchor(p.id,true)!==canvas)throw Error('Wrong avatar for '+p.id);
    }
    session={code:st.code,pid:st.meId,tok:'test'};
    const arena=document.querySelector('.arena');
    const victim=giftAnchor('p3');
    let scans=0;
    const locate=giftAnchor;
    giftAnchor=(...args)=>{scans++;return locate(...args);};
    // A real server reply includes the changed inventory and the gift log.
    api=async()=>({...structuredClone(st),version:2,wallet:{pts:25,gifts:{tomato:2}},giftN:1,gifts:[{n:1,from:'p0',to:'p3',item:'tomato'}]});
    sendGift('tomato','p3');
    const projectile=document.querySelector('.giftfx .giftart');
    await queue;
    const sameTable=arena.isConnected && victim.isConnected;
    // Move the target mid-flight. The last transform must hit the moved face.
    victim.style.translate='-35px 0';
    const r=victim.getBoundingClientRect();
    if(projectile.isConnected)await new Promise(resolve=>{
      const observer=new MutationObserver(()=>{
        if(!projectile.isConnected){observer.disconnect();resolve();}
      });
      observer.observe(projectile.parentNode,{childList:true});
    });
    giftAnchor=locate;
    const matrix=new DOMMatrix(projectile.style.transform);
    const miss=Math.hypot(matrix.e+17-r.left-r.width/2,matrix.f+17-r.top-r.height/2);
    api=async()=>{
      const changed=structuredClone(st);
      changed.version++;
      changed.players[0].board.forEach(card=>card.up=true);
      return changed;
    };
    await act('throw',{item:'tomato',target:'p1'});
    return {sameTable,scans,miss,changed:!arena.isConnected};
  });
  expect(result.sameTable).toBe(true);
  expect(result.scans).toBe(2);
  expect(result.miss).toBeLessThan(2);
  expect(result.changed).toBe(true);
  await expect(hint).toHaveText('Waiting for host');
});
