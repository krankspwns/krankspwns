// The two games keep their own admission, recovery and seat persistence paths.
(() => {
  const train = location.pathname.endsWith('last-train.html');
  const endpoint = train ? '/api/last-train' : '/api/game';
  const tr = (en,zh,tw=zh) => document.documentElement.lang === 'zh-TW' ? tw :
    document.documentElement.lang.startsWith('zh') ? zh : en;
  function node(tag,cls,text) {
    const n=document.createElement(tag);
    n.className=cls;
    if(text) n.textContent=text;
    return n;
  }
  const icons={
    lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 15v2"/>',
    refresh:'<path d="M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-15-3M4 13a8 8 0 0 0 15 3"/>'
  };
  function button(cls,label,fn,icon) {
    const b=node('button',cls);
    b.type='button';
    if(icon)b.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[icon]+'</svg>';
    b.append(label);
    b.onclick=fn;
    return b;
  }
  const browse=()=>tr('Browse rooms','浏览房间','瀏覽房間');
  const quick=()=>tr('Quick Join','快速加入');
  const password=()=>tr('Room password','房间密码','房間密碼');
  const privateRoom=()=>tr('Private room','私人房间','私人房間');
  function modal(title) {
    const d=node('dialog','rd-dialog');
    d.dataset.noTr='';
    d.setAttribute('aria-label',title);
    const head=node('header','rd-head');
    const close=button('rd-close','×',()=>d.close());
    close.setAttribute('aria-label',tr('Close','关闭','關閉'));
    head.append(node('strong','',title),close);
    const status=node('div','rd-feedback');
    status.setAttribute('role','status');
    d.append(head,status);
    document.body.append(d);
    d.addEventListener('close',()=>d.remove(),{once:true});
    return {d,status,head};
  }
  function locked(code,submit) {
    const {d,status}=modal(privateRoom()+' · '+code);
    d.classList.add('rd-password');
    const form=node('form','rd-form');
    const input=node('input','');
    Object.assign(input,{type:'password',minLength:4,maxLength:64,required:true,autocomplete:'off',placeholder:password()});
    input.setAttribute('aria-label',password());
    const go=node('button','rd-main');
    go.append(wordmark(tr('Join room','加入房间','加入房間')));
    form.append(input,go);
    const hint=node('p','rd-hint',
      tr('Enter the password from the host.','请输入房主提供的密码。','請輸入房主提供的密碼。'));
    d.append(hint,form,status);
    function validate(){
      go.disabled=input.value.trim().length<4 || input.value.length>input.maxLength;
    }
    input.oninput=()=>{status.textContent='';validate();};
    validate();
    form.onsubmit=async e=>{
      e.preventDefault();
      if(go.disabled)return;
      go.disabled=true;
      input.readOnly=true;
      status.textContent=tr('Connecting…','连接中…','連線中…');
      const error=await submit(input.value);
      if(!error)return d.close();
      input.readOnly=false;
      validate();
      status.textContent=error.status===403?tr('Incorrect room password.','房间密码错误。','房間密碼錯誤。'):error.message;
      input.select();
    };
    d.showModal();
    input.focus();
  }
  async function list(){
    const response=await fetch(endpoint+'?rooms=1',{cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error();
    return (await response.json()).rooms;
  }
  function hostRow(room,select){
    const {name,av,acc}=room.host;
    const b=button('rd-row','',select);
    const figure=node('span','rd-figure');
    Object.assign(figure.dataset,{pid:room.code,model:av,acc,yaw:'0'});
    figure.setAttribute('aria-hidden','true');
    figure.append(Platform.avatar(av,'',acc,40));
    const details=node('span','rd-details');
    details.append(node('strong','',name),node('small','',tr('Host','房主','房主')+' · '+room.code));
    const tag=node('span','rd-tag',room.locked?privateRoom():tr('Public','公开','公開'));
    if(room.locked){
      tag.classList.add('locked');
      tag.insertAdjacentHTML('afterbegin','<svg width="15" height="15" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" aria-hidden="true">'+icons.lock+'</svg>');
    }
    b.append(figure,details,tag,node('b','',room.count+' / 12'),node('span','rd-next','›'));
    return b;
  }
  // Only keep models for visible rows in the shared table renderer.
  function previews(rows,d){
    let renderer;
    const observer=new IntersectionObserver(entries=>{
      if(!d.open)return;
      for(const entry of entries){
        entry.target.classList.toggle('arfigure',entry.isIntersecting);
        if(!entry.isIntersecting)entry.target.classList.remove('standing');
      }
      import('/avatars3d/battle.js').then(m=>{
        if(d.open){renderer=m;m.mount(rows);}
      }).catch(()=>{}); // Keep the equipped portrait on devices without WebGL.
    },{root:rows});
    d.addEventListener('close',()=>observer.disconnect(),{once:true});
    return rooms=>{
      observer.disconnect();
      rows.replaceChildren(...rooms);
      if(!rooms.length)renderer?.mount(rows);
      rows.querySelectorAll('.rd-figure').forEach(el=>observer.observe(el));
    };
  }
  function openRooms(startQuick,join) {
    const {d,head,status}=modal(browse());
    const rows=node('div','rd-rows');
    const update=button('rd-refresh','',()=>refresh(false),'refresh');
    update.setAttribute('aria-label',tr('Refresh rooms','刷新房间','重新整理房間'));
    head.lastChild.before(update);
    const auto=button('rd-main',wordmark(quick()),()=>refresh(true));
    d.append(rows,auto);
    const show=previews(rows,d);
    let busy=false, signature='';
    function wait(value){
      busy=value;
      d.querySelectorAll('button:not(.rd-close)').forEach(b=>b.disabled=value);
    }
    async function choose(choices,fast){
      if(!requireName(d))return;
      wait(true);
      let error;
      for(const room of choices){
        if(!d.open)break;
        const attempt=pass=>join('join',{code:room.code,password:pass,fromList:true,quick:fast});
        if(room.locked){d.close();return locked(room.code,attempt);}
        status.textContent=tr('Joining ','正在加入 ')+room.code+'…';
        error=await attempt();
        if(!error)return d.close();
        if(!fast || ![404,409].includes(error.status))break;
      }
      if(fast && d.open && (!error || [404,409].includes(error.status))){
        status.textContent=tr('Opening a public room…','正在创建公开房间…','正在建立公開房間…');
        error=await join('create',{});
        if(!error)return d.close();
      }
      wait(false);
      if(error)status.textContent=error.message;
    }
    async function refresh(fast,quiet=false){
      if(busy || !d.open)return;
      wait(true);
      if(!quiet)status.textContent=tr('Finding rooms…','正在搜索房间…','正在搜尋房間…');
      try {
        const rooms=await list();
        if(!d.open)return;
        // Quick Join does not need to download the host models.
        if(fast)return await choose(rooms.filter(r=>!r.locked),true);
        if(!quiet || signature!==JSON.stringify(rooms))status.textContent=rooms.length?
          tr('Waiting for players · Seats taken','等待玩家 · 已占座位','等待玩家 · 已佔座位'):tr('No rooms waiting. Create one to get started.','暂无房间，创建一个吧。','暫無房間，建立一個吧。');
        if(signature!==JSON.stringify(rooms)){
          signature=JSON.stringify(rooms);
          show(rooms.map(room=>hostRow(room,()=>choose([room],false))));
        }
        wait(false);
      } catch {
        wait(false);
        status.textContent=tr('Could not load rooms. Tap refresh to retry.','无法加载，请刷新。','無法載入，請重新整理。');
      }
    }
    d.showModal();
    refresh(startQuick);
    const timer=setInterval(()=>{if(!document.hidden)refresh(false,true);},12000);
    d.addEventListener('close',()=>clearInterval(timer),{once:true});
  }
  // Keep the guest input detached while signed in, so signing out restores
  // the guest draft without saving the account nickname on this device.
  function playerName(guest){
    const account=Platform.account();
    return account ? Array.from(account.nick || 'Player').slice(0,train?10:12).join('').trim() : guest;
  }
  let guestField;
  function identity(input){
    guestField=input;
    const account=Platform.account();
    if(!account)return input;
    const profile=button('rd-profile','',()=>Platform.openProfile());
    profile.dataset.noTr='';
    const eq=account.eq || {};
    if(train)profile.append(Platform.avatar(eq.av || 'cat',eq.bd,eq.acc,36));
    profile.append(node('strong','',playerName()),node('small','',tr('Profile','个人资料','個人資料')+' ›'));
    return profile;
  }
  window.addEventListener('platform-account-change',()=>{
    const current=document.querySelector('.landing .rd-profile,#player-name,#lt-name');
    if(!current || !guestField)return;
    const next=identity(guestField);
    if(next!==current)current.replaceWith(next);
  });
  function requireName(d){
    if(Platform.account())return true;
    const input=document.querySelector('#player-name,#lt-name');
    if(input?.value.trim())return true;
    d?.close();
    input?.focus();
    if(input){
      input.setCustomValidity(tr('Enter your name first.','请先输入名字。','請先輸入名字。'));
      input.reportValidity();
      input.addEventListener('input',()=>input.setCustomValidity(''),{once:true});
    }
    return false;
  }
  function controls(join){
    const bar=node('div','rd-tools');
    bar.dataset.noTr='';
    bar.append(button('rd-main',wordmark(quick()),()=>requireName()&&openRooms(true,join)),
      button('rd-browse',wordmark(browse()),()=>openRooms(false,join)));
    return bar;
  }
  // Keep the draft through a landing-page rerender only. Never persist it.
  let draft=null;
  function createButtons(join,label,busy=false){
    const bar=node('form','rd-create');
    bar.dataset.noTr='';
    const make=node('button','rd-open cta-create');
    make.type='submit';
    make.append(wordmark(tr('Create room','创建房间','建立房間')));
    make.setAttribute('aria-label',label);
    const field=node('input','rd-secret');
    Object.assign(field,{id:'rd-new-password',type:'password',minLength:4,maxLength:10,
      value:draft ?? '',autocomplete:'new-password',required:true,
      placeholder:tr('Password (4–10 characters)','密码（4–10 位）','密碼（4–10 位）')});
    field.setAttribute('aria-label',field.placeholder);
    const toggle=button('rd-lock','',()=>{
      draft=draft===null?'':null;
      field.value='';
      update();
      if(draft!==null)field.focus({preventScroll:true});
    });
    toggle.disabled=busy;
    toggle.setAttribute('aria-label',privateRoom());
    toggle.setAttribute('aria-controls',field.id);
    toggle.innerHTML='<svg aria-hidden="true" viewBox="0 0 32 34"><defs><linearGradient id="rd-metal" x2="0" y2="1"><stop stop-color="white"/><stop offset=".46" stop-color="currentColor"/><stop offset="1" stop-color="var(--shade)"/></linearGradient></defs><path class="rd-shackle" d="M9 17V10a7 7 0 0 1 14 0v7" fill="none" stroke="url(#rd-metal)" stroke-width="4" stroke-linecap="round"/><rect x="4" y="14" width="24" height="17" rx="4" fill="url(#rd-metal)" stroke="currentColor"/><path fill="#312138" d="M15 23a3 3 0 1 1 2 0l1 4h-4Z"/></svg>';
    function update(){
      const active=draft!==null;
      toggle.setAttribute('aria-pressed',String(active));
      make.setAttribute('aria-description',active?privateRoom():tr('Public room','公开房间','公開房間'));
      toggle.setAttribute('aria-expanded',String(active));
      field.disabled=busy || !active;
      make.disabled=busy || (active && (draft.trim().length<4 || draft.length>10));
    }
    field.oninput=()=>{draft=field.value;update();};
    bar.onsubmit=e=>{
      e.preventDefault();
      if(!make.disabled && requireName())join('create',draft===null?{}:{privateRoom:true,password:draft});
    };
    const reveal=node('div','rd-reveal');
    reveal.append(field);
    bar.append(toggle,make,reveal);
    update();
    return bar;
  }
  let host=null;
  function pulse(){
    if(!host || document.hidden)return;
    fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...host,action:'advertise',requestId:crypto.randomUUID()})}).catch(()=>{});
  }
  function sync(state,seat){
    if(seat)draft=null;
    host=seat && state?.phase==='lobby' && state.hostId===seat.pid ? {code:seat.code,pid:seat.pid,tok:seat.tok}:null;
  }
  setInterval(pulse,45000);
  document.addEventListener('visibilitychange',pulse);
  function title(name){
    return wordmark(name,train?'h1':'h2');
  }
  function wordmark(name,tag='span'){
    const h=node(tag,tag==='span'?'rd-wordmark':'turn-name');
    h.dataset.noTr='';
    const split=name.indexOf(' ');
    h.append(node('span','',name.slice(0,split<0?2:split)),split<0?'':' ',node('span','',name.slice(split<0?2:split+1)));
    return h;
  }
  window.RoomFinder={identity,playerName,createButtons,controls,sync,title,locked};
})();
