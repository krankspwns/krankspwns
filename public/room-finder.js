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
    const code=node('small','');
    code.append(node('span','',tr('Host','房主','房主')+' · '),room.code);
    details.append(node('strong','',name),code);
    const tag=node('span','rd-tag',room.locked?tr('Private','私人'):tr('Public','公开','公開'));
    if(room.locked){
      tag.classList.add('locked');
      tag.insertAdjacentHTML('afterbegin','<svg width="15" height="15" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" aria-hidden="true">'+icons.lock+'</svg>');
    }
    b.append(figure,details,tag,node('b','',room.count+' / 12'),node('span','rd-next',room.locked?tr('Enter','进入','進入'):tr('Join','加入')));
    return b;
  }
  // Only keep models for visible rows in the shared table renderer.
  function previews(rows){
    let renderer;
    const observer=new IntersectionObserver(entries=>{
      if(!rows.isConnected)return;
      for(const entry of entries){
        entry.target.classList.toggle('arfigure',entry.isIntersecting);
        if(!entry.isIntersecting)entry.target.classList.remove('standing');
      }
      import('/avatars3d/battle.js').then(m=>{
        if(rows.isConnected){renderer=m;m.mount(rows);}
      }).catch(()=>{}); // Keep the equipped portrait on devices without WebGL.
    },{root:rows});
    function show(rooms){
      observer.disconnect();
      rows.replaceChildren(...rooms);
      if(!rooms.length)renderer?.mount(rows);
      rows.querySelectorAll('.rd-figure').forEach(el=>observer.observe(el));
    }
    return {show,disconnect:()=>observer.disconnect()};
  }
  // The list belongs to the landing screen. Stop polling and observing its
  // models when either game replaces that screen.
  let stopDirectory;
  function directory(name,join){
    const panel=node('section',(train?'intro':'hero')+' rd-directory');

    const head=node('div','rd-heading');
    head.dataset.noTr='';
    const count=node('span','rd-count');
    const update=button('rd-refresh','',()=>refresh(),'refresh');
    update.setAttribute('aria-label',tr('Refresh rooms','刷新房间','重新整理房間'));
    const titles=node('div','');
    titles.append(title(name),count);
    head.append(titles,update);
    const status=node('div','rd-feedback');
    status.setAttribute('role','status');
    const rows=node('div','rd-rows');
    rows.dataset.noTr='';
    const empty=node('div','rd-empty');
    empty.append(node('strong','',tr('No rooms waiting','暂无房间','暫無房間')),
      node('span','',tr('Create a room and invite your friends.','创建房间，邀请好友一起玩。','建立房間，邀請好友一起玩。')));
    empty.hidden=true;
    panel.append(head,status,rows,empty);
    const {show,disconnect}=previews(rows);
    let loading=false, signature='';
    async function refresh(){
      if(loading || !panel.isConnected || document.hidden)return;
      loading=update.disabled=true;
      if(!signature)status.textContent=tr('Finding rooms…','正在搜索房间…','正在搜尋房間…');
      try {
        const rooms=await list();
        if(!panel.isConnected)return;
        status.textContent='';
        count.textContent=tr('Available rooms','可加入的房间','可加入的房間')+' · '+rooms.length;
        const data=JSON.stringify(rooms);
        if(signature!==data){
          signature=data;
          empty.hidden=rooms.length!==0;
          show(rooms.map(room=>hostRow(room,()=>withName(()=>select(room,join)))));
        }
      } catch {
        status.textContent=tr('Could not load rooms. Tap refresh to retry.','无法加载，请刷新。','無法載入，請重新整理。');
      } finally {loading=update.disabled=false;}
    }
    const timer=setInterval(refresh,12000);
    document.addEventListener('visibilitychange',refresh);
    stopDirectory=()=>{
      clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
      disconnect();
    };
    queueMicrotask(refresh);
    return panel;
  }
  function select(room,join){
    const attempt=password=>join('join',{code:room.code,password,fromList:true});
    if(room.locked)return locked(room.code,attempt);
    return attempt();
  }
  async function quickJoin(join){
    const {d,status}=modal(quick());
    status.textContent=tr('Finding rooms…','正在搜索房间…','正在搜尋房間…');
    d.showModal();
    try{
      const rooms=await list();
      for(const room of rooms){
        if(!d.open)return;
        if(room.locked)continue;
        status.textContent=tr('Joining ','正在加入 ')+room.code+'…';
        const error=await join('join',{code:room.code,fromList:true,quick:true});
        if(!error)return d.close();
        if(![404,409].includes(error.status)){status.textContent=error.message;return;}
      }
      if(!d.open)return;
      status.textContent=tr('Opening a public room…','正在创建公开房间…','正在建立公開房間…');
      const error=await join('create',{});
      if(error)status.textContent=error.message;
      else d.close();
    }catch{
      status.textContent=tr('Could not load rooms. Try again.','无法加载，请重试。','無法載入，請重試。');
    }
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
  function nameField(){
    const input=guestField.cloneNode();
    input.removeAttribute('id');
    input.placeholder=tr('Your name','你的名字','你的名字');
    input.setAttribute('aria-label',input.placeholder);
    input.required=true;
    return input;
  }
  function withName(run){
    if(Platform.account() || guestField.value.trim())return run();
    const {d}=modal(tr('Your name','你的名字','你的名字'));
    const form=node('form','rd-form');
    const input=nameField();
    const go=node('button','rd-main',tr('Continue','继续','繼續'));
    form.append(input,go);
    form.onsubmit=e=>{
      e.preventDefault();
      if(!input.value.trim())return input.focus();
      guestField.value=input.value.trim();
      guestField.dispatchEvent(new Event('input',{bubbles:true}));
      d.close();
      run();
    };
    d.classList.add('rd-password');
    d.append(form);
    d.showModal();
    input.focus();
  }
  const create=()=>tr('Create room','创建房间','建立房間');
  function controls(join,label,busy=false){
    const bar=node('div','rd-tools');
    bar.dataset.noTr='';
    const quickButton=button('rd-main',wordmark(quick()),()=>withName(()=>quickJoin(join)));
    const make=button('rd-host cta-create',wordmark(create()),()=>setup(join));
    make.setAttribute('aria-label',label);
    make.setAttribute('aria-haspopup','dialog');
    quickButton.disabled=make.disabled=busy;
    bar.append(make,quickButton);
    return bar;
  }
  function lobby(panel,player,bar,entry,expanded){
    const root=node('div','landing rd-lobby');
    const head=panel.querySelector('.rd-heading');
    const toggle=button('rd-bycode','',()=>{
      disclose(entry.hidden);
      if(entry.hidden)toggle.focus();
      else entry.querySelector('input')?.focus();
    });
    entry.id='rd-entry';
    toggle.setAttribute('aria-controls',entry.id);
    function disclose(show){
      entry.hidden=!show;
      toggle.textContent=show ? tr('Show rooms','查看房间','查看房間') : tr('Join by code','输入房号','輸入房號');
      toggle.setAttribute('aria-expanded',String(!!show));
    }
    entry.addEventListener('keydown',event=>{
      if(event.key==='Escape'){disclose(false);toggle.focus();}
    });
    disclose(expanded);
    bar.prepend(toggle);
    player.classList.add('rd-player');
    head.append(player,bar);
    head.after(entry);
    root.append(panel);
    return root;
  }
  function setup(join){
    const {d,status}=modal(create());
    d.classList.add('rd-setup');
    const form=node('form','rd-create');
    let busy=false,privateMode=false;
    const choices=node('div','rd-choices');
    const open=button('rd-public',tr('Public','公开','公開'),()=>switchMode(false));
    const toggle=button('rd-lock',tr('Private','私人','私人'),()=>switchMode(true),'lock');
    choices.append(open,toggle);
    const hint=node('p','rd-hint');
    const field=node('input','rd-secret');
    Object.assign(field,{id:'rd-new-password',type:'password',minLength:4,maxLength:10,
      autocomplete:'new-password',required:true,placeholder:tr('Password (4–10 characters)','密码（4–10 位）','密碼（4–10 位）')});
    field.setAttribute('aria-label',field.placeholder);
    toggle.setAttribute('aria-controls',field.id);
    const reveal=node('div','rd-reveal');
    reveal.append(field);
    const make=node('button','rd-main rd-open');
    make.type='submit';
    make.append(wordmark(create()));
    const guest=!Platform.account() && !guestField.value.trim() ? nameField() : null;
    if(guest){
      guest.oninput=validate;
      form.append(guest);
    }
    function validate(){
      make.disabled=busy || (guest && !guest.value.trim()) || (privateMode && field.value.trim().length<4);
    }
    function switchMode(value){
      privateMode=value;
      open.setAttribute('aria-pressed',String(!value));
      toggle.setAttribute('aria-pressed',String(value));
      toggle.setAttribute('aria-expanded',String(value));
      form.classList.toggle('rd-private',value);
      field.disabled=!value;
      hint.textContent=value?tr('Listed with a lock. Guests need the password.','房间将显示锁标志，加入需要密码。','房間將顯示鎖標誌，加入需要密碼。'):
        tr('Anyone can join from the list or Quick Join.','所有人都可通过列表或快速加入进入。','所有人都可透過列表或快速加入進入。');
      if(value)field.focus({preventScroll:true});
      else field.value='';
      validate();
    }
    field.oninput=validate;
    form.onsubmit=async e=>{
      e.preventDefault();
      if(make.disabled)return;
      if(guest){
        guestField.value=guest.value.trim();
        guestField.dispatchEvent(new Event('input',{bubbles:true}));
      }
      busy=open.disabled=toggle.disabled=field.readOnly=true;
      validate();
      status.textContent=tr('Creating room…','正在创建房间…','正在建立房間…');
      const error=await join('create',privateMode?{privateRoom:true,password:field.value}:{});
      if(!error)return d.close();
      busy=open.disabled=toggle.disabled=field.readOnly=false;
      validate();
      status.textContent=error.message;
    };
    form.append(choices,hint,reveal,make);
    d.append(form,status);
    switchMode(false);
    d.showModal();
    (guest||open).focus();
  }
  let host=null;
  function pulse(){
    if(!host || document.hidden)return;
    fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...host,action:'advertise',requestId:crypto.randomUUID()})}).catch(()=>{});
  }
  function sync(state,seat){
    stopDirectory?.();
    stopDirectory=null;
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
  window.RoomFinder={identity,playerName,directory,lobby,controls,setup,sync,locked};
})();
