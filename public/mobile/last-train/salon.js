// A single retained carriage. Paint the seamless mountain and pine layers once,
// then let the compositor move them behind the window mullions.
(() => {
  let car, folded, owner;
  function landscape(near) {
    const strip = document.createElement('div');
    strip.className = near ? 'pine-strip' : 'ridge-strip';
    const tile = document.createElement('canvas');
    tile.width = 1200; tile.height = 240;
    const c = tile.getContext('2d');
    let seed = 74;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    if (!near) {
      const sky = c.createLinearGradient(0,0,0,240);
      ['#101937','#264587','#99639b','#ffbb8c'].forEach((v,i)=>sky.addColorStop(i/3,v));
      c.fillStyle = sky; c.fillRect(0,0,1200,240);
      for (let i=0;i<180;i++) {
        c.fillStyle = 'rgba(255,251,234,'+rand()+')';
        c.fillRect(rand()*1200,rand()*138,2,2);
      }
      c.shadowColor='#ffeacf'; c.shadowBlur=28;
      c.fillStyle='#fff3d5'; c.beginPath(); c.arc(904,65,27,0,Math.PI*2); c.fill();
      c.shadowBlur=0;
      for (let layer=0;layer<3;layer++) {
        c.fillStyle=['#575088','#333865','#182842'][layer];
        c.beginPath(); c.moveTo(0,240);
        for(let x=0;x<=1200;x+=12) {
          const u=x*Math.PI/600;
          c.lineTo(x,117+layer*37+26*Math.sin(4*u+layer)+12*Math.sin(9*u)+rand()*9);
        }
        c.lineTo(1200,240); c.fill();
      }
      for(let i=0;i<110;i++) {
        c.fillStyle=rand()>.5?'#ffc272':'#ffdca8';
        c.fillRect(rand()*1200,205+rand()*30,3,2);
      }
    } else {
      c.fillStyle='#09182a';
      for(let x=0;x<1200;x+=18) {
        const h=30+rand()**4*100;
        for(let j=0;j<3;j++) {
          c.beginPath(); c.moveTo(x,240-h+j*h*.21);
          c.lineTo(x-h*.16,240-h*.42+j*h*.22);
          c.lineTo(x+h*.16,240-h*.42+j*h*.22); c.fill();
        }
      }
    }
    const copy=tile.cloneNode();
    copy.getContext('2d').drawImage(tile,0,0);
    strip.append(tile,copy);
    return strip;
  }
  function carriage() {
    const node=document.createElement('div');
    node.className='observation-car';
    node.setAttribute('aria-hidden','true');
    node.innerHTML='<div class="scenery"></div><div class="window-bays">'+
      '<i></i>'.repeat(4)+'</div><div class="velvet"></div><div class="parquet"></div>';
    node.firstChild.append(landscape(false),landscape(true));
    return node;
  }
  window.trainSalon = (grid,people,settings,actions,host) => {
    const key=grid.dataset.room+':'+host;
    if (key!==owner) { owner=key; folded=!host; }
    car ??= carriage();
    people.prepend(car);
    settings.id='car-controls';
    const toggle=document.createElement('button');
    toggle.type='button';
    toggle.className='console-key';
    toggle.dataset.focus='car-controls';
    toggle.setAttribute('aria-controls',settings.id);
    toggle.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7h5m5 0h8M3 17h9m5 0h4"/><circle cx="10" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg>';
    const sync=()=>{
      grid.classList.toggle('folded',folded);
      settings.inert=folded;
      toggle.setAttribute('aria-expanded',String(!folded));
      const labels = {
        'zh-CN':['隐藏房间设置','显示房间设置'], 'zh-TW':['隱藏房間設定','顯示房間設定'],
      }[document.documentElement.lang] || ['Hide room settings','Show room settings'];
      toggle.setAttribute('aria-label',labels[Number(folded)]);
    };
    toggle.onclick=()=>{folded=!folded;sync();};
    actions.append(toggle);
    sync();
  };
})();
