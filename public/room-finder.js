// The two games keep their own admission and seat persistence paths.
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
    unlock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8-1M12 15v2"/>',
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
  // A code or invitation may refer to an unlisted room. In that case allow
  // a password in the same form, and let the server enforce the room lock.
  let locks=new Map();
  function joinPrompt(code,locked,submit,conflict=false) {
    const nickname=Platform.account()?null:nameField();
    const secret=locked===false?null:node('input','rd-join-secret');
    const title=locked?privateRoom()+' · '+code:tr('Your name','你的名字','你的名字');
    const {d,status}=modal(title);
    d.classList.add('rd-password');
    const form=node('form','rd-form');
    if(nickname){
      d.classList.add('rd-name-prompt');
      form.append(nickname);
    }
    if(secret){
      Object.assign(secret,{type:'password',minLength:4,maxLength:64,required:!!locked,autocomplete:'off',
        placeholder:locked?password():tr('Password if private','私人房间密码（如有）','私人房間密碼（如有）')});
      secret.setAttribute('aria-label',password());
      form.append(secret);
      if(nickname)d.classList.add('rd-combined');
    }
    const go=node('button','rd-main');
    go.append(locked?wordmark(tr('Join room','加入房间','加入房間')):tr('Continue','继续','繼續'));
    form.append(go);
    d.append(form,status);
    function validate(){
      go.disabled=!!(nickname && !nickname.value.trim()) ||
        !!(secret && (secret.required || secret.value) && secret.value.trim().length<4);
    }
    function invalid(field,message){
      status.textContent=message;
      status.id='rd-join-error';
      field.setAttribute('aria-invalid','true');
      field.setAttribute('aria-describedby',status.id);
      field.focus();
      field.select();
    }
    form.oninput=()=>{
      status.textContent='';
      for(const field of form.querySelectorAll('input')){
        field.removeAttribute('aria-invalid');
        field.removeAttribute('aria-describedby');
      }
      validate();
    };
    validate();
    form.onsubmit=async e=>{
      e.preventDefault();
      if(go.disabled)return;
      if(nickname)guest.setName(nickname.value.trim());
      go.disabled=true;
      for(const input of form.querySelectorAll('input'))input.readOnly=true;
      status.textContent=tr('Connecting…','连接中…','連線中…');
      const error=await submit(secret?.value || undefined);
      if(!d.open)return;
      if(!error)return d.close();
      for(const input of form.querySelectorAll('input'))input.readOnly=false;
      validate();
      if(nickname && nameTaken(error))return invalid(nickname,takenMessage());
      if(secret && error.status===403 && error.message==='Incorrect room password.')
        return invalid(secret,tr('Incorrect room password.','房间密码错误。','房間密碼錯誤。'));
      if(secret && passwordRequired(error)){
        secret.required=true;
        validate();
        return invalid(secret,tr('Enter the password from the host.','请输入房主提供的密码。','請輸入房主提供的密碼。'));
      }
      if(!secret?.value)return d.close(); // The game displays ordinary admission errors.
      status.textContent=error.message;
    };
    d.showModal();
    if(conflict && nickname)invalid(nickname,takenMessage());
    else (nickname||secret).focus();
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
    window.Platform?.joinAccepted?.((code,locked,nick,friendInvite)=>locked ? join('join',{code,friendInvite}) : joinRoom(join,code,false));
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
        locks=new Map(rooms.map(room=>[room.code,room.locked]));
        status.textContent='';
        count.textContent=tr('Available rooms','可加入的房间','可加入的房間')+' · '+rooms.length;
        const data=JSON.stringify(rooms);
        if(signature!==data){
          signature=data;
          empty.hidden=rooms.length!==0;
          show(rooms.map(room=>hostRow(room,()=>joinRoom(join,room.code,room.locked))));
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
  function nameTaken(error){
    return error?.status===409 && !Platform.account() && error.message==='That name is taken. Choose another name.';
  }
  const takenMessage=()=>tr('That name is taken. Choose another name.','这个名字已被使用，请换一个。','這個名字已被使用，請換一個。');
  const passwordRequired=error=>error?.status===403 && error.message==='Room password required.';
  async function joinRoom(join,code,locked){
    if(!Platform.accountReady())return waitForProfile(()=>joinRoom(join,code,locked));
    code=code.trim().toUpperCase();
    locked??=locks.get(code);
    const submit=password=>join('join',{code,password});
    if(locked || !Platform.account())return joinPrompt(code,locked,submit);
    if(passwordRequired(await submit()))joinPrompt(code,true,submit);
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
        if(nameTaken(error)){
          d.close();
          return startQuickJoin(join,true);
        }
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
  // Guest drafts stay separate from account nicknames.
  function playerName(guest){
    const account=Platform.account();
    return account ? Array.from(account.nick || 'Player').slice(0,train?10:12).join('').trim() : guest;
  }
  let guest;
  function animalPicker(current,select){
    const {d}=modal(tr('Choose your animal','选择你的动物','選擇你的動物'));
    d.classList.add('rd-animals');
    const grid=node('div','rd-animal-grid');
    for(const key of AvatarArt.free){
      const pick=button('rd-animal',Platform.avatar(key,'','',48),()=>{
        d.close();
        select(key);
      });
      pick.setAttribute('aria-label',key);
      pick.setAttribute('aria-pressed',String(key===current));
      grid.append(pick);
    }
    d.append(grid);
    d.showModal();
    grid.querySelector('[aria-pressed=true]')?.focus();
  }
  function identity(getName,setName,maxLength,portrait){
    guest={getName,setName,maxLength,portrait};
    return profileControl();
  }
  function profileControl(){
    const account=Platform.account();
    if(!account){
      if(!guest.portrait)return node('span','rd-guest');
      const control=button('rd-guest avedit',Platform.avatar(guest.portrait.key,'','',46),()=>{
        animalPicker(guest.portrait.key,key=>{
          guest.portrait.select(key);
          const current=document.querySelector('.landing .rd-guest.avedit');
          if(current){
            const next=profileControl();
            current.replaceWith(next);
            next.focus({preventScroll:true});
          }
        });
      });
      control.dataset.avatar=guest.portrait.key;
      control.setAttribute('aria-label',tr('Change avatar','更换头像','更換頭像'));
      control.setAttribute('aria-haspopup','dialog');
      const badge=node('span','avbadge');
      badge.setAttribute('aria-hidden','true');
      badge.innerHTML='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'+icons.refresh+'</svg>';
      control.append(badge);
      return control;
    }
    const profile=button('rd-profile','',()=>Platform.openProfile());
    profile.dataset.noTr='';
    const eq=account.eq || {};
    if(train)profile.append(Platform.avatar(eq.av || 'cat',eq.bd,eq.acc,36));
    profile.append(node('strong','',playerName()),node('small','',tr('Profile','个人资料','個人資料')+' ›'));
    return profile;
  }
  window.addEventListener('platform-account-change',()=>{
    const current=document.querySelector('.landing .rd-profile,.landing .rd-guest');
    current?.replaceWith(profileControl());
  });
  function nameField(){
    const input=node('input','rd-guest-name');
    Object.assign(input,{id:train?'lt-name':'player-name',value:guest.getName(),maxLength:guest.maxLength,autocomplete:'nickname'});
    input.placeholder=tr('Your name','你的名字','你的名字');
    input.setAttribute('aria-label',input.placeholder);
    input.required=true;
    return input;
  }
  // A fast tap during the initial account fetch must not prompt a member as a guest.
  function waitForProfile(resume){
    const {d}=modal(tr('Checking profile…','正在读取资料…','正在讀取資料…'));
    const ready=()=>{
      if(!d.open || !Platform.accountReady())return;
      d.close();
      resume();
    };
    d.addEventListener('close',()=>window.removeEventListener('platform-account-change',ready),{once:true});
    window.addEventListener('platform-account-change',ready);
    d.showModal();
  }
  function startQuickJoin(join,conflict=false){
    if(!Platform.accountReady())return waitForProfile(()=>startQuickJoin(join,conflict));
    if(Platform.account())return quickJoin(join);
    joinPrompt('',false,()=>{quickJoin(join);},conflict);
  }
  const create=()=>tr('Create room','创建房间','建立房間');
  function controls(join,label,busy=false){
    const bar=node('div','rd-tools');
    bar.dataset.noTr='';
    const quickButton=button('rd-main',wordmark(quick()),()=>startQuickJoin(join));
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
    if(!Platform.accountReady())return waitForProfile(()=>setup(join));
    const {d,status}=modal(create());
    d.classList.add('rd-setup');
    const form=node('form','rd-create');
    let busy=false,privateMode=false;
    const choices=node('div','rd-choices');
    const toggle=button('rd-lock','',()=>switchMode(!privateMode),'lock');
    toggle.setAttribute('aria-label',privateRoom());
    toggle.title=privateRoom();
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
    const nickname=Platform.account()?null:nameField();
    if(nickname)nickname.oninput=validate;
    choices.append(toggle,nickname||node('strong','rd-owner',playerName()));
    function validate(){
      make.disabled=busy || (nickname && !nickname.value.trim()) || (privateMode && field.value.trim().length<4);
    }
    function switchMode(value){
      privateMode=value;
      toggle.querySelector('svg').innerHTML=value?icons.lock:icons.unlock;
      toggle.setAttribute('aria-pressed',String(value));
      toggle.setAttribute('aria-expanded',String(value));
      form.classList.toggle('rd-private',value);
      field.disabled=!value;
      hint.textContent=value?tr('Private room · Password required to join.','房间将显示锁标志，加入需要密码。','房間將顯示鎖標誌，加入需要密碼。'):
        tr('Public room · Tap the lock to make it private.','公开房间 · 点击锁设为私人房间。','公開房間 · 點擊鎖設為私人房間。');
      if(value)field.focus({preventScroll:true});
      else field.value='';
      validate();
    }
    field.oninput=validate;
    form.onsubmit=async e=>{
      e.preventDefault();
      if(make.disabled)return;
      if(nickname)guest.setName(nickname.value.trim());
      busy=toggle.disabled=field.readOnly=true;
      validate();
      status.textContent=tr('Creating room…','正在创建房间…','正在建立房間…');
      const error=await join('create',privateMode?{privateRoom:true,password:field.value}:{});
      if(!error)return d.close();
      busy=toggle.disabled=field.readOnly=false;
      validate();
      status.textContent=error.message;
    };
    form.append(choices,hint,reveal,make);
    d.append(form,status);
    switchMode(false);
    d.showModal();
    (nickname||toggle).focus();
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
  const leaveWarning=()=>tr('If you leave, you cannot return to this guest seat.','离开后无法返回这个访客座位。','離開後無法返回這個訪客座位。');
  window.RoomFinder={leaveWarning,identity,playerName,directory,lobby,controls,setup,sync,joinRoom,nameTaken};
})();
