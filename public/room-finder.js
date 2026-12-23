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
    list:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9h.1M8 15h.1M12 9h5M12 15h5"/>',
    bolt:'<path d="M14 2 4 14h7l-1 8 10-13h-7Z" fill="currentColor"/>',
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
  function locked(create,code,submit) {
    const {d,status}=modal(create?tr('Create private room','创建私人房间','建立私人房間'):privateRoom()+' · '+code);
    const form=node('form','rd-form');
    const input=node('input','');
    Object.assign(input,{type:'password',minLength:4,maxLength:64,required:true,autocomplete:'off',placeholder:password()});
    input.setAttribute('aria-label',password());
    const go=node('button','rd-main',create?tr('Create room','创建房间','建立房間'):tr('Join room','加入房间','加入房間'));
    form.append(input,go);
    d.append(node('p','',create?tr('Listed with a lock. Share the password separately. Use 4–64 characters.','房间将显示锁标志。请另行分享 4–64 位密码。','房間將顯示鎖標誌。請另行分享 4–64 位密碼。'):tr('Enter the password from the host.','请输入房主提供的密码。','請輸入房主提供的密碼。')),form);
    form.onsubmit=async e=>{
      e.preventDefault();
      if(go.disabled)return;
      go.disabled=true;
      status.textContent=tr('Connecting…','连接中…','連線中…');
      const error=await submit(input.value);
      if(!error)return d.close();
      go.disabled=false;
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
  function openRooms(startQuick,join,requireName) {
    const {d,head,status}=modal(browse());
    const rows=node('div','rd-rows');
    const update=button('rd-refresh','',()=>refresh(false),'refresh');
    update.setAttribute('aria-label',tr('Refresh rooms','刷新房间','重新整理房間'));
    head.lastChild.before(update);
    const auto=button('rd-main',quick(),()=>refresh(true),'bolt');
    d.append(rows,auto);
    let busy=false, signature='';
    function wait(value){
      busy=value;
      d.querySelectorAll('button:not(.rd-close)').forEach(b=>b.disabled=value);
    }
    async function choose(choices,fast){
      if(!requireName(d))return;
      if(!choices.length){
        status.textContent=tr('No public rooms available. Create one or try again shortly.','暂无公开房间。请创建房间或稍后重试。','暫無公開房間。請建立房間或稍後重試。');
        return;
      }
      wait(true);
      let error;
      for(const room of choices){
        if(!d.open)break;
        const attempt=pass=>join('join',{code:room.code,password:pass,fromList:true,quick:fast});
        if(room.locked){d.close();return locked(false,room.code,attempt);}
        status.textContent=tr('Joining ','正在加入 ')+room.code+'…';
        error=await attempt();
        if(!error)return d.close();
        if(!fast || ![404,409].includes(error.status))break;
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
        if(!quiet || signature!==JSON.stringify(rooms))status.textContent=rooms.length?
          tr('Waiting for players · Seats taken','等待玩家 · 已占座位','等待玩家 · 已佔座位'):tr('No rooms waiting. Create one to get started.','暂无房间，创建一个吧。','暫無房間，建立一個吧。');
        if(signature!==JSON.stringify(rooms)){
          signature=JSON.stringify(rooms);
          rows.replaceChildren(...rooms.map(room=>{
            const b=button('rd-row',room.code,()=>choose([room],false),room.locked?'lock':'list');
            b.append(node('small','',room.locked?privateRoom():tr('Public','公开','公開')),node('b','',room.count+' / 12'),node('span','','›'));
            return b;
          }));
        }
        wait(false);
        if(fast)await choose(rooms.filter(r=>!r.locked).slice(0,5),true);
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
  function controls(join){
    const bar=node('div','rd-tools');
    bar.dataset.noTr='';
    function requireName(d){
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
    bar.append(button('rd-browse',browse(),()=>openRooms(false,join,requireName),'list'),
      button('rd-main',quick(),()=>requireName()&&openRooms(true,join,requireName),'bolt'),
      button('rd-private',tr('Create private room','创建私人房间','建立私人房間'),()=>requireName()&&locked(true,'',password=>join('create',{privateRoom:true,password})),'lock'));
    return bar;
  }
  let host=null;
  function pulse(){
    if(!host || document.hidden)return;
    fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...host,action:'advertise',requestId:crypto.randomUUID()})}).catch(()=>{});
  }
  function sync(state,seat){
    host=seat && state?.phase==='lobby' && state.hostId===seat.pid ? {code:seat.code,pid:seat.pid,tok:seat.tok}:null;
  }
  setInterval(pulse,45000);
  document.addEventListener('visibilitychange',pulse);
  function title(name){
    const h=node(train?'h1':'h2','turn-name');
    h.dataset.noTr='';
    const split=name.indexOf(' ');
    h.append(node('span','',name.slice(0,split<0?2:split)),split<0?'':' ',node('span','',name.slice(split<0?2:split+1)));
    return h;
  }
  function publicButton(b){
    const badge=node('span','rd-public',tr('Public','公开','公開'));
    badge.dataset.noTr='';
    badge.setAttribute('aria-hidden','true');
    b.setAttribute('aria-description',badge.textContent);
    (b.querySelector('.cta-text b')||b).append(badge);
    return b;
  }
  window.RoomFinder={publicButton,controls,sync,title,locked};
})();
