// The lobby platform fills the page. The host's settings slide in beside it.
(() => {
  let folded, owner;
  window.trainSalon = (grid,settings,actions,host) => {
    const key=grid.dataset.room+':'+host;
    if (key!==owner) { owner=key; folded=!host; }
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
