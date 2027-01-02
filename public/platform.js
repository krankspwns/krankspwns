// Shared client for every game: Google / Apple sign-in, the account and Crowns wallet, the shop (avatars, borders, accessories,
// consumables), reactions and gifts, and the sound controls. It watches the game's own server replies, so each game
// only needs to load this one script.
(() => {
  'use strict';
  // Safari can reserve the same space on both sides of a notched iPhone.
  // Only reclaim the clear side away from the corners. Other devices use
  // the reported edges as-is, including asymmetric Android display cutouts.
  if (/iPhone/i.test(navigator.userAgent)) {
    const root = document.documentElement;
    const probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;top:0;left:0;width:var(--screen-left);height:var(--screen-right)';
    document.body.append(probe);
    function updateCutout() {
      const angle = screen.orientation?.angle ?? window.orientation;
      const symmetric = innerWidth > innerHeight && probe.offsetWidth >= 40 && probe.offsetWidth === probe.offsetHeight;
      const side = angle === 90 ? 'left' : angle === 270 || angle === -90 ? 'right' : '';
      if (symmetric && side) root.dataset.cutout = side;
      else delete root.dataset.cutout;
    }
    updateCutout();
    // Insets can arrive after the WebView rotates. A half turn can also
    // change the angle without changing either viewport dimension.
    if (window.ResizeObserver) new ResizeObserver(updateCutout).observe(probe);
    screen.orientation?.addEventListener('change', updateCutout);
    for (const event of ['orientationchange','resize','pageshow']) window.addEventListener(event, updateCutout);
  }
  const API = '/api/platform';
  const GAME_API = /^\/api\/(bridge|hot-joker|grand-con|grand-heist)$/;
  const PAGE = { '/vault.html':'vault', '/bridge.html': 'bridge', '/hot-joker.html': 'hot-joker', '/grand-con.html': 'grand-con', '/grand-heist.html':'grand-heist', '/last-train.html': 'last-train', '/reckoning.html':'reckoning' }[location.pathname] || 'arcade';
  const OWN_TABLE_UI = PAGE === 'reckoning' || PAGE === 'last-train';   // these two already draw their own reactions, shop and gifts

  const EMO = { laugh: '😂', wow: '😮', cry: '😢', cool: '😎', fire: '🔥', rip: '🪦', angry: '😠', think: '🤔', heart: '❤️', trophy: '🏆' };
  const TAG = { gg: 'GG', ez: 'EZ', gl: 'GL', wp: 'WP', oof: 'OOF', faster: 'FASTER LEH', aiyo: 'AIYO!', steady: 'STEADY' };
  const CLIPS = new Set(['gg', 'ez', 'gl', 'wp', 'oof', 'faster', 'aiyo', 'steady']);
  const KIND_NAME = { av: 'Avatars', bd: 'Borders', acc: 'Accessories', gift: 'Gifts', table: 'Tables', deck: 'Cards' };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).replace(/([a-z])([A-Z])/g, '$1 $2');

  let accountSeat = false, roomClosed = false;
  let account = null, config = null, seat = null, st = null, seenFeed = null, seenAward = null;
  const real = window.fetch.bind(window);
  const uid = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : String(Math.random()).slice(2) + Date.now());

  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'text') n.textContent = v; else n.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
    return n;
  }
  async function api(body, signal) {
    const r = await real(API, { method: 'POST', signal, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'x-kp': '1' }, body: JSON.stringify({ requestId: uid(), ...body }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(j.error || 'Please try again.'), { status: r.status, needConsent: j.needConsent }); return j;
  }
  const sfx = (n) => window.GameAudio?.sfx(n);

  // Room-wide switching uses the same authenticated seat as each game's own client.
  // No secrets in URLs; save and verify the destination seat before navigating.
  const mobileGames = navigator.userAgent.includes('GameRoomMobile/') || window.gameRoomAuth === 3
    ? ['reckoning', 'last-train', 'vault'] : null;
  const SWITCH_GAMES = {
    vault: ['Vault Rush','vr-seat',1,12],
    reckoning: ['Crown Clash', 'sct', 2, 12],
    'last-train': ['Last Train', 'lt-seat', 5, 12],
    bridge: ['Hidden Alliance', 'br-seat', 4, 4],
    'hot-joker': ['Last Laugh', 'hj-seat', 3, 10],
    'grand-con': ['Grand Con: Gallery', 'gc-seat', 4, 12],
    'grand-heist': ['The Grand Con', 'gh-seat', 5, 12],
  };
  const privateGame = game => (config?.privateGames || ['bridge','hot-joker','grand-heist','grand-con','joker-bomb','museum-hide']).includes(game);
  const canPlay = game => !privateGame(game) || account?.gameMaster === true;
  let activeSeat,activityKey='',lastPing=0;
  function trackRoom(owner,data){
    activeSeat=owner && data && {room:owner.code,pid:owner.pid,tok:owner.tok,game:PAGE};
    const next=activeSeat ? [owner.pid,data.phase==='lobby'?'waiting':'playing',data.players?.length].join('/') : '';
    if(next!==activityKey){activityKey=next;pingFriends(true)}
  }
  function pingFriends(force=false){
    if(!account || document.hidden || !config?.friends || (!force && Date.now()-lastPing<35000))return;
    lastPing=Date.now();
    api({action:'friends',op:'presence',...activeSeat}).catch(()=>{});
  }
  setInterval(()=>pingFriends(),40000);
  document.addEventListener('visibilitychange',()=>pingFriends());
  let switchSeat = null, switchState = null, switching = false, moving = false;
  function followSwitch(data, owner) {
    const move = data.roomSwitch, game = move && SWITCH_GAMES[move.game];
    if (!game || !owner?.tok || moving) return;
    if (!/^[A-Z]{4}$/.test(move.code) || move.pid !== owner.pid) throw Error('Could not verify your new room. Please reload.');
    const value = JSON.stringify({ code: move.code, pid: owner.pid, tok: owner.tok });
    // All clients read localStorage, so verify it rather than silently losing a guest's seat.
    localStorage.setItem(game[1], value);
    if (localStorage.getItem(game[1]) !== value) throw Error('Allow browser storage to keep your seat while switching.');
    localStorage.setItem('arcade-last-game', move.game);
    moving = true;
    Promise.resolve(window.GameTransfer?.begin(move.game, game[0])).then(() => {
      location.replace('/' + move.game + '.html?room=' + move.code);
    });
  }
  function watchSwitch(path, init, data, responseOK) {
    if (!responseOK) return;
    let body = {}; try { body = typeof init?.body === 'string' ? JSON.parse(init.body) : {}; } catch {}
    const query = new URL(path, location.href).searchParams;
    const pid = data.meId || body.pid || query.get('pid');
    const headers = new Headers(init?.headers || {});
    const tok = data.tok || body.tok || headers.get('x-tok') || (switchSeat?.pid === pid ? switchSeat.tok : null);
    const owner = { code: data.code || body.code || query.get('code'), pid, tok, api: new URL(path, location.href).pathname };
    if (data.roomSwitch) { followSwitch(data, owner); return; }
    if (body.action === 'leave') { trackRoom(null,null); switchSeat = null; switchState = null; renderDock(); return; }
    if (!data.meId || !tok || !Array.isArray(data.players)) return;
    roomJoined(data.code);
    window.GameTransfer?.ready();
    if (switchState && switchSeat.code === data.code && switchSeat.pid === data.meId && switchState.version > data.version) return;
    const signature = value => value ? [value.hostId, value.meId, [...value.players, ...(value.observers || [])].filter(p => !p.bot && !p.departed && !p.kicked && !p.released).length].join(':') : '';
    const changed = signature(switchState) !== signature(data);
    switchSeat = owner; switchState = data; trackRoom(owner,data); if (changed) renderDock();
  }
  function openSwitchGame() {
    const owner = switchSeat, current = switchState;
    if (!owner || !current || current.hostId !== current.meId) return;
    const people = [...current.players, ...(current.observers || [])].filter(p => !p.departed && !p.kicked && !p.released);
    const error = el('p', { role: 'alert', class: 'pf-error' });
    const live = !['lobby', 'finished'].includes(current.phase);
    const list = el('div', { class: 'pf-switch-list' });
    for (const [game, [title, , min, max]] of Object.entries(SWITCH_GAMES)) {
      if (privateGame(game) || game === 'vault' || game === PAGE || (mobileGames && !mobileGames.includes(game))) continue;
      const reason = people.length > max ? 'Fits up to ' + max + ' players' : '';
      list.append(el('button', { type: 'button', class: 'pf-switch-choice', disabled: !!reason, onclick: () => {
        const confirmError = el('p', { role: 'alert', class: 'pf-error' });
        const go = el('button', { type: 'button', class: 'pf-primary', text: 'Switch everyone to ' + title, onclick: async () => {
          if (switching) return; switching = true; go.disabled = true;
          const ov = overlay; ov.dataset.pending = '1';
          const payload = { action: 'switchGame', ...owner, version: current.version, game, confirm: true, requestId: uid() }; delete payload.api;
          try {
            let result;
            // Retrying exactly the same request recovers an already-completed switch.
            for (let attempt = 0; attempt < 2; attempt++) {
              try {
                const r = await real(owner.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(10000) });
                result = await r.json(); if (!r.ok) throw Object.assign(Error(result.error || 'Please retry.'), { status: r.status }); break;
              } catch (e) { if (attempt || e.status && e.status !== 503) throw e; }
            }
            followSwitch(result, owner);
          } catch (e) { confirmError.textContent = e.message || 'Connection lost. Reload and retry; your seat is saved.'; }
          finally { switching = false; go.disabled = false; delete ov.dataset.pending; }
        } });
        modal('Switch to ' + title + '?', el('p', { text: live ? 'This ends the current game without awarding unfinished results. Everyone still in the room moves to a fresh lobby.' : 'Everyone still in the room moves to a fresh lobby together.' }),
          el('p', { text: 'Names, seats and Crowns stay with you. Game progress and roles reset. The room code stays the same unless it is already in use in that game.' }),
          people.length < min ? el('p', { text: title + ' needs ' + min + ' players to start. You can invite more friends in the new lobby.' }) : null,
          el('button', { type: 'button', class: 'pf-ghost', text: 'Cancel', onclick: close }), go, confirmError);
      } }, el('b', { text: title }), el('small', { text: reason || min + '–' + max + ' players' })));
    }
    modal('Switch game', el('p', { text: 'Bring everyone to another game. Only the host can switch.' }), list, error);
  }

  // ---------- small art ----------
  function avatar(key, bd = '', acc = '', size = 40) {
    const inner = window.AvatarArt.el(key, acc);
    return el('span', { class: 'pf-av' + (['chronarch', 'oni', 'lotus', 'sunfox','seraph','leviathan','mermaid','moongoddess'].includes(key) ? ' immortal' : '') + (bd ? ' pf-bd pf-bd-' + bd : ''), style: `--s:${size}px;--ring-pad:${Math.min(10,Math.max(1.5,size*.075))}px`, 'aria-hidden': 'true' }, inner);
  }
  function previewButton(face, key, acc) {
    return el('button', { type:'button', class:'pf-view3d', 'aria-label':'Preview ' + cap(key) + (acc ? ' with ' + cap(acc) : '') + ' in 3D',
      onclick: () => previewAvatar(key, acc) }, face);
  }
  async function previewAvatar(key, acc = '') {
    if (!AvatarArt.has(key) || document.querySelector('.pf-model')) return;
    const displayName = key === 'spadeking' ? gemText('King of Spades','黑桃国王','黑桃國王') : itemNames()[key] || cap(key);
    const note = el('small', { role:'status', text:'Loading 3D…' });
    const closeButton = el('button', { type:'button', class:'pf-model-close', 'aria-label':'Close preview', text:'×' });
    const dialog = el('dialog', { class:'pf-model', 'aria-label':displayName + ' preview' },
      el('div', { class:'pf-model-title' }, el('strong', { text:displayName }), closeButton),
      el('div', { class:'pf-model-stage' }, avatar(key,'',acc,156), el('canvas', { 'aria-label':cap(key) })),
      note, el('div', { class:'pf-model-controls' }, ...['Idle','Walk','Jump','Celebrate'].map(name =>
        el('button', { type:'button', 'data-motion':name, text:name }))));
    document.body.append(dialog);
    const close = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    dialog.onclick = e => { if (e.target === dialog) close(); };
    dialog.onkeydown = e => { e.stopPropagation(); if(e.key === 'Escape'){e.preventDefault();close();} };
    closeButton.onclick = close;
    dialog.showModal();
    try {
      const studio = await import('/avatars3d/studio.js');
      if (!dialog.open) return;
      await studio.preview(dialog, key, acc);
      note.textContent = 'Drag to turn';
    } catch {
      note.textContent = '3D preview unavailable';
    }
  }
  if (!window.EmoteArt) { const s = document.createElement('script'); s.src = '/emote-art.js'; document.head.append(s); }
  const emoteArt = (k) => (window.EmoteArt?.has(k) ? window.EmoteArt.el(k, 36) : TAG[k] ? el('b', { class: 'pf-tag', text: TAG[k] }) : el('span', { class: 'pf-emo', text: EMO[k] || '🙂' }));
  function toast(text, icon) {
    let lane = document.getElementById('pf-toasts'); if (!lane) { lane = el('div', { id: 'pf-toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(lane); }
    while (lane.children.length > 3) lane.firstChild.remove();
    const t = el('div', { class: 'pf-toast' }, icon || null, el('span', { text })); lane.append(t); setTimeout(() => t.remove(), 4200);
  }
  const wallet = () => (st?.social ? st.social.wallet : account ? { pts: account.pts, owned: account.owned, gifts: account.gifts, eq: account.eq, account: true } : null);
  const catalog = () => st?.social?.prices || config?.catalog;

  // ---------- sign-in ----------
  let overlay = null, pageLock = null, returnFocus = null;
  function lockPage() {
    if(pageLock)return;
    const props=['position','top','left','right','width'];
    pageLock={x:scrollX,y:scrollY,styles:props.map(k=>[k,document.body.style.getPropertyValue(k),document.body.style.getPropertyPriority(k)])};
    returnFocus=document.activeElement;
    Object.assign(document.body.style,{position:'fixed',top:-pageLock.y+'px',left:'0',right:'0',width:'100%'});
    document.body.classList.add('pf-lock');document.documentElement.classList.add('pf-page-lock');
  }
  function close() {
    pendingAppLogin = null;
    overlay?.shopObserver?.disconnect();overlay?.remove();overlay=null;
    if(pageLock){
      const saved=pageLock;pageLock=null;
      saved.styles.forEach(([k,value,priority])=>value?document.body.style.setProperty(k,value,priority):document.body.style.removeProperty(k));
      document.body.classList.remove('pf-lock');document.documentElement.classList.remove('pf-page-lock');
      window.scrollTo({left:saved.x,top:saved.y,behavior:'instant'});
      if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});returnFocus=null;
    }
  }
  function dismissModal() {
    if(overlay?.dataset.pending)return;
    if(overlay?.onDismiss)overlay.onDismiss();else close();
  }
  function modal(title, ...body) {
    // Replacing a popup keeps the original page position locked throughout.
    pendingAppLogin = null;
    lockPage();overlay?.shopObserver?.disconnect();overlay?.remove();
    overlay = el('div', { class: 'pf-ov', onclick: (e) => { if (e.target === overlay) dismissModal(); } }, el('div', { class: 'pf-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': title,tabindex:-1 },
      el('div', { class: 'pf-head' }, el('h2', { text: title }), el('button', { type: 'button', class: 'pf-x', 'aria-label': 'Close', onclick: dismissModal, text: '✕' })), ...body));
    if (['Your account','Your Profile','Settings','Players','Scan to join','Copy Link','Friends'].includes(title))
      overlay.classList.add('pf-porcelain');
    if (['Players','Scan to join','Copy Link'].includes(title)) overlay.classList.add('pf-sharing');
    overlay.close = dismissModal; // Crown Clash routes Escape to the top overlay’s close handler.
    document.body.append(overlay);overlay.querySelector('.pf-box').focus({preventScroll:true});return overlay;
  }
  // A script tag can still be loading or have failed on an earlier visit.
  const loadingScripts = new Map();
  function script(src, ready) {
    if (ready()) return Promise.resolve();
    if (loadingScripts.has(src)) return loadingScripts.get(src);
    const task = new Promise((resolve, reject) => {
      const tag = el('script', { src, async: true });
      const timer = setTimeout(failed, 12000);
      function failed() {
        clearTimeout(timer);
        tag.remove();
        reject(Error('Sign-in library unavailable'));
      }
      tag.onerror = failed;
      tag.onload = () => { clearTimeout(timer); ready() ? resolve() : failed(); };
      document.head.append(tag);
    }).finally(() => loadingScripts.delete(src));
    loadingScripts.set(src, task);
    return task;
  }
  function setBusy(on) {   // full-dialog spinner while the server verifies the sign-in
    const box = overlay?.querySelector('.pf-box'); if (!box) return;
    box.querySelector('.pf-busy')?.remove(); box.removeAttribute('aria-busy');
    if (on) { box.setAttribute('aria-busy', 'true'); box.append(el('div', { class: 'pf-busy', role: 'status' }, el('i', { class: 'pf-spin', 'aria-hidden': 'true' }), el('span', { text: 'Signing you in…' }))); }
  }
  // A WebView popup launched via Linking has no opener. Start the entire
  // provider flow in the phone browser and redeem the result in this view.
  const appParams = new URLSearchParams(location.search);
  const appMode = PAGE === 'arcade' && appParams.get('appLogin');
  const appLoginPage = appMode === 'auto' || appMode === '1';
  const embeddedGame = /GameRoomMobile\/|; wv\)/.test(navigator.userAgent) ||
    (/AppleWebKit.*Mobile\//.test(navigator.userAgent) && !/Safari\//.test(navigator.userAgent));
  const appLoginPath = '/?games=1&appLogin=1';
  // Old launchers used a fragment. New automatic requests stay distinct
  // from manual sign-in even if the browser drops part of the URL.
  const appChallenge = appMode === 'auto' ? appParams.get('challenge') :
    appMode === '1' && /^#auto=([a-f0-9]{64})$/.exec(location.hash)?.[1];

  function loginBridge() {
    // WKWebView can omit the custom application name. Check at tap time
    // because the native bridge may be installed after this script runs.
    if (!window.gameRoomAuth && !embeddedGame) return null;
    const bridge = window.ReactNativeWebView?.postMessage ? window.ReactNativeWebView :
      window.webkit?.messageHandlers?.ReactNativeWebView;
    return typeof bridge?.postMessage === 'function' ? bridge : null;
  }
  const supportsSignInLink = () => window.gameRoomAuth === 3 || navigator.userAgent.includes('GameRoomMobile/3');
  let pendingAppLogin;
  const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');

  async function startAppLogin(provider) {
    const status = el('p', { role: 'status', text: 'Continue in the sign-in sheet. You’ll return here automatically.' });
    const retry = el('button', { type: 'button', text: 'Try again', class: 'pf-login-retry', hidden: true, onclick: () => startAppLogin(provider) });
    const fallback = el('button', { type: 'button', class: 'pf-ghost', hidden: true, text: 'Use a code instead', onclick: openAppLogin });
    const spinner = el('div', { class: 'pf-spin', 'aria-hidden': 'true' });
    const dialog = modal('Sign in', spinner, status, retry, fallback);
    dialog.classList.add('pf-app-signin');
    const link = el('a', { class: 'pf-app-browser', target: '_blank', rel: 'noopener noreferrer', text: 'Open sign-in sheet' });
    const failed = text => {
      spinner.remove();
      link.remove();
      status.textContent = text;
      retry.hidden = false;
      fallback.hidden = false;
    };
    try {
      // Only this WebView holds the verifier. It never goes into a browser URL.
      const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
      const state = hex(new Uint8Array(digest));
      if (!dialog.isConnected) return;
      if (provider === 'google') {
        const result = await api({
          action: 'beginAppGoogle', challenge: state,
          consent: { accepted:true, age:true, version:config.consentVersion },
        }, AbortSignal.timeout(10000));
        if (!dialog.isConnected) return;
        if (!result.ready) return failed('Could not start Google sign-in.');
      }
      pendingAppLogin = { state, dialog, async finish(code) {
        if (!code) return failed('Sign-in didn’t finish. You can try again.');
        link.remove();
        status.textContent = 'Signing you in…';
        status.before(spinner);
        try {
          const result = await api({ action: 'redeemAppCode', code, verifier }, AbortSignal.timeout(20000));
          if (!result.account) throw Error('Sign-in did not finish. Try again.');
          completeLogin(result, dialog.isConnected);
        } catch (error) {
          failed(error.name === 'TimeoutError' ? 'Sign-in timed out. Refresh to check your account.' : error.message);
        }
      } };
      const showLink = () => {
        if (!dialog.isConnected || pendingAppLogin?.state !== state) return;
        spinner.remove();
        status.textContent = 'Tap below to continue. The sign-in sheet will return you to this game.';
        link.href = '/?games=1&appLogin=auto&challenge=' + state;
        status.after(link);
      };
      const bridge = loginBridge();
      if (supportsSignInLink()) {
        if (!bridge) return showLink();
        // A user tap on the link uses the native window handler independently
        // of the message channel. Keep the same pending verifier for both.
        setTimeout(showLink, 2500);
      }
      bridge.postMessage('login:' + state);
    } catch {
      pendingAppLogin = null;
      failed('Couldn’t open the sign-in sheet.');
    }
  }

  window.addEventListener('game-room-auth', event => {
    const attempt = pendingAppLogin;
    if (!attempt || event.detail?.state !== attempt.state) return;
    pendingAppLogin = null;
    if (attempt.dialog.isConnected) attempt.finish(event.detail.code);
  });

  function returnToApp(code) {
    const href = 'krankspwns://auth/complete#state=' + appChallenge + '&code=' + encodeURIComponent(code);
    modal('Returning to your game',
      el('p', { text: 'If the sign-in sheet stays open, tap below.' }),
      el('a', { class: 'pf-app-browser', href, text: 'Return to the game' }));
    location.replace(href);
  }

  function showAppCode(code) {
    const field = el('input', { type: 'text', class: 'pf-app-code', readonly: true, 'aria-label': 'Your sign-in code' });
    field.value = code;
    field.onclick = () => field.select();
    const copy = el('button', { type: 'button', text: 'Copy code', onclick: async () => {
      try {
        await navigator.clipboard.writeText(field.value);
        copy.textContent = 'Copied · Return to the app';
      } catch {
        field.focus();
        field.select();
        copy.textContent = 'Select Copy on your phone';
      }
    } });
    const note = el('p', { role: 'status', text: 'Return to The Game Room in Expo Go and paste this code within 2 minutes. Never share it.' });
    modal('Your app sign-in code', note, field, copy);
    setTimeout(() => {
      field.value = '';
      field.hidden = copy.hidden = true;
      note.textContent = 'Code expired. Sign in again to get a new code.';
    }, 120000);
  }

  function openAppLogin() {
    const field = el('input', {
      type: 'text', class: 'pf-app-code', 'aria-label': 'Sign-in code', placeholder: 'Paste sign-in code',
      autocomplete: 'off', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false',
    });
    const error = el('p', { class: 'pf-err', role: 'alert', hidden: true });
    const submit = el('button', { type: 'button', text: 'Finish sign-in', disabled: true, onclick: async () => {
      const code = field.value.trim();
      if (submit.disabled || !code) return;
      submit.disabled = field.disabled = true;
      submit.textContent = 'Signing in…';
      error.hidden = true;
      try {
        const result = await api({ action: 'redeemAppCode', code }, AbortSignal.timeout(20000));
        if (!result.account) throw Error('Could not finish sign-in. Please try again.');
        field.value = '';
        completeLogin(result, field.isConnected);
      } catch (e) {
        error.textContent = e.name === 'TimeoutError' ? 'Sign-in timed out. Refresh to check your account.' : e.message;
        error.hidden = false;
        submit.disabled = field.disabled = false;
        submit.textContent = 'Finish sign-in';
      }
    } });
    field.oninput = () => { submit.disabled = !field.value.trim(); };
    modal('Sign in to the app',
      el('p', { class: 'pf-note', text: 'Choose your account in your phone’s browser. Copy the one-time code, then come back here.' }),
      el('a', { class: 'pf-app-browser', href: appLoginPath, target: '_blank', rel: 'noopener noreferrer', text: 'Open sign-in in browser ↗' }),
      field, error, submit,
      el('small', { class: 'pf-fine', text: 'Only use a code you generated yourself. It expires in 2 minutes.' }));
  }

  function completeLogin(j, dismiss) {
    account = j.account;
    sfx('good');
    if (dismiss) close();
    renderChip();
    relink();
    toast(j.created ? `Welcome! You start with ${config.startWp} C.` : 'Signed in.', '👋');
    if (seat) toast('This seat now plays on your account, so Crowns you earn here is banked to it.', 'ℹ️');
  }
  async function finishLogin(provider, idToken, nonce, ui) {
    if (!ui.current(nonce) || !ui.consent() || ui.busy) return;
    ui.busy = true;
    ui.status.hidden = true;
    setBusy(true); ui.error.hidden = true;
    try {
      const j = await api({
        action: ui.forApp ? 'appLogin' : 'login', provider, idToken, nonce,
        challenge: ui.forApp && appChallenge ? appChallenge : undefined,
        consent: { accepted: true, age: true, version: config.consentVersion },
      }, AbortSignal.timeout(20000));
      if (ui.forApp && j.code) {
        if (ui.current(nonce)) {
          if (appChallenge) returnToApp(j.code);
          else showAppCode(j.code);
        }
        return;
      }
      if (!j.account) throw Error('Sign-in did not finish. Please try again.');
      completeLogin(j, ui.current(nonce));
    } catch (e) {
      if (!ui.current(nonce)) return;
      ui.busy = false;
      setBusy(false);
      sfx('error');
      ui.showError(e.name === 'TimeoutError' ? 'Sign-in timed out. Please try again.' : e.message);
      await prepare(ui);
    }
  }
  // the room keeps its own record of whose seat this is: tell it when the player signs in or out
  const relink = async () => { if (seat && st?.social) { try { await roomAct('relink'); } catch {} renderChip(); } };
  async function prepare(ui) {
    ui.nonce = '';
    ui.sync();
    ui.retry.hidden = true;
    ui.switchMode = false;
    ui.gbox.replaceChildren();
    ui.status.hidden = false;
    ui.status.textContent = 'Loading sign-in…';
    try {
      const { nonce } = await api({ action: 'nonce' }, AbortSignal.timeout(10000));
      if (!ui.error.isConnected) return;
      if (!nonce) throw Error();
      ui.nonce = nonce;
      ui.sync();
      if (!config.google) return;
      await script('https://accounts.google.com/gsi/client', () => window.google?.accounts?.id?.renderButton);
      if (!ui.current(nonce) || ui.busy) return;
      const gis = window.google.accounts.id;
      gis.initialize({
        client_id: config.google, nonce, ux_mode: 'popup',
        use_fedcm_for_button: ui.fedcm,
        callback: response => finishLogin('google', response.credential, nonce, ui),
      });
      gis.renderButton(ui.gbox, {
        theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'pill',
        width: Math.min(400, Math.max(200, Math.round(ui.gbox.parentElement.clientWidth))),
        logo_alignment: 'center',
        click_listener: () => {
          if (!ui.current(nonce) || ui.busy || !ui.consent()) return;
          ui.error.hidden = true;
          ui.status.textContent = ui.fedcm ? 'Choose your Google account. If nothing opens, try popup mode below.' :
            'Check for the Google window. If it didn’t open, allow pop-ups for this site and try again.';
          ui.status.hidden = false;
        },
      });
      // An iframe can be blocked before Google ever fires its click listener.
      ui.switchMode = !!window.IdentityCredential;
      ui.retry.textContent = !ui.switchMode ? 'Reload Google sign-in' :
        ui.fedcm ? 'Google not opening? Try popup mode' : 'Try Google’s browser chooser';
      ui.retry.hidden = false;
    } catch {
      if (!ui.error.isConnected) return;
      ui.showError(ui.nonce ? 'Google sign-in couldn’t load. Check your connection or content blocker.' : 'Couldn’t start sign-in. Check your connection and try again.');
      ui.retry.textContent = 'Retry sign-in';
      ui.retry.hidden = false;
    } finally {
      ui.status.hidden = true;
    }
  }
  async function openLogin(forApp = false) {
    if (!config?.enabled) return toast('Sign-in is not switched on yet.', '⚠️');
    const inApp = forApp !== true && !!(loginBridge() || supportsSignInLink());
    if (forApp !== true && !inApp) {
      if (embeddedGame || window.gameRoomAuth) {
        if (/Android/.test(navigator.userAgent) && !window.gameRoomAuth) return openAppLogin();
        return modal('Update the mobile app',
          el('p', { text: 'This copy can’t open the sign-in sheet. Start mobile 1.0.3 or later on your Mac and scan its QR code in Expo Go.' }),
          el('button', { type: 'button', class: 'pf-ghost', text: 'Use a code instead', onclick: openAppLogin }));
      }
    }
    const a = el('input', { type: 'checkbox', id: 'pf-c1' }), b = el('input', { type: 'checkbox', id: 'pf-c2' });
    const buttons = el('div', { class: 'pf-providers' });
    const hint = el('p', { class: 'pf-hint', text: 'Tick both boxes to continue' });
    const ui = {
      forApp: forApp === true, nonce: '', fedcm: !!window.IdentityCredential,
      error: el('p', { class: 'pf-err', role: 'alert', hidden: true }),
      status: el('p', { class: 'pf-hint', role: 'status', hidden: true }),
      gbox: el('div', { class: 'pf-gbox' }),
      retry: el('button', { type: 'button', class: 'pf-login-retry', hidden: true }),
      consent: () => a.checked && b.checked,
      current: nonce => !!nonce && ui.error.isConnected && nonce === ui.nonce,
      showError(message) { ui.error.textContent = message; ui.error.hidden = false; },
      sync() {
        const on = ui.consent() && (inApp || !!ui.nonce);
        buttons.classList.toggle('off', !on);
        buttons.inert = !on;
        buttons.setAttribute('aria-disabled', String(!on));
        hint.hidden = ui.consent();
      },
    };
    ui.retry.onclick = () => {
      if (ui.busy) return;
      if (ui.switchMode) ui.fedcm = !ui.fedcm;
      ui.error.hidden = true;
      prepare(ui).then(() => {
        if (ui.consent() && ui.switchMode && !ui.busy && ui.current(ui.nonce)) {
          ui.status.textContent = 'Click Continue with Google again.';
          ui.status.hidden = false;
        }
      });
    };
    a.onchange = b.onchange = ui.sync;
    if (config.google && inApp) {
      const google = el('button', { type:'button', class:'pf-app-google', text:'Continue with Google',
        onclick: () => { if (ui.consent()) startAppLogin('google'); } });
      buttons.append(google);
    } else if (config.google) buttons.append(ui.gbox);
    if (config.apple) buttons.append(el('button', { type: 'button', class: 'pf-apple', onclick: async () => {
      if (inApp && ui.consent()) return startAppLogin('apple');
      const nonce = ui.nonce;
      if (!ui.consent() || !nonce || ui.busy) return;
      try { await script('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js', () => window.AppleID?.auth);
        if (!ui.current(nonce)) return;
        AppleID.auth.init({ clientId: config.apple, scope: '', redirectURI: location.origin + '/', state: 'kp', nonce, usePopup: true });
        const r = await AppleID.auth.signIn(); await finishLogin('apple', r.authorization.id_token, nonce, ui);
      } catch (e) { if (e && e.error !== 'popup_closed_by_user') { ui.error.textContent = 'Apple sign-in did not finish.'; ui.error.hidden = false; } }
    }, text: ' Continue with Apple' }));
    const perk = (icon, title, text) => el('li', {}, el('span', { class: 'pf-perk', text: icon }), el('div', {}, el('b', { text: title }), el('small', { text })));
    const ov = modal('',
      el('section', { class: 'pf-login-hero' },
        el('div', { class: 'pf-logo', 'aria-hidden': 'true' }, ...['🃏', '🏆', '🎁'].map((t) => el('span', { text: t }))),
        el('h2', { text: ui.forApp ? 'Sign in to The Game Room' : 'Join the Game Room' }), el('p', { text: ui.forApp && appChallenge ? 'Choose your account to return to the game automatically.' : ui.forApp ? 'Sign in to get a private code for your app. Never share this code.' : 'One account for every game. Your Crowns and style go wherever you play.' })),
      ui.forApp ? null : el('ul', { class: 'pf-perks' },
        perk('🏆', 'Keep your Crowns', 'Earn Crowns by winning with friends and spend it in any game'),
        perk('🎨', 'Your own style', 'Avatars, borders and accessories are yours in every game'),
        perk('🎁', 'Gifts & reactions', 'Your gifts follow you from room to room')),
      el('section', { class: 'pf-consent' },
        el('label', { class: 'pf-check', for: 'pf-c1' }, a, el('span', {}, 'I have read the ', el('a', { href: '/privacy.html', target: '_blank', rel: 'noopener', text: 'Privacy Notice' }), ' and agree to my data being used as it describes.')),
        el('label', { class: 'pf-check', for: 'pf-c2' }, b, el('span', { text: 'I am 13 or older, or a parent or guardian agrees for me.' }))),
      buttons, hint, ui.status, ui.error, ui.retry,
      el('p', { class: 'pf-fine', text: 'We keep no name, email or photo from Google or Apple. Download or delete your data any time.' }),
      ui.forApp ? null : el('div', { class: 'pf-or' }, el('span', { text: 'or' })),
      ui.forApp ? null : el('button', { type: 'button', class: 'pf-ghost pf-guest', onclick: close, text: 'Play as a guest' }),
      ui.forApp ? null : el('p', { class: 'pf-fine', text: 'Guests earn Crowns inside a room, but they are lost when they leave the room or change game.' }));
    ov.querySelector('.pf-head')?.remove();
    ov.querySelector('.pf-box').prepend(el('button', { type: 'button', class: 'pf-x pf-x-float', 'aria-label': 'Close', onclick: close, text: '✕' }));
    if (inApp) ui.sync();
    else await prepare(ui);
  }

  // ---------- account ----------
  function masterBadge(compact = true) {
    const label = gemText('Game Master','游戏大师','遊戲大師');
    return el('span', {class:'pf-master-badge', title:label, 'aria-label':label}, compact ? 'GM' : label);
  }
  function privateAvatar(eq) {
    const key = 'spadeking', active = eq.av === key;
    const title = gemText('King of Spades','黑桃国王','黑桃國王');
    const use = el('button', {type:'button', disabled:active, text:active ? gemText('In use','使用中') : gemText('Use','使用'),
      onclick:async () => {
        const owner = account?.id;
        if (!owner || use.disabled) return;
        use.disabled = true;
        use.setAttribute('aria-busy','true');
        use.replaceChildren(el('i',{class:'pf-spin'}));
        try {
          const args = {kind:'av', key}, signal = window.AbortSignal?.timeout?.(15000);
          if (st?.social?.wallet?.account && seat) await roomAct('equip',args,signal);
          else {
            const result = await api({action:'equip',...args},signal);
            if (account?.id !== owner) return;
            account = result.account;
          }
          renderChip();
          if (use.isConnected && account?.id === owner) openAccount();
        } catch (e) {
          use.disabled = false;
          use.removeAttribute('aria-busy');
          use.textContent = gemText('Use','使用');
          toast(e.message,'⚠️');
        }
      }});
    const preview = previewButton(avatar(key,eq.bd,eq.acc,60),key,eq.acc);
    preview.setAttribute('aria-label',title + ' · 3D');
    return el('section',{class:'pf-master-card'},preview,
      el('div',{},masterBadge(false),el('strong',{text:title})),use);
  }
  const friendIcon = () => el('img',{class:'pf-friend-icon',src:'/game-art/friends.webp',alt:'',width:32,height:32});
  // Only an explicit Accept in this tab may auto-join. Ordinary links still
  // show the entrance and cannot trigger an automatic admission.
  const pendingKey = 'pf-accepted-invite';
  let accepted,joiningInvite;
  try {
    const intent = JSON.parse(sessionStorage.getItem(pendingKey));
    if (intent && intent.game===PAGE && intent.room===new URLSearchParams(location.search).get('room')
        && intent.until>Date.now()) accepted=joiningInvite=intent;
    sessionStorage.removeItem(pendingKey);
  } catch {}
  function roomJoined(code) {
    // Keep the invite until admission succeeds.
    if (joiningInvite?.room===code && joiningInvite.owner===account?.id) {
      const {friend,expires}=joiningInvite;
      joiningInvite=null;
      api({action:'friends',op:'dismiss',friend,expires}).then(checkFriends).catch(()=>{});
    }
  }
  function joinAccepted(join) {
    if (!accepted) return;
    const intent=accepted;
    accepted=null;
    const start=()=>{
      if (account?.id===intent.owner) join(intent.room, intent.locked, account.nick || 'Player', {friend:intent.friend,expires:intent.expires});
    };
    if (config) queueMicrotask(start);
    else window.addEventListener('platform-account-change',start,{once:true});
  }
  let friendCount = 0, friendOwner, checkingFriends = false;
  function showFriendCount(n) {
    friendCount = n;
    const profile = dock?.querySelector('[aria-label="Friends"]') || dock?.querySelector('[aria-label="Profile"]');
    if (profile) {
      if (n) profile.dataset.friends = n;
      else delete profile.dataset.friends;
    }
    const entry = overlay?.querySelector('.pf-friends-entry span');
    if (entry) entry.textContent = n ? n + ' new' : 'Requests & invites';
  }
  async function checkFriends() {
    if (!config?.friends || !account || document.hidden || checkingFriends || appLoginPage ||
        (switchState && switchState.phase !== 'lobby')) return;
    const owner = account.id;
    checkingFriends = true;
    try {
      const pending = joiningInvite?.owner===owner ? 1 : 0;
      const {count} = await api({action:'friends',op:'count'});
      if (account?.id !== owner || !Number.isInteger(count)) return;
      if (overlay?.querySelector('.pf-friends') && !overlay.querySelector('dialog[open]') &&
          (count!==friendCount || !overlay.querySelector('.pf-friend-list :focus'))) overlay.querySelector('.pf-refresh')?.click();
      else if (count > friendCount + pending) toast('New friend request or room invite · Open Friends','✉');
      showFriendCount(count);
    } catch { /* Opening Friends retries and shows any connection error. */ }
    finally { checkingFriends = false; }
  }
  setInterval(checkFriends, 30000);
  document.addEventListener('visibilitychange',checkFriends);
  // Static artwork only. Player-supplied labels always go into text nodes.
  const socialArt = {
    people:'<circle cx="16.5" cy="8" r="4" opacity=".62"/><path opacity=".62" d="M12 20v-7q10-3 11 5a2 2 0 0 1-2 2Z"/><circle cx="8" cy="7" r="4.5"/><path d="M1 18q.5-5.5 7-5.5t8 6Q16 21 14 21H3q-2 0-2-3"/>',
    add:'<circle cx="8" cy="7" r="4.5"/><path d="M1 18q.5-5.5 7-5.5t7.5 6Q16 21 14 21H3q-2 0-2-3"/><path stroke="currentColor" stroke-width="3" d="M18.5 6v8m-4-4h8"/>',
    mail:'<rect x="2" y="4.5" width="20" height="15" rx="3" opacity=".55"/><path d="M2.4 6q.7-1.5 2.6-1.5h14q2 0 2.6 1.5l-8 6q-1.6 1-3.2 0Z"/>',
    recent:'<g fill="none" stroke="currentColor" stroke-width="2.6"><path d="M3 9a9.3 9.3 0 1 1 1 8M2.5 4v5h5"/><path d="M12 7v5l4 2" opacity=".8"/></g>',
    refresh:'<path fill="none" stroke="currentColor" stroke-width="2.6" d="M21 9a9 9 0 1 0 0 6M21 4v5h-5"/>',
    invite:'<path d="M2 10 21 2q1.5-.5 1 1L15 22l-5-8L20 4 8 12.5Z"/><path opacity=".55" d="M8 12.5 20 4 10 14l1 3-3 3Z"/>',
    copy:'<rect x="2" y="6" width="14" height="16" rx="3" opacity=".55"/><rect x="7" y="2" width="14" height="16" rx="3"/>',
    yes:'<path d="m4 12 5 5 11-11" fill="none" stroke="currentColor" stroke-width="3.8"/>',
    no:'<path d="m6 6 12 12M6 18 18 6" stroke="currentColor" stroke-width="3"/>',
    remove:'<circle cx="8" cy="7" r="4.5"/><path d="M1 18q.5-5.5 7-5.5t7.5 6Q16 21 14 21H3q-2 0-2-3"/><path stroke="currentColor" stroke-width="3" d="M14 10h8"/>'
  };
  function socialStyle(button,icon,tone) {
    button.classList.add('pf-action');
    button.dataset.tone=tone;
    const svg=button.querySelector('svg') || document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.innerHTML=socialArt[icon];
    button.prepend(svg);
    return button;
  }
  function socialButton(label,onclick,icon,tone='slate',kind='') {
    const button=el('button',{type:'button',class:kind,onclick,'aria-label':tone==='tool'?label:null},el('span',{text:label}));
    return socialStyle(button,icon,tone);
  }
  function openFriends(room) {
    closeInvite();
    closeTray();
    if (!account) return openProfile();
    const owner = account.id;
    const destination = room || (switchState?.phase==='lobby' ? switchSeat?.code : null);
    const status = el('p',{class:'pf-friend-status',role:'status'});
    const list = el('div',{class:'pf-friend-list'});
    const code = el('b',{'data-no-tr':'',text:'Loading…'});
    const input = el('input',{'aria-label':'Friend code',placeholder:'Friend code',maxlength:16,autocomplete:'off',spellcheck:'false'});
    function decisions(accept,reject) {
      return el('div',{class:'pf-decisions'},socialButton('Accept',accept,'yes','mint','pf-yes'),socialButton('Reject',reject,'no','rose','pf-no'));
    }
    const submit=socialButton('Add friend',null,'add','gold');
    submit.type='submit';
    const form = el('form',{onsubmit:e=>{e.preventDefault();run('request',input.value);}},input,submit);
    const tabs=el('div',{class:'pf-social-tabs','aria-label':'Friends sections'});
    const root=el('section',{class:'pf-friends'},tabs,status,list);
    const ov=modal(destination ? 'Invite friends · '+destination : 'Friends',root);
    ov.classList.add('pf-social','pf-porcelain');
    const ownCode=el('div',{class:'pf-friend-code'},friendIcon(),
      el('div',{},el('small',{text:'MY FRIEND CODE'}),code),
      socialButton('Copy',()=>copyRoomText(code.textContent),'copy','slate','pf-ghost'));
    const sheet=el('dialog',{class:'pf-code-sheet','aria-label':'Add Friend'},
      el('header',{},el('strong',{text:'Add Friend'}),socialButton('×',()=>sheet.close(),'no','tool','pf-x')),
      ownCode,form,el('p',{role:'status'}));
    root.append(sheet);
    sheet.querySelector('.pf-x').setAttribute('aria-label','Close Add Friend');
    sheet.addEventListener('cancel',e=>e.stopPropagation());
    sheet.onkeydown=e=>e.stopPropagation();
    const add=socialButton('Add Friend +',()=>{
      sheet.querySelector('p').textContent='';
      sheet.showModal();input.focus();
    },'people','gold','pf-new-friend');
    const head=ov.querySelector('.pf-head');
    const close=head.querySelector('.pf-x');
    close.replaceChildren();
    close.setAttribute('aria-label','Close');
    socialStyle(close,'no','tool');
    head.insertBefore(add,head.querySelector('.pf-x'));
    let busy=false, selected, snapshot;
    const buttons=['Friends','Requests','Recent Players'].map((title,i)=>{
      const b=socialButton(title,()=>{selected=i;status.textContent='';if(snapshot)draw(snapshot);},['people','mail','recent'][i],'tab');
      b.setAttribute('aria-label',title);tabs.append(b);return b;
    });
    function draw(data) {
      snapshot=data;
      code.textContent=data.code.slice(0,5)+'-'+data.code.slice(5);
      const people=data.people, incoming=people.filter(p=>p.state==='incoming'), invites=people.filter(p=>p.invite);
      const count=incoming.length+invites.length;
      showFriendCount(count);
      if(selected==null)selected=count?1:0;
      buttons.forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(i===selected));
        b.querySelector('span').textContent=b.getAttribute('aria-label')+(i===1&&count?' · '+count:'');
      });
      list.replaceChildren();
      const cards=el('div',{class:'pf-cards'});
      function group(title,rows,render) {
        if(!rows.length)return;
        if(!cards.parentNode)list.append(cards);
        for(const p of rows){
          const portrait=el('button',{type:'button',class:'pf-portrait','aria-label':'View '+p.name,
            onclick:()=>playerProfile(null,p,()=>row.querySelector('.pf-action')?.click())},avatar(p.av,p.bd,p.acc,78));
          const row=el('div',{class:'pf-friend-row'},portrait,
            el('div',{class:'pf-friend-name'},el('b',{'data-no-tr':'',text:p.name}),
              el('small',{text:'#'+p.code?.slice(-5)})));
          render(row,p);
          if(title && !p.invite)row.querySelector('small').prepend(el('span',{class:'pf-kind',text:title}));
          const actions=el('div',{class:'pf-card-actions'});
          while(row.children.length>2)actions.append(row.children[2]);
          row.append(actions);
          cards.append(row);
        }
      }
      if(selected===0)group('',people.filter(p=>p.state==='friend').sort((a,b)=>Number(b.online)-Number(a.online)),(row,p)=>{
        row.querySelector('small').textContent=p.online?'● Online'+(p.game?' · '+SWITCH_GAMES[p.game][0]:''):'Offline';
        if(p.online)row.classList.add('pf-online');
        if(destination)row.append(socialButton('Invite',()=>run('invite',p.code),'invite','sky'));
        row.append(socialButton('Remove',()=>{
          if(confirm('Remove '+p.name+' from your friends?'))run('remove',p.code);
        },'remove','quiet','pf-ghost'));
      });
      if(selected===1){
        group('Game invites',invites,(row,p)=>{
          const inv=p.invite;
          row.querySelector('small').textContent=SWITCH_GAMES[inv.game][0]+' · '+inv.room+(inv.locked?' · Private':'');
          row.append(decisions(()=>run('open',p.code,inv),()=>run('dismiss',p.code,inv)));
        });
        group('Incoming',incoming,(row,p)=>row.append(decisions(()=>run('accept',p.code),()=>run('remove',p.code))));
        group('Sent',people.filter(p=>p.state==='outgoing'),(row,p)=>row.append(socialButton('Cancel',()=>run('remove',p.code),'no','slate','pf-ghost')));
      }
      if(selected===2)group('',data.recent || [],(row,p)=>{
        row.querySelector('small').textContent=SWITCH_GAMES[p.game][0];
        if(p.state==='outgoing')row.append(el('small',{text:'Request sent'}));
        else if(p.state==='incoming')row.append(socialButton('Accept',()=>run('recentAccept',p.ref),'yes','mint'));
        else row.append(socialButton('Add Friend',()=>run('recentRequest',p.ref),'add','sky'));
      });
      if(!list.childElementCount)list.append(el('p',{class:'pf-note',text:[
        'Use Add Friend + to share your code or enter a friend’s code.',
        'No pending requests or invitations.',
        'Signed-in players you played with in the last 7 days appear here until you become friends.'
      ][selected]}));
    }
    async function run(op,friend,invite) {
      if (busy || account?.id!==owner) return;
      busy = true;
      status.textContent = op==='list' ? 'Loading friends…' : 'Please wait…';
      root.setAttribute('aria-busy','true');
      try {
        const data = await api({action:'friends',op,friend,ref:op.startsWith('recent')?friend:undefined,game:PAGE,room:destination,expires:invite?.expires});
        if (ov!==overlay || account?.id!==owner) return;
        if (op==='open') {
          status.textContent='';
          if (mobileGames && !mobileGames.includes(data.game)) {
            status.textContent='Open this game in your browser.'; return;
          }
          let previous;
          try { previous = JSON.parse(localStorage.getItem(SWITCH_GAMES[data.game][1])); } catch {}
          if (previous?.code && previous.code!==data.room && data.game==='reckoning') {
            if (!confirm('Opening this invite leaves Crown Clash room '+previous.code+'. Continue?')) return;
          } else if (switchSeat && !confirm('Leave this screen and open '+SWITCH_GAMES[data.game][0]+' room '+data.room+'?')) return;
          try {
            sessionStorage.setItem(pendingKey,JSON.stringify({...data,owner,friend,expires:invite.expires,locked:invite.locked,until:Math.min(invite.expires,Date.now()+60000)}));
          } catch { /* Storage disabled: the ordinary join screen still works. */ }
          location.assign('/'+data.game+'.html?room='+encodeURIComponent(data.room));
          return;
        }
        if(op==='request'||op==='recentRequest')selected=1;
        if(op==='accept'||op==='recentAccept')selected=0;
        draw(data);
        if(op==='request'){input.value='';sheet.close()}
        status.textContent = ({recentRequest:'Request sent',recentAccept:'Friend added',request:'Request sent',invite:'Invite sent · Valid for 10 minutes',accept:'Friend added'})[op] || '';
      } catch(e) {status.textContent=e.message;if(sheet.open)sheet.querySelector('p').textContent=e.message;}
      finally {busy=false;root.removeAttribute('aria-busy');}
    }
    ov.querySelector('.pf-head').insertBefore(socialButton('Refresh',()=>run('list'),'refresh','tool','pf-refresh'),ov.querySelector('.pf-x'));
    run('list');
  }
  function openAccount() {
    const eq = account.eq || {}, a = window.GameAudio, prefs = a?.prefs() || {};
    const run = (fn) => async () => { try { await fn(); } catch (e) { toast(e.message, '⚠️'); } };
    const name = el('b', {class:'pf-name',text:account.nick || 'Player'});
    const nick = el('input', {type:'text',maxlength:12,value:account.nick || '',placeholder:'Pick a nickname','aria-label':'Nickname',onkeydown:e=>{if(e.key==='Escape'){e.stopPropagation();cancelEdit();}}});
    const cancelEdit = () => { editor.hidden=true; nameRow.hidden=false; edit.focus(); };
    const edit = el('button', {type:'button',class:'pf-edit','aria-label':'Edit Nickname',text:'Edit',onclick:()=>{nick.value=account.nick || '';nameRow.hidden=true;editor.hidden=false;nick.focus();nick.select();}});
    const nameRow = el('div',{class:'pf-name-row'},name,edit);
    const save = el('button',{type:'submit',class:'pf-small',text:'Save'});
    const editor = el('form',{class:'pf-name-editor',hidden:true,onsubmit:async e=>{
      e.preventDefault();if(save.disabled)return;save.disabled=true;
      try {account=(await api({action:'nick',nick:nick.value})).account;name.textContent=account.nick || 'Player';renderChip();cancelEdit();toast('Nickname saved.','✅');}
      catch(error){toast(error.message,'⚠️');}finally{save.disabled=false;}
    }},nick,el('div',{class:'pf-row'},save,el('button',{type:'button',class:'pf-ghost',text:'Cancel',onclick:cancelEdit})));
    const count = (o) => Object.values(o).reduce((n, v) => n + v.length, 0);
    const gifts = Object.values(account.gifts || {}).reduce((n, v) => n + Math.max(0, v), 0);
    const cap = config.dailyCap || 400, got = Math.min(cap, account.earnedToday || 0);
    const toggle = (label, hint, on, fn) => el('label', { class: 'pf-switch' }, el('span', {}, el('b', { text: label }), el('small', { text: hint })), el('input', { type: 'checkbox', checked: on ? true : undefined, onchange: (e) => fn(e.target.checked) }));
    const provider = account.provider === 'apple' ? ' Apple' : 'Google';
    modal('Your account',
      el('section', { class: 'pf-hero' }, previewButton(avatar(eq.av || 'cat', eq.bd, eq.acc, 84), eq.av || 'cat', eq.acc),
        el('div', { class: 'pf-who' }, nameRow, el('small', { text: 'Signed in with ' + provider })), editor),
      el('button',{type:'button',class:'pf-my-record',onclick:async e=>{
        const button=e.currentTarget, owner=account?.id;
        button.disabled=true;
        await refreshAccount();
        button.disabled=false;
        if(owner && button.isConnected && account?.id===owner)playerProfile(null,{
          name:account.nick||'Player',...account.eq,profile:account.profile,self:true
        });
      }},'My 3D profile & match stats'),
      el('button',{type:'button',class:'pf-friends-entry',onclick:()=>openFriends()},
        friendIcon(),'Friends',el('span',{text:friendCount ? friendCount+' new' : 'Requests & invites'})),
      account.gameMaster ? privateAvatar(eq) : null,
      el('section', { class: 'pf-wpcard' }, el('div', {}, el('small', { text: 'YOUR CROWNS' }), el('b', { class: 'pf-big', text: (account.pts??0).toLocaleString() })),
        el('div', { class: 'pf-meter', role: 'img', 'aria-label': got + ' of ' + cap + ' C earned today' }, el('i', { style: 'width:' + Math.round(got / cap * 100) + '%' }), el('small', { text: 'Earned today ' + got + ' / ' + cap }))),
      gemLink(),
      el('div', { class: 'pf-stats' },
        el('div', {}, el('b', { text: String(count({ a: account.owned.av }) + 20) }), el('small', { text: 'Avatars' })),
        el('div', {}, el('b', { text: String(account.owned.bd.length) }), el('small', { text: 'Borders' })),
        el('div', {}, el('b', { text: String(account.owned.acc.length) }), el('small', { text: 'Accessories' })),
        el('div', {}, el('b', { text: gifts > 9999 ? '9999+' : String(gifts) }), el('small', { text: 'Gifts' }))),
      el('div', { class: 'pf-cta' }, el('button', { type: 'button', class:'pf-customise', onclick: () => openShop() }, window.AvatarArt.tool('shop'), 'Customise Avatar')),
      el('p', { class: 'pf-note', text: 'Win games with other people to earn Crowns. Use them in the shop in any game.' }),
      a ? el('section', { class: 'pf-card' }, el('h3', { text: 'Sound' }),
        toggle('Sound effects', 'Taps, cards and reactions', prefs.sfx, (v) => a.setSfx(v)),
        a.game ? toggle('Background music', a.themeName() + ' theme', prefs.music, (v) => a.setMusic(v)) : null) : null,
      el('details', { class: 'pf-card pf-privacy' }, el('summary', {}, el('span',{text:'Privacy & Data'})),
        el('div',{class:'pf-privacy-content'},
        el('p', { class: 'pf-note', text: 'We keep your nickname, Crowns, items and consent record. No name, email or photo from ' + provider.trim() + '.' }),
        el('div', { class: 'pf-privacy-actions' },
          el('button', { type: 'button', class: 'pf-ghost', text: 'Download My Data', onclick: run(async () => {
            const j = await api({ action: 'export' }), url = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' }));
            el('a', { href: url, download: 'krankspwns-my-data.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
          }) }),
          el('button', { type: 'button', class: 'pf-danger', text: 'Delete My Account', 'data-account-action':'delete', onclick: () => confirmAccountAction('delete') })),
        el('p', { class: 'pf-fine' }, el('a', { href: '/privacy.html', target: '_blank', rel: 'noopener', text: 'Privacy Notice' }), ' · consent version ', account.consent?.version || ''))),
      el('div', { class: 'pf-row wrap pf-signout' },
        el('button', { type: 'button', class: 'pf-ghost', text: 'Sign out', 'data-account-action':'logout', onclick:()=>confirmAccountAction('logout') }),
        el('button', { type: 'button', class: 'pf-ghost', text: 'Sign out everywhere', 'data-account-action':'logoutAll', onclick:()=>confirmAccountAction('logoutAll') })));
  }

  function confirmAccountAction(action) {
    const deleting=action==='delete', everywhere=action==='logoutAll';
    const title=deleting?'Delete your account?':everywhere?'Sign out everywhere?':'Sign out?';
    const label=deleting?'Delete My Account':everywhere?'Sign out everywhere':'Sign out';
    const previousScroll=overlay?.querySelector('.pf-box').scrollTop || 0, privacyOpen=!!overlay?.querySelector('.pf-privacy')?.open;
    const cancel=()=>{
      openAccount();const box=overlay.querySelector('.pf-box');box.querySelector('.pf-privacy').open=privacyOpen;
      box.scrollTop=previousScroll;box.querySelector('[data-account-action="'+action+'"]').focus({preventScroll:true});
    };
    let pending=false;
    const error=el('p',{class:'pf-confirm-error',role:'alert',hidden:true});
    const input=deleting?el('input',{id:'pf-delete-confirm',type:'text',autocomplete:'off',autocapitalize:'off',spellcheck:'false','aria-label':'Type DELETE to confirm',placeholder:'DELETE',oninput:e=>{submit.disabled=e.target.value!=='DELETE';}}):null;
    const submit=el('button',{type:'submit',class:'pf-confirm-go'+(deleting?' pf-danger':''),text:label,disabled:deleting || undefined});
    const back=el('button',{type:'button',class:'pf-ghost',text:'Cancel',onclick:cancel});
    const form=el('form',{class:'pf-account-confirm',onsubmit:async e=>{
      e.preventDefault();if(pending || deleting && input.value!=='DELETE')return;
      pending=true;ov.dataset.pending='1';submit.disabled=true;back.disabled=true;if(input)input.disabled=true;error.hidden=true;
      try {
        await api({action,...(deleting?{confirm:'DELETE'}:{})});account=null;close();renderChip();
        if(!deleting)await relink();
        toast(deleting?'Your account and data were deleted.':everywhere?'Signed out on every device.':'Signed out.',deleting?'🗑️':'👋');
      } catch(e) {
        pending=false;delete ov.dataset.pending;submit.disabled=deleting && input.value!=='DELETE';back.disabled=false;if(input)input.disabled=false;
        error.textContent=e.message;error.hidden=false;
      }
    }},el('p',{class:'pf-note',text:deleting?'This permanently deletes your account, Royals, Crowns and items. Type DELETE to confirm.':everywhere?'This signs you out on every device. Your account, Crowns and items will stay saved.':'Sign out on this device? Your account, Crowns and items will stay saved.'}),
      deleting?el('label',{for:'pf-delete-confirm',text:'Type DELETE to confirm'}):null,input,error,el('div',{class:'pf-row'},back,submit));
    const ov=modal(title,form);ov.onDismiss=cancel;back.focus({preventScroll:true});
  }

  // ---------- shop ----------
  const designTiers = {
    '': 'basic', rose: 'basic', pine: 'basic',
    tide: 'rare', coral: 'rare', frost: 'rare',
    ember: 'epic', lotus: 'epic', viper: 'epic',
    astral: 'legendary', eclipse: 'legendary', sovereign: 'legendary',
  };
  function designPreview(kind, key) {
    return el('span', { class: 'cc-swatch', ['data-cc-' + kind]: key, 'aria-hidden': 'true' });
  }
  // Royals stay in the signed-in wallet. The room only receives the owned cosmetics.
  const gemText = (en, zh, zht = zh) => {
    const lang = document.documentElement.lang;
    return /^zh/i.test(lang) ? (/TW|HK|Hant/i.test(lang) ? zht : zh) : en;
  };
  const gemNames = () => ({
    solstice: gemText('Solstice', '日曜'),
    seraph: gemText('Seraph', '炽天使', '熾天使'),
    leviathan: gemText('Leviathan', '深海巨兽', '深海巨獸'),
  });
  const itemNames = () => ({
    ember:gemText('Ember','余烬','餘燼'),
    frost:gemText('Glacier','冰川','冰川'),
    jade:gemText('Jade','翡翠','翡翠'),
    firewing:gemText('Flame Wings','焰翼','焰翼'),
    icecrown:gemText('Frostspire','霜晶冠','霜晶冠'),
    laurel:gemText('Jade Laurel','翠玉桂冠','翠玉桂冠'),
    ...gemNames(), chronarch:gemText('Chronarch','时序之主','時序之主'), oni:gemText('Cinder Oni','烬火鬼王','燼火鬼王'),
    lotus:gemText('Lotus Queen','莲华女皇','蓮華女皇'), sunfox:gemText('Sun Fox','日曜灵狐','日曜靈狐'), solar:gemText('Solar','日冕'),
    prism:gemText('Prism','棱镜','稜鏡'), abyss:gemText('Abyss','深渊','深淵'),
    suncrest:gemText('Sun Crest','日曜冠'), aureole:gemText('Aureole','圣光环','聖光環'),
    tidehorns:gemText('Tide Horns','潮汐角'), astral:gemText('Celestial','星辰'),
    eclipse:gemText('Eclipse','月蚀','月蝕'), sovereign:gemText('Sovereign','帝王'),
    phoenix:gemText('Phoenix','凤凰','鳳凰'), shadowphoenix:gemText('Shadow Phoenix','暗影凤凰','暗影鳳凰'),
    moonwolf:gemText('Moon Wolf','月狼'), samurai:gemText('Samurai','武士'),
    thundertiger:gemText('Thunder Tiger','雷虎'), goldlion:gemText('Gold Lion','金狮','金獅'), reaper:gemText('Reaper','死神'),
    princess:gemText('Rose Princess','玫瑰公主'), fairy:gemText('Butterfly Fairy','蝴蝶仙子'),
    witch:gemText('Star Witch','星辰魔女'), popstar:gemText('Pop Star','流行歌星'),
    mermaid:gemText('Pearl Mermaid','珍珠人鱼','珍珠人魚'), moongoddess:gemText('Moon Goddess','月亮女神'),
  });
  const gemsLabel = () => gemText('Royals', '皇家币', '皇家幣');
  const immortalLabel = () => gemText('Immortal', '不朽');
  const tierLabel = tier => tier === 'legendary' ? gemText('Legendary', '传说', '傳說') : immortalLabel();
  function royalTier(kind, key) {
    return Object.keys(config?.gems?.tiers || {}).find(t => config.gems.tiers[t][kind]?.includes(key));
  }
  function royalButton(kind, key, before) {
    const tier = royalTier(kind, key);
    const price = config?.gems?.royalPrices?.[tier]?.[kind];
    return el('button', { type:'button', class:'pf-royal-buy', 'aria-label':price ? price + ' ' + gemsLabel() : gemsLabel(), onclick: () => {
      before?.();
      openGems('', kind, key);
    } }, el('span', {class:'pricepill',text: price ? price : gemsLabel()}));
  }
  const balance = () => (account?.gems || 0).toLocaleString() + ' ' + gemsLabel();
  function gemLink(before) {
    return el('button', { type: 'button', class: 'pf-gem-link', onclick: () => {
      if (before) before();
      openGems('', PAGE === 'reckoning' ? 'deck' : 'av');
    } }, el('strong', { text: gemText('Royal Shop', '皇家商店') }), el('span', { class: 'pf-gem-count', text: balance() }), '›');
  }

  // Keep the emblems decorative so each control has one readable, translated name.
  function royalIcon(key) {
    return el('i', { class:'pf-regalia-icon', 'data-emblem':key, 'aria-hidden':'true' });
  }
  // Keep every item in the DOM for swiping, keyboard navigation and deep links.
  function shopPages(ov,grid,initial=0) {
    ov.shopObserver?.disconnect();
    const pager=el('nav',{class:'pf-pages','aria-label':gemText('Shop pages','商店分页','商店分頁')});
    grid.after(pager);
    let page=-1, pages=0;
    function update() {
      if (!grid.clientHeight || !grid.isConnected) return;
      const count=Math.max(1,Math.round(grid.scrollHeight/grid.clientHeight));
      const index=Math.min(count-1,Math.round(grid.scrollTop/grid.clientHeight));
      if (page===index && count===pages) return;
      page=index; pages=count;
      pager.hidden=pages<=1;
      const focus=pager.contains(document.activeElement);
      const jump=(label,n,name)=>el('button',{type:'button',text:label,'aria-label':name,
        'aria-current':n===page && !name?'page':null,disabled:n<0||n>=pages,
        onclick:()=>{grid.scrollTop=n*grid.clientHeight;update();}});
      const first=Math.max(0,Math.min(page-1,pages-3));
      pager.replaceChildren(jump('‹',page-1,gemText('Previous page','上一页','上一頁')),
        ...Array.from({length:Math.min(3,pages)},(_,i)=>jump(String(first+i+1),first+i)),
        jump('›',page+1,gemText('Next page','下一页','下一頁')));
      if(focus)pager.querySelector('[aria-current]')?.focus({preventScroll:true});
    }
    grid.addEventListener('scroll',update,{passive:true});
    ov.shopObserver=new ResizeObserver(update);
    ov.shopObserver.observe(grid);
    grid.scrollTop=initial;
    update();
  }
  let gemBusy = false;
  async function openGems(message = '', initialKind = 'deck', initialKey = '') {
    if (!config?.gems?.tiers) await refreshAccount();
    const shop = config?.gems;
    if (!shop?.tiers) return toast(gemText('Shop unavailable. Try again.', '商店暂时无法使用。', '商店暫時無法使用。'), '⚠️');
    const view = el('div', { class: 'pf-gem-view', 'data-no-tr': '' });
    const ov = modal(gemText('Royal Shop', '皇家商店'), view);
    ov.classList.add('pf-gems','pf-midnight');
    ov.querySelector('h2').prepend(royalIcon('crown'));
    let kind = initialKind, selected = initialKey, notice = message;
    let tier = royalTier(kind, selected) || 'immortal';
    const terms = el('a', { href: '/privacy.html#gems', target: '_blank', rel: 'noopener', text: gemText('Payments and refunds', '付款和退款', '付款與退款') });
    const labels = { av:gemText('Avatars','头像','頭像'), bd:gemText('Borders','边框','邊框'),
      acc:gemText('Gear','配饰','配飾'), deck:gemText('Cards','卡牌'), table:gemText('Tables','牌桌') };
    function preview(key, interactive = true) {
      const eq = account?.eq || {}, face = eq.av || 'fox';
      if (kind === 'deck' || kind === 'table') return designPreview(kind, key);
      if (kind === 'bd') return avatar(face, key, eq.acc, 74);
      const id = kind === 'av' ? key : face, acc = kind === 'acc' ? key : '';
      const portrait = avatar(id, '', acc, 74);
      return interactive ? previewButton(portrait, id, acc) : portrait;
    }
    const money = amount => 'S$' + amount / 100;
    const button = (text, onclick, props = {}) => el('button', { type: 'button', text, onclick, disabled: gemBusy, ...props });
    function tab(key, label, active, change) {
      const b = button(label, change, { 'aria-pressed': String(active), 'data-tab':key });
      b.prepend(royalIcon(key));
      return b;
    }
    function review(trigger, key, amount) {
      if (gemBusy || view.querySelector('dialog')) return;
      const owner = account?.id;
      const pack = !key;
      const cost = pack ? amount : shop.royalPrices[tier][kind];
      const left = (account?.gems || 0) - cost;
      const title = pack ? cost.toLocaleString() + ' ' + gemsLabel() : itemNames()[key];
      const dialog = el('dialog', { class:'pf-gem-confirm', 'aria-labelledby':'pf-buy-title', 'aria-describedby':'pf-buy-detail' });
      function dismiss() {
        if (gemBusy) return;
        ov.onDismiss = null;
        dialog.close();
        dialog.remove();
        trigger.focus({preventScroll:true});
      }
      ov.onDismiss = dismiss;
      dialog.oncancel = e => { e.preventDefault(); dismiss(); };
      dialog.onclick = e => { if (e.target === dialog) dismiss(); };
      const cancel = button(gemText('Cancel','取消'), dismiss);
      const actions = el('div', {class:'pf-buy-actions'}, cancel);
      const summary = pack ? gemText('Continue to Stripe Checkout', '前往 Stripe 支付') :
        !account ? gemText('Sign in to unlock this item.', '请登录后购买。','請登入後購買。') :
        left < 0 ? gemText('Need ', '还需 ', '還需 ') + (-left).toLocaleString() + ' ' + gemsLabel() :
        gemText('Balance after purchase', '购买后余额', '購買後餘額') + ' · ' + left.toLocaleString() + ' ' + gemsLabel();
      if (!account) actions.append(button(gemText('Sign in', '登录', '登入'), () => { dismiss(); openLogin(); }));
      else if (pack || left >= 0) actions.append(button(
        pack ? gemText('Continue','继续','繼續') : gemText('Confirm','确认','確認'), e => {
          if (account?.id !== owner) { dismiss(); draw(); return; }
          if (pack) run('gemCheckout', {amount, path:location.pathname}, e.currentTarget);
          else run('gemBuy', {kind, key}, e.currentTarget);
        }));
      else actions.append(button(gemText('Get Royals','购买皇家币','購買皇家幣'), () => {
        dismiss();
        view.querySelector('.pf-top-up').click();
      }));
      dialog.append(el('div', {class:'pf-buy-body'},
        el('small', {text:pack ? gemText('Get Royals','购买皇家币','購買皇家幣') : tierLabel(tier) + ' · ' + labels[kind]}),
        el('div',{class:'pf-buy-art'}, pack ? royalIcon('coin') : preview(key,false)),
        el('h3',{id:'pf-buy-title',text:title}),
        el('div',{id:'pf-buy-detail'},el('strong',{class: pack ? '' : 'pf-coins',text:pack ? money(cost) : cost + ' ' + gemsLabel()}),
          el('span',{text:summary})), actions));
      view.append(dialog);
      dialog.showModal();
      cancel.focus({preventScroll:true});
      if (!pack && kind === 'acc') {
        import('/avatars3d/studio.js').then(m => m.inspectGear(dialog, key))
          .catch(() => {}); // The equipped portrait stays visible on devices without WebGL.
      }
    }
    async function run(action, extra, trigger) {
      if (gemBusy || !account) return;
      const owner = account.id;
      gemBusy = true;
      ov.dataset.pending = '1';
      view.querySelectorAll('button').forEach(b => b.disabled = true);
      trigger.setAttribute('aria-busy', 'true');
      trigger.replaceChildren(el('i', { class: 'pf-spin' }), gemText('Saving…', '保存中…', '儲存中…'));
      try {
        const signal = window.AbortSignal?.timeout?.(20000);
        const inRoom = action === 'equip' && seat && st?.social?.wallet?.account;
        const result = inRoom ? await roomAct(action, extra, signal) : await api({ action, ...extra }, signal);
        if (account?.id !== owner) return;
        if (action === 'gemCheckout') {
          if (new URL(result.url).origin !== 'https://checkout.stripe.com') throw Error('Invalid Checkout URL');
          location.assign(result.url);
          return;
        }
        if (!inRoom) account = result.account; // roomAct updates the account from the room wallet.
        notice = action === 'gemBuy' ? gemText('Unlocked. Tap Use to equip.', '已解锁，点击使用。', '已解鎖，點擊使用。') : '';
        renderChip();
      } catch (error) {
        notice = error.message;
        await refreshAccount();
      } finally {
        gemBusy = false;
        delete ov.dataset.pending;
        ov.onDismiss = null;
        view.querySelector('dialog')?.close();
        selected = '';
        if (ov.isConnected) draw();
      }
    }
    function draw() {
      const previous = view.querySelector('.pf-immortals');
      const scroll = previous?.dataset.group===tier+kind ? previous.scrollTop : 0;
      const price = shop.royalPrices[tier][kind], names = itemNames();
      ov.dataset.tier = tier;
      const list = el('div', { class: 'pf-immortals', 'data-group':tier+kind });
      const packs = el('div', { class: 'pf-packs' });
      const toggle = button(gemText('+ Top up','＋充值','＋儲值'),()=>{
        const open=view.classList.toggle('show-packs');
        toggle.textContent=open ? gemText('Back','返回') : gemText('+ Top up','＋充值','＋儲值');
        toggle.setAttribute('aria-expanded',String(open));
        ov.querySelector('.pf-box').scrollTop=0;
      },{class:'pf-top-up','aria-expanded':'false'});
      view.classList.remove('show-packs');
      const top = el('div', { class: 'pf-gem-wallet' },
        el('b', { text: balance() }), el('span', { text: money(100) + ' = 100 ' + gemsLabel() }),toggle);
      const status = el('p', { role: 'status', class: 'pf-gem-status', text: notice });
      for (const key of shop.tiers[tier][kind]) {
        const own = account?.owned[kind]?.includes(key), using = account?.eq[kind] === key;
        const text = using ? gemText('In use', '使用中') : own ? gemText('Use', '使用') : String(price);
        const pick = button(text, e => {
          if (own) return run('equip', { kind, key }, e.currentTarget);
          review(e.currentTarget, key);
        }, { disabled: using, class: own ? '' : 'pf-coins', 'aria-label':own ? null : price + ' ' + gemsLabel(), 'aria-pressed': String(selected === key) });
        list.append(el('div', { class: 'pf-immortal', 'data-regalia': key }, preview(key), el('b', { text: names[key] }), pick));
      }
      for (const amount of shop.packs) {
        const pack = button('', e => review(e.currentTarget, null, amount),
          { disabled: !shop.enabled || !account });
        pack.append(el('b', { class:'pf-coins', text:amount.toLocaleString() + ' ' + gemsLabel() }), el('span', { text: money(amount) }));
        packs.append(pack);
      }
      view.replaceChildren(top,
        el('div', { class: 'pf-gem-tabs' }, ...['legendary', 'immortal'].map(t => tab(t, tierLabel(t), tier === t, () => {
          tier = t;
          if (!shop.tiers[t][kind]) kind = 'av';
          selected = ''; notice = ''; draw();
        }))),
        el('div', { class: 'pf-royal-kinds' }, ...Object.keys(shop.tiers[tier]).map(k => tab(k, labels[k], kind === k, () => {
          kind = k; selected = ''; notice = ''; draw();
        }))),
        el('small', { text: kind === 'deck' ? gemText('Crown Clash · Others see your deck design.', '王冠对决 · 所有人都能看到你的卡牌外观。', '王冠對決 · 所有人都能看到你的卡牌外觀。') :
          kind !== 'table' ? gemText('Equip on your account across games.', '可在多个游戏中使用。','可在多個遊戲中使用。') : gemText('Crown Clash · Only you see your table.', '王冠对决 · 仅你能看到牌桌。', '王冠對決 · 僅你能看到牌桌。') }),
        list, status);
      const funding=el('section',{class:'pf-funding'},
        el('span',{text:money(100)+' = 100 '+gemsLabel()}),
        el('b', { text: gemText('Get Royals', '购买皇家币', '購買皇家幣') + (shop.test ? ' · TEST' : '') }), packs,
        el('small', { text: shop.enabled ? gemText('Stripe Checkout · Cosmetics only. No cash value.', 'Stripe 支付 · 仅限装饰，无法提现。', 'Stripe 支付 · 僅限裝飾，無法提現。') :
          gemText('Royals purchases are not available yet.', '皇家币购买暂未开放。', '皇家幣購買暫未開放。') }), terms);
      if (!account) funding.append(button(gemText('Sign in', '登录', '登入'), openLogin));
      view.append(funding);
      shopPages(ov,list,scroll);
    }
    draw();
    if (initialKey) {
      const pick = view.querySelector('.pf-immortal [aria-pressed=true]');
      pick?.scrollIntoView({block:'nearest'});
      if (pick && account && !account.owned[kind]?.includes(initialKey)) review(pick, initialKey);
    }
  }
  async function gemReturn() {
    const match = /^#gems=(cancel|cs_(?:test|live)_[a-zA-Z0-9]{1,200})$/.exec(location.hash);
    if (!match) return;
    history.replaceState(history.state, '', location.pathname + location.search);
    if (match[1] === 'cancel') return openGems(gemText('Checkout cancelled.', '已取消支付。'));
    try {
      const result = await api({ action: 'gemConfirm', session: match[1] });
      account = result.account;
      renderChip();
      openGems(gemText('Payment confirmed. Balance updated.', '支付成功，余额已更新。', '支付成功，餘額已更新。'));
    } catch {
      openGems(gemText('Payment not confirmed yet. Check your balance before trying again.', '尚未确认支付，请先查看余额。', '尚未確認支付，請先查看餘額。'));
    }
  }

  let shopTab = 'av';
  let shopPending = null;
  function markShopPending() {
    for (const button of overlay?.querySelectorAll('.pf-item > button[data-item]') || []) {
      button.disabled = true;
      if (button.dataset.item === shopPending) {
        button.setAttribute('aria-busy', 'true');
        button.replaceChildren(el('i', { class: 'pf-spin', 'aria-hidden': 'true' }), el('span', { role: 'status', text: 'Saving…' }));
      }
    }
  }
  async function shopAct(action, extra, item) {
    if (shopPending) return;
    shopPending = item;
    markShopPending();
    try {
      const signal = action === 'equip' ? window.AbortSignal?.timeout?.(10000) : undefined;
      if (st?.social && seat) { const r = await roomAct(action, extra, signal); if (!r) throw Error('Please try again.'); }
      else if (account) account = (await api({ action, ...extra }, signal)).account;
      else throw Error('Join a room or sign in first.');
      sfx(action === 'buy' ? 'coin' : 'pop'); renderChip();
    } catch (e) { toast(e.message, '⚠️'); sfx('error'); }
    finally {
      shopPending = null;
      if (overlay?.dataset.shop) openShop(true);
    }
  }
  function openShop(keep, tab) {
    if (tab) shopTab = tab;
    const w = wallet(), c = catalog();
    if (!w || !c) return toast(account ? 'The shop opens inside a room, or after you sign in.' : 'Sign in, or join a room as a guest, to use the shop.', '🛍️');
    const scroll = overlay?.querySelector('.pf-grid')?.scrollTop || 0;
    const tabs = el('div', { class: 'pf-tabs', role: 'tablist' }, ...Object.keys(KIND_NAME).map((k) => el('button', { type: 'button', role: 'tab', class: k === shopTab ? 'on' : '', 'aria-selected': String(k === shopTab), onclick: () => { shopTab = k; openShop(); }, text: KIND_NAME[k] })));
    const items = [];
    const card = (pre, name, sub, btn) => el('div', { class: 'pf-item' }, el('div', { class: 'pf-pre' }, pre), el('b', { text: name }), el('small', { text: sub }), btn);
    const actionButton = (key, text, disabled, action, target = key) => {
      const kind = shopTab, item = kind + ':' + key;
      return el('button', { type: 'button', 'data-item': item, disabled,
        class: action === 'buy' ? 'pf-crown-price' : (kind === 'bd' || kind === 'acc') ? 'pf-ghost' : '',
        onclick: () => shopAct(action, { kind, key: target }, item), text });
    };
    const eq = w.eq || {};
    const useAvatar = k => actionButton(k, eq.av === k ? 'In use' : 'Use', eq.av === k, 'equip');
    const premiumNames = itemNames();
    const buy = (k, price) => price === null ? royalButton(shopTab, k) : actionButton(k, 'Buy · ' + price, w.pts < price, 'buy');
    const designs = shopTab === 'table' || shopTab === 'deck';
    if (designs) {
      const kind = shopTab;
      const names = { '': kind === 'table' ? 'Green Felt' : 'Classic', rose: 'Rosewood', pine: 'Pine',
        tide: 'Azure Tide', coral: 'Coral Reef', frost: 'Frost',
        ember: 'Firebird', lotus: 'Lotus', viper: 'Viper',
        astral: 'Celestial', eclipse: 'Eclipse', sovereign: 'Sovereign' };
      for (const [key, price] of Object.entries({ '': 0, ...c[kind] })) {
        const own = price === 0 || w.owned[kind]?.includes(key), using = (eq[kind] || '') === key;
        items.push(card(designPreview(kind, key), names[key], cap(designTiers[key]), price === null && !own ? royalButton(kind, key) : actionButton(key,
          using ? 'In use' : own ? 'Use' : 'Buy · ' + price + ' C', using || (!own && w.pts < price), own ? 'equip' : 'buy')));
      }
    } else if (shopTab === 'av') {
      for (const k of c.avatars || window.AvatarArt.free) items.push(card(previewButton(avatar(k, eq.bd, '', 48), k), cap(k), 'Free', useAvatar(k)));
      for (const [k, price] of Object.entries(c.av).sort((x, y) => x[1] - y[1])) { const own = w.owned.av.includes(k);
        items.push(card(previewButton(avatar(k, eq.bd, '', 48), k), premiumNames[k] || cap(k), own ? 'Owned' : price === null ? tierLabel(royalTier(shopTab, k)) : price + ' C', own ? useAvatar(k) : buy(k, price))); }
    } else if (shopTab === 'bd' || shopTab === 'acc') {
      const kind = shopTab, cur = eq[kind];
      for (const [k, price] of Object.entries(c[kind]).sort((x, y) => x[1] - y[1])) { const own = w.owned[kind].includes(k);
        const pre = kind === 'bd' ? avatar(eq.av || 'cat', k, eq.acc, 48) : previewButton(avatar(eq.av || 'cat', eq.bd, k, 48), eq.av || 'cat', k);
        items.push(card(pre, premiumNames[k] || cap(k), own ? (cur === k ? 'Wearing' : 'Owned') : price === null ? tierLabel(royalTier(shopTab, k)) : price + ' C', own ? actionButton(k, cur === k ? 'Take off' : 'Wear', false, 'equip', cur === k ? '' : k) : buy(k, price))); }
    } else {
      for (const [k, price] of Object.entries(c.gift).sort((x, y) => x[1] - y[1])) { const left = w.gifts[k] || 0;
        items.push(card(window.AvatarArt.gift(k,48), cap(k), left ? `${left} left` : `Pack of ${c.uses}`, buy(k, price))); }
    }
    const ov = modal('Shop', el('p', { class: 'pf-wp' }, el('b', { text: String(w.pts) }), ' Crowns', st?.social && !w.account ? el('small', { text: ' · guest Crowns stay in this room only' }) : null), gemLink(), tabs, designs ? el('small', { text: shopTab === 'deck' ? 'Crown Clash · Everyone sees this design on your cards only.' : 'Crown Clash · Only you see your table design.' }) : null, el('div', { class: designs ? 'pf-grid pf-designs' : 'pf-grid' }, ...items));
    ov.dataset.shop = '1';
    ov.classList.add('pf-midnight');
    const head=ov.querySelector('.pf-head'), wp=ov.querySelector('.pf-wp');
    const note=wp.querySelector('small');
    if (note) {
      note.textContent='Guest Crowns stay in this room only.';
      const hint=tabs.nextElementSibling;
      if (hint?.matches('small')) { hint.prepend(note.textContent+' '); note.remove(); }
      else tabs.before(note);
    }
    head.lastChild.before(wp,ov.querySelector('.pf-gem-link'));
    Array.from(tabs.children).forEach((button,i)=>{
      const key=Object.keys(KIND_NAME)[i];
      button.prepend(key==='gift'?window.AvatarArt.gift('rose',26):royalIcon(key));
    });
    if (shopPending) markShopPending();
    shopPages(ov,ov.querySelector('.pf-grid'),keep?scroll:0);
  }

  // ---------- table: reactions, gifts, players ----------
  async function roomAct(action, extra = {}, signal) {
    if (!seat || !st) return null;
    const r = await real(seat.api, { method: 'POST', signal, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...extra, code: seat.code, pid: seat.pid, tok: seat.tok, match: st.match, requestId: uid() }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(j.error || 'Please try again.'), { status: r.status });
    observe(seat.api, { action, pid: seat.pid, tok: seat.tok }, j); return j;
  }
  let tray = null, dock = null;
  const closeTray = () => { tray?.remove(); tray = null; };
  function openTray(kind) {
    const was = tray?.dataset.kind; closeTray(); if (was === kind) return;
    tray = el('div', { class: 'pf-tray', 'data-kind': kind, role: 'menu' });
    if (kind === 'emote') tray.append(...st.social.emotes.map((k) => el('button', { type: 'button', role: 'menuitem', 'aria-label': k, onclick: async () => { closeTray(); const p = mine('e', k); floatEmote({ n: 0, t: 'e', id: st.meId, k }); try { await roomAct('emote', { e: k }); } catch (e) { drop(p); toast(e.message, '⚠️'); } } }, emoteArt(k))));
    if (kind === 'gift') {
      const mine = Object.entries(st.social.wallet.gifts || {}).filter(([, n]) => n > 0);
      if (!mine.length) tray.append(el('p', { class: 'pf-note', text: 'No gifts yet. Buy some in the shop.' }), el('button', { type: 'button', text: 'Open the shop', onclick: () => { closeTray(); shopTab = 'gift'; openShop(); } }));
      else tray.append(...mine.map(([k, n]) => el('button', { type: 'button', role: 'menuitem', 'aria-label':cap(k), onclick: () => pickTarget(k) }, window.AvatarArt.gift(k,40), el('small', { text: '×' + n }))));
    }
    if (kind === 'players') tray.append(...playerRows());
    document.body.append(tray);
  }
  // The host can remove a player who has gone quiet: the first tap asks, a second tap within 4 seconds removes them.
  function removeButton(p) {
    const b = el('button', { type: 'button', class: 'pf-premove', 'aria-label': 'Remove ' + p.name, text: 'Remove' });
    let armed = 0;
    b.onclick = async () => {
      if (!armed || Date.now() - armed > 4000) { armed = Date.now(); b.textContent = 'Tap Again To Remove'; b.classList.add('armed'); setTimeout(() => { if (b.isConnected && Date.now() - armed >= 3900) { armed = 0; b.textContent = 'Remove'; b.classList.remove('armed'); } }, 4000); return; }
      b.disabled = true;
      try { await roomAct('kick', { targetId: p.id }); toast(p.name + ' was removed', '👋'); } catch (e) { toast(e.message, '⚠️'); b.disabled = false; return; }
      if (tray?.dataset.kind === 'players') tray.replaceChildren(...playerRows()); else if (overlay) modal('Players', ...playerRows());
    };
    return b;
  }
  function playerRows() {
    const host = st.hostId === st.meId;
    return st.players.filter((p) => !p.bot && !p.departed).map((p) => { const c = st.social.cos[p.id] || {};
      return el('div', { class: 'pf-prow' }, avatar(c.av || 'cat', c.bd, c.acc, 34), el('span', { class: 'pf-pname' }, c.gameMaster ? masterBadge() : null, p.name + (p.id === st.meId ? ' (you)' : ''), c.member ? el('i', { title: 'Signed-in player', text: ' ✔' }) : null), host && p.id !== st.meId ? removeButton(p) : null); });
  }
  function pickTarget(item) {
    closeTray(); tray = el('div', { class: 'pf-tray', 'data-kind': 'target' }, el('p', { class: 'pf-note', text: 'Throw ' + cap(item) + ' at…' }),
      ...st.players.filter((p) => !p.bot && !p.departed && p.id !== st.meId).map((p) => { const c = st.social.cos[p.id] || {};
        return el('button', { type: 'button', onclick: async () => { closeTray(); const q = mine('g', item); flyGift({ n: 0, t: 'g', id: st.meId, to: p.id, k: item }); try { await roomAct('throw', { item, target: p.id }); } catch (e) { drop(q); toast(e.message, '⚠️'); sfx('error'); } } }, avatar(c.av || 'cat', c.bd, c.acc, 34), el('small', { text: p.name })); }));
    document.body.append(tray);
  }
  function openProfile() {
    closeTray();
    if (account) return openAccount();
    const w = wallet(), eq = st?.social?.cos[st.meId] || w?.eq || {}, me = st?.players.find(p=>p.id===st.meId);
    modal('Your Profile',
      el('section', {class:'pf-hero'}, previewButton(avatar(eq.av || 'cat', eq.bd, eq.acc, 72), eq.av || 'cat', eq.acc),
        el('div', {class:'pf-who'}, el('b', {class:'pf-name',text:me?.name || 'Guest'}), el('small',{text:'Guest Profile'}))),
      el('p', {class:'pf-wp'}, 'Your Crowns: ', el('b',{text:(w?.pts || 0).toLocaleString()})),
      el('p', {class:'pf-note',text:'Guest Crowns and items belong to this room. Sign in before joining to save future match stats and add friends.'}),
      el('button', {type:'button',onclick:()=>openShop(),disabled:!w || undefined,text:'Open Shop'}),
      el('button', {type:'button',class:'pf-ghost',onclick:openLogin,text:'Sign In with Google or Apple'}));
  }
  // Row's room code + Invite dropdown, shared by the table games and Grand Con.
  let activeInvite=null, qrLoading=null;
  function closeInvite() {
    if(!activeInvite)return;
    activeInvite.menu.hidden=true;activeInvite.button.setAttribute('aria-expanded','false');activeInvite=null;
  }
  document.addEventListener('click',e=>{if(activeInvite && !activeInvite.wrap.contains(e.target))closeInvite();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && activeInvite){const b=activeInvite.button;closeInvite();b.focus();}});
  async function copyRoomText(value) {
    try {await navigator.clipboard.writeText(value);toast('Copied!');closeInvite();}
    catch {modal('Copy Link',el('input',{readOnly:true,value,'aria-label':'Copy Link',onclick:e=>e.target.select()}));}
  }
  async function roomQR(code,link) {
    closeInvite();
    const image=el('div',{class:'pf-room-qr',role:'status',text:'Loading…'});
    const ov=modal('Scan to join',image,el('b',{class:'pf-qr-code','data-no-tr':'',text:code}),el('p',{class:'pf-note',text:'Point a phone camera at the code to open the room.'}),el('button',{type:'button',text:'Copy Invite Link',onclick:()=>copyRoomText(link)}));
    try {
      if(!window.qrcode)await (qrLoading ||= new Promise((resolve,reject)=>{
        const s=el('script',{src:'/qrcode.js'});s.onload=resolve;s.onerror=()=>{s.remove();qrLoading=null;reject(Error('QR code could not load.'));};document.head.append(s);
      }));
      if(overlay!==ov)return;
      const q=window.qrcode(0,'M');q.addData(link);q.make();const n=q.getModuleCount(),margin=4;
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 '+(n+margin*2)+' '+(n+margin*2));svg.setAttribute('shape-rendering','crispEdges');svg.setAttribute('role','img');svg.setAttribute('aria-label','QR Code');
      let path='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))path+='M'+(x+margin)+' '+(y+margin)+'h1v1h-1z';
      svg.innerHTML='<rect width="100%" height="100%" fill="white"/><path fill="#14182b" d="'+path+'"/>';image.replaceChildren(svg);
    } catch(e) {if(overlay===ov)image.textContent=e.message;}
  }
  function roomBar({code,page,phase,onLeave,onRecovery,body=[],count}) {
    const link=location.origin+page+'?room='+code;
    const icon=k=>k==='friends'?friendIcon():['link','copy','qr','users'].includes(k)?window.AvatarArt.tool(k):window.AvatarArt.icon(k,16);
    const menu=el('div',{class:'pf-invite-menu',role:'menu',hidden:true});
    const item=(label,key,fn)=>el('button',{type:'button',role:'menuitem',onclick:fn},icon(key),label);
    if (phase==='lobby' && account) menu.append(item('Invite friends','friends',()=>openFriends(code)));
    menu.append(item('Copy Room Code','copy',()=>copyRoomText(code)),item('Copy Invite Link','link',()=>copyRoomText(link)),item('QR Code','qr',()=>roomQR(code,link)));
    if(onRecovery)menu.append(guestOnly(item('Rejoin Code','lock',()=>{closeInvite();onRecovery();}),true));
    const wrap=el('span',{class:'pf-invite-wrap'});
    const invite=el('button',{type:'button',class:'pf-room-action pf-room-invite','aria-haspopup':'menu','aria-expanded':'false',onclick:()=>{
      const open=menu.hidden;closeInvite();if(open){menu.hidden=false;invite.setAttribute('aria-expanded','true');activeInvite={menu,button:invite,wrap};}
    },onkeydown:e=>{if(e.key==='ArrowDown'){e.preventDefault();menu.hidden=false;invite.setAttribute('aria-expanded','true');activeInvite={menu,button:invite,wrap};menu.querySelector('button').focus();}}},icon('link'),'Invite',window.AvatarArt.icon('caret',11));
    wrap.append(invite,menu);
    const players=el('button',{type:'button',class:'pf-room-action pf-room-players',onclick:()=>{closeInvite();modal('Players',...playerRows());}},icon('users'),'Players');
    const leave=el('button',{type:'button',class:'pf-room-action pf-room-leave',onclick:onLeave},'Leave Room');
    const label=el('div',{class:'pf-room-label',text:'Room Code'});
    const roomCode=el('div',{class:'room-code '+(phase==='lobby'?'large-code pf-lobby-code':'pf-game-code'),'data-no-tr':'',text:code});
    return el('section',{class:'pf-room-bar'+(phase==='lobby'?' pf-room-waiting':''),'aria-label':'Room'},
      ...(phase==='lobby'?[label,roomCode,el('div',{class:'pf-room-actions'},wrap,players),count?el('div',{class:'pf-room-count',text:count}):null,...body,el('div',{class:'pf-room-footer'},leave)]
        :[el('div',{class:'pf-room-identity'},label,roomCode),el('div',{class:'pf-room-actions'},players,wrap,leave)]));
  }
  function roomSeats({players,max,meId,hostId,avatar,status}) {
    return el('div',{class:'pf-room-seats'},...Array.from({length:Math.max(max,players.length)},(_,i)=>{
      const p=players[i];
      if(!p)return el('div',{class:'pf-room-seat empty'},el('span',{class:'pf-seat-avatar pf-empty-avatar','aria-hidden':'true',text:'+'}),el('div',{class:'pf-seat-name',text:'Waiting…'}));
      const face=avatar(p.id);face.classList.add('pf-seat-avatar');
      return el('div',{class:'pf-room-seat seat'+(p.id===meId?' me mine':'')+(p.bot?' seat-bot':'')+(p.departed?' seat-away':'')},face,
        el('div',{class:'pf-seat-name seat-name',title:p.name,'data-no-tr':''},el('b',{text:p.name+(p.id===meId?' · You':'')})),
        el('small',{class:'pf-seat-tag',text:p.departed?'AWAY':p.bot?['BOT',status?.(p)].filter(Boolean).join(' · '):status?.(p)||(p.id===hostId?'HOST':'JOINED')}));
    }));
  }

  // the stand-in's face: a spinner in the shape of an avatar until the real bot arrives
  const isPendingBot=(id)=>typeof id==='string'&&id.startsWith('pending-bot-');
  function pendingAvatar(cls='',size){const n=el('span',{class:'pf-av-loading '+cls,role:'img','aria-label':'Adding a bot',style:size?'width:'+size+'px;height:'+size+'px':''},el('i',{'aria-hidden':'true'}));return n;}
  // the seat changes the moment the host taps; the server's reply swaps the stand-in for the real bot
  function optimisticBot(state,action){
    const ps=state&&state.players;if(!Array.isArray(ps))return false;
    if(ps.some(p=>p.pendingBot))return false;   // one at a time: wait for the last tap to land
    if(action==='addBot'){const me=ps.find(p=>p.id===state.meId)||ps[0]||{};const id='pending-bot-'+Math.random().toString(36).slice(2);ps.push({...me,id,avatar:'pending-bot',name:'Bot…',bot:true,departed:false,kicked:false,ready:false,avatarIndex:ps.length,pendingBot:true});for(const k of ['order','seatOrder'])if(Array.isArray(state[k]))state[k]=[...state[k],id];return true;}
    for(let i=ps.length-1;i>=0;i--)if(ps[i].bot&&!ps[i].departed){const id=ps[i].id;ps.splice(i,1);for(const k of ['order','seatOrder'])if(Array.isArray(state[k]))state[k]=state[k].filter(x=>x!==id);return true;}
    return false;
  }
  function botControls({state,getState,max=12,onSend,render,available=['lobby','finished'].includes(state.phase),hint='',labels={}}) {
    if(!available||state.hostId!==state.meId)return null;
    const count=state.players.filter(p=>!p.departed&&!p.kicked).length,bots=state.players.filter(p=>p.bot&&!p.departed).length;
    return el('section',{class:'pf-bot-controls','aria-label':labels.title||'Practice players'},
      el('div',{class:'pf-bot-row'},
        el('button',{type:'button',class:'pf-bot-add',disabled:count>=max,onclick:()=>{const now=getState?.()||state;if(now.players.some(p=>p.pendingBot))return;optimisticBot(now,'addBot');render?.();onSend('addBot');}},avatar('robot','','',24),el('span',{text:labels.add||'Add a bot'})),
        bots?el('button',{type:'button',class:'pf-bot-remove',onclick:()=>{const now=getState?.()||state;if(now.players.some(p=>p.pendingBot))return;optimisticBot(now,'removeBot');render?.();onSend('removeBot');}},el('span',{'aria-hidden':'true',text:'−'}),el('span',{text:labels.remove||'Remove a bot'})):null),
      hint?el('p',{text:hint}):null);
  }
  function headerNav({page,title,art}) {
    const arrow=el('span',{'aria-hidden':'true',class:'header-back-art'});
    arrow.innerHTML='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 6-6 6 6 6M6 12h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return el('nav',{class:'header-nav','aria-label':'Game Navigation'},
      el('a',{href:'/?games=1',class:'header-back','aria-label':'All games',title:'All games'},arrow),
      el('a',{href:page,class:'header-brand'},el('span',{class:'header-brand-art','aria-hidden':'true'},art),
        el('span',{class:'header-brand-copy'},el('small',{text:'THE GAME ROOM'}),el('b',{text:title.toUpperCase()}))));
  }
  function settingsButton() {
    return el('button',{type:'button',class:'pf-settings-btn','aria-label':'Settings',title:'Settings',onclick:openSettings},window.AvatarArt.tool('settings'));
  }
  function dealOptions(value,disabled,onChange) {
    return el('div',{class:'pf-deal-options'},...[2,4,6,8].map(n=>el('button',{type:'button',class:'pf-deal-choice','aria-label':n+' deals','aria-pressed':String(n===value),disabled:disabled || undefined,onclick:()=>onChange(n)},String(n))));
  }
  function openSettings() {
    const a=window.GameAudio, prefs=a?.prefs() || {};
    const toggle=(label,on,change)=>el('label',{class:'pf-switch'},el('b',{text:label}),el('input',{type:'checkbox',checked:on || undefined,onchange:e=>change(e.target.checked)}));
    const content=[];
    if(a) content.push(el('section',{class:'pf-card'},el('h3',{text:'Sound'}),toggle('Sound effects',prefs.sfx,v=>a.setSfx(v)),toggle('Background music',prefs.music,v=>a.setMusic(v))));
    const rules={bridge:[['Number of Deals','deals',[[2,'2 deals'],[4,'4 deals'],[6,'6 deals'],[8,'8 deals']]],['Turn Timer','turnSeconds',[[0,'No limit'],[30,'30 sec'],[60,'60 sec'],[90,'90 sec']],60]],'hot-joker':[['Turn Timer','turnSeconds',[[20,'20 sec'],[40,'40 sec'],[60,'60 sec']]]],'grand-heist':[['Discussion','discussionSeconds',[[45,'45 sec'],[60,'60 sec'],[90,'90 sec']],60]],'grand-con':[['Time to talk','discussionSeconds',[[0,'Auto'],[60,'60 sec'],[90,'90 sec'],[120,'120 sec']]]]}[PAGE];
    if(st && seat && rules) for(const [label,key,choices,fallback=0] of rules) {
      const editable=st.hostId===st.meId && ['lobby','finished'].includes(st.phase);
      const current=key==='deals'?st.deals:st.settings?.[key] ?? fallback;
      const choose=async value=>{
        group.querySelectorAll('button').forEach(b=>b.disabled=true);
        try {await roomAct('settings',{[key]:value});openSettings();} catch(e) {toast(e.message,'⚠️');group.querySelectorAll('button').forEach(b=>b.disabled=!editable);}
      };
      const group=key==='deals'?dealOptions(current,!editable,choose):el('div',{class:'pf-settings-options'},...choices.map(([value,text])=>el('button',{type:'button',text,'aria-pressed':String(value===current),disabled:!editable || undefined,onclick:()=>choose(value)})));
      content.push(el('section',{class:'pf-card'},el('h3',{text:label}),group));
    }
    modal('Settings',...content);
  }
  function shopButton(options = {}) {
    const w = wallet(), points = options.points ?? w?.pts;
    const b = el('button', {type:'button',class:'pf-header-shop', 'aria-label':points == null ? 'Shop' : 'Shop · '+points+' C', title:points == null ? 'Shop' : 'Shop · '+points+' C', onclick:options.open || (()=>{closeTray();openShop();})}, window.AvatarArt.tool('shop'));
    if (options.open) b.dataset.nativeWallet = '1';
    if (points != null) b.append(el('b',{class:'pf-shop-wp','data-no-tr':'',text:points >= 10000 ? Math.round(points / 1000)+'k' : String(points)}));
    return b;
  }
  function refreshHeaderShop() {
    // Native Row and Last Train keep their own room-wallet updates.
    document.querySelectorAll('.pf-header-shop:not([data-native-wallet])').forEach(b=>b.replaceWith(shopButton()));
  }
  function clearRoom() {
    roomClosed=true;
    if(!seat && !st)return;
    seat=null;st=null;accountSeat=false;seenFeed=null;seenAward=null;closeTray();renderChip();
  }
  const dockSize = new ResizeObserver(entries => { for (const entry of entries) document.documentElement.style.setProperty('--pf-dock-height', entry.target.getBoundingClientRect().height + 'px'); });
  function renderDock() {
    const inRoom = !!(st?.social && seat), w = wallet();
    const hasOtherPlayers = inRoom && st.players.some(p=>!p.bot && !p.departed && p.id!==st.meId);
    refreshHeaderShop();
    if (!inRoom || (!hasOtherPlayers && tray?.dataset.kind==='players')) closeTray();
    const btn = (label, art, fn, extra={}) => el('button', { type:'button', class:'pf-tool', 'aria-label':label, title:label, onclick:fn, ...extra }, art);
    const tools = inRoom && !OWN_TABLE_UI ? [
      btn('Reactions', window.EmoteArt.el('laugh',32), ()=>openTray('emote')),
      ...(hasOtherPlayers ? [
        btn('Throw a Gift',window.AvatarArt.tool('gift'),()=>openTray('gift')),
        btn('Players',window.AvatarArt.tool('players'),()=>openTray('players')),
      ] : []),
    ] : [];
    const eq = account?.eq || st?.social?.cos[st.meId] || w?.eq;
    const profileArt = eq?.av ? avatar(eq.av,eq.bd,eq.acc,32) : window.AvatarArt.tool('profile');
    const next = el('div', { id:'pf-dock', role:'toolbar', 'aria-label':'Player Tools' }, ...tools,
      ...(switchSeat && switchState?.hostId === switchState.meId && [...switchState.players, ...(switchState.observers || [])].filter(p => !p.bot && !p.departed && !p.kicked && !p.released).length >= 2 ? [el('button', { type: 'button', class: 'pf-switch-game', onclick: openSwitchGame, text: 'Switch game' })] : []),
      ...(PAGE === 'arcade' && account ? [btn('Friends',friendIcon(),()=>openFriends())] : []),
      ...(PAGE === 'arcade' ? [btn('Shop',window.AvatarArt.tool('shop'),()=>{closeTray();openShop();},{disabled:!w || undefined,title:w?'Shop · '+w.pts.toLocaleString()+' C':'Join a room or sign in to use the shop'})] : []),
      btn('Profile',profileArt,openProfile,{title:account?.nick || 'Your Profile'}));
    document.body.classList.toggle('pf-native-tools',OWN_TABLE_UI);
    document.body.classList.add('pf-floating-tools');
    const header = PAGE === 'arcade' && document.querySelector('.arcade-header .header-tools');
    if (dock) dock.replaceWith(next);
    else if(header)header.prepend(next);
    else document.body.append(next);
    dock=next;
    if (friendOwner!==account?.id) {
      friendOwner=account?.id;
      friendCount=0;
      if (account) queueMicrotask(checkFriends);
    }
    showFriendCount(friendCount);
    dockSize.disconnect(); dockSize.observe(next);
  }
  // my own emote / gift is shown the moment I tap it; when the server's copy comes back in the feed it is skipped once
  const pending = [];
  const mine = (t, k) => { const p = { t, k, at: Date.now() }; pending.push(p); return p; };
  const drop = (p) => { const i = pending.indexOf(p); if (i >= 0) pending.splice(i, 1); };
  const isEcho = (it) => { const now = Date.now(); for (let i = pending.length - 1; i >= 0; i--) if (now - pending[i].at > 15000) pending.splice(i, 1);
    if (!st || it.id !== st.meId) return false; const i = pending.findIndex((p) => p.t === it.t && p.k === it.k); if (i < 0) return false; pending.splice(i, 1); return true; };
  // voice clips are fetched once and reused, so there is no network wait when someone reacts
  const clips = {};
  const clip = (k) => (clips[k] ||= Object.assign(new Audio('/audio/' + k + '.mp3'), { preload: 'auto' }));
  const warmClips = () => { if (!warmClips.done && window.GameAudio?.prefs().sfx) { warmClips.done = true; CLIPS.forEach((k) => { try { clip(k).load(); } catch {} }); } };
  function floatEmote(item) {
    if (document.hidden) return;
    const p = st.players.find((q) => q.id === item.id), c = st.social.cos[item.id] || {};
    const f = el('div', { class: 'pf-float', style: `--x:${10 + Math.random() * 70}%` }, avatar(c.av || 'cat', c.bd, c.acc, 30), el('small', { text: p?.name || '' }), emoteArt(item.k));
    document.body.append(f); setTimeout(() => f.remove(), 2800);
    if (window.GameAudio && window.GameAudio.prefs().sfx && CLIPS.has(item.k)) { try { const a = clip(item.k).cloneNode(); a.volume = 0.8; a.play().catch(() => sfx('pop')); } catch { sfx('pop'); } } else sfx(CLIPS.has(item.k) ? 'pop' : 'emo_' + item.k);
  }
  function flyGift(item) {
    if (document.hidden) return;
    const from = st.players.find((q) => q.id === item.id), to = st.players.find((q) => q.id === item.to);
    const f = el('div', { class: 'pf-fly' }, window.AvatarArt.gift(item.k,72), el('small', { text: `${from?.name || '?'} → ${to?.name || '?'}` }));
    document.body.append(f); setTimeout(() => f.remove(), 2200); sfx('whoosh'); if (item.to === st.meId) setTimeout(() => sfx('bad'), 500);
  }
  // game reply -> platform state
  const PHASE_SFX = { playing: 'deal', bidding: 'deal', forging: 'deal', discussion: 'turn', voting: 'turn', reveal: 'reveal', finished: 'win' };
  function observe(url, init, j) {
    if (!j || !j.social || !j.meId || !j.code) return;
    let body = {}; try { body = typeof init?.body === 'string' ? JSON.parse(init.body) : {}; } catch {}
    if(roomClosed && !['create','join'].includes(body.action))return;
    roomClosed=false;
    if (body.action === 'leave') { seat = null; st = null; seenFeed = null; renderDock(); return; }
    const path = new URL(url, location.href).pathname, hdr = init?.headers?.['x-tok'] || (init?.headers instanceof Headers ? init.headers.get('x-tok') : '');
    const tok = j.tok || body.tok || hdr || (seat && seat.code === j.code && seat.pid === j.meId ? seat.tok : '');
    if (!tok) return;
    const prev = st; seat = { api: path, code: j.code, pid: j.meId, tok };
    if (prev && prev.code !== j.code) { seenFeed = null; seenAward = null; }
    st = j; accountSeat = !!j.social.wallet.account; updateRecoveryVisibility(); warmClips();
    if (account && j.social.wallet.account) { const w = j.social.wallet; Object.assign(account, { pts: w.pts, owned: w.owned, gifts: w.gifts, eq: w.eq }); }
    const feed = j.social.feed || [];
    if (seenFeed === null) seenFeed = j.social.n; else {
      for (const it of feed) if (it.n > seenFeed && !isEcho(it)) { if (it.t === 'e') floatEmote(it); else if (it.t === 'g') flyGift(it); }
      seenFeed = Math.max(seenFeed, j.social.n);
    }
    const aw = j.social.awards;
    if (aw && seenAward !== aw.match) { if (seenAward !== null || prev) { const n = aw.wp[j.meId]; if (n) { toast(`+${n} C${j.social.wallet.account ? ' added to your account' : ' (guest: kept for this room only)'}`, '🏆'); sfx('win'); } else if (aw.note === 'solo') toast('No Crowns for games with bots only. Play with another person to earn Crowns.', 'ℹ️'); } seenAward = aw.match; }
    if (prev && prev.phase !== j.phase && PHASE_SFX[j.phase] && window.GameAudio?.game) sfx(PHASE_SFX[j.phase]);
    if (!prev || prev.social.wallet.pts !== j.social.wallet.pts || prev.social.n !== j.social.n || prev.meId !== j.meId || prev.players.filter(p=>!p.bot && !p.departed).length !== j.players.filter(p=>!p.bot && !p.departed).length) { renderChip(); }
  }
  window.fetch = async function (input, init) {
    const res = await real(input, init);
    const u = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (u.origin === location.origin && (GAME_API.test(u.pathname) || /^\/api\/(game|last-train)$/.test(u.pathname))) {
      let j; try { j = await res.clone().json(); } catch { return res; }
      watchSwitch(u.href, init, j, res.ok);
      if (j.roomSwitch && res.ok) return new Promise(() => {}); // navigation owns this reply, not the old game's renderer
      if (GAME_API.test(u.pathname)) observe(u.href, init, j);
      else if (j.meId && (j.wallet || j.me?.wallet)) { accountSeat = !!(j.wallet || j.me.wallet).account; updateRecoveryVisibility(); }
    }
    return res;
  };

  // Keep this entry point for wallet/sign-in updates; there is no second chip.
  function updateRecoveryVisibility() {
    document.body.classList.toggle('pf-signed-in',!!account);
    document.body.classList.toggle('pf-account-seat',accountSeat);
  }
  function guestOnly(node, room = false) {node.dataset.guestOnly = room ? 'room' : 'landing';return node;}
  const needsRecovery = () => !account || !accountSeat;
  function renderChip() {
    if (config && !canPlay(PAGE)) {
      location.replace('/?games=1');
      return;
    }
    if (config) document.documentElement.classList.remove('checking-game');
    document.querySelectorAll('.pf-gem-count').forEach(n => n.textContent = balance());
    updateRecoveryVisibility(); document.getElementById('pf-chip')?.remove(); renderDock();
    window.dispatchEvent(new Event('platform-account-change'));
  }
  function showRecord(info,profile,self=false) {
    if(!profile || info.querySelector('.pf-record'))return;
    const record=el('aside',{class:'pf-record'});
    const join=profile.joined ? new Date(profile.joined+'-01T00:00:00Z').toLocaleDateString(undefined,{month:'short',year:'numeric',timeZone:'UTC'}) : null;
    const stats=profile.stats||{};
    const all=Object.values(stats);
    const wins=all.reduce((n,x)=>n+x.wins,0), played=all.reduce((n,x)=>n+x.played,0);
    const overview=el('div',{class:'pf-totals'},
      ...[['Joined',join||'—'],['Matches',played],['Wins',wins],['Win rate',played?Math.round(100*wins/played)+'%':'—']].map(([label,value])=>
        el('span',{},label,el('b',{text:String(value)}))));
    const breakdown=el('div',{class:'pf-breakdown',tabindex:0,'aria-label':'Wins and matches by game'});
    for(const game of ['reckoning','last-train','vault','bridge','hot-joker','grand-heist','grand-con'].filter(canPlay)){
      const item=stats[game];
      breakdown.append(el('span',{},SWITCH_GAMES[game][0],el('b',{text:item?item.wins+' / '+item.played:'—'})));
    }
    const tab=el('button',{type:'button',class:'pf-look-toggle',text:'Outfit','aria-expanded':'false',onclick:()=>{
      const outfit=info.classList.toggle('pf-outfit');
      tab.textContent=outfit?'Stats':'Outfit';
      tab.setAttribute('aria-expanded',String(outfit));
    }});
    record.append(el('header',{},el('strong',{text:'Player stats'}),tab),overview,breakdown,
      el('small',{text:'Wins / matches · Multiplayer · 2+ people'}));
    if(self && account)record.append(el('small',{text:'Your Crowns · '+(account.pts??0).toLocaleString()}));
    info.classList.add('pf-with-stats');
    info.prepend(record);
  }
  function guestNote(info,message) {
    info.append(el('p',{class:'pf-guest-note',text:message}));
  }
  function friendAction(d,info,owner,p,tr=en=>en){
      const labels={
        none:tr('Add Friend','添加好友'), outgoing:tr('Request sent','已发送请求','已發送請求'),
        incoming:tr('Accept request','接受请求','接受請求'), friend:tr('Already friends','已是好友'),
        guest:tr('Guest player','游客玩家','訪客玩家'), retry:tr('Try again','重试','重試')
      };
      const text=el('span',{'aria-live':'polite'});
      const button=el('button',{type:'button',class:'passenger-friends'},text);
      socialStyle(button,'recent','slate');
      info.append(button);
      const ops={none:'trainRequest',incoming:'trainAccept',retry:'trainStatus'};
      async function update(op) {
        button.disabled=true;
        text.textContent=op==='trainStatus'?'…':tr('Please wait…','请稍候…','請稍候…');
        try {
          const result=await trainFriend(owner,p.id,op);
          if (!d.open) return;
          if(result.profile)showRecord(info,result.profile);
          if(result.state==='guest')guestNote(info,tr('Guests have no saved record and cannot receive requests.','游客没有保存的战绩，也无法接收好友请求。'));
          const [icon,tone]=({
            none:['add','gold'],incoming:['yes','mint'],outgoing:['recent','slate'],
            friend:['yes','slate'],guest:['people','slate']
          })[result.state] || ['refresh','slate'];
          socialStyle(button,icon,tone);
          text.textContent=labels[result.state];
          button.disabled=!ops[result.state];
          button.onclick=()=>update(ops[result.state]);
        } catch (err) {
          if (!d.open) return;
          if (err.status===409 && op==='trainStatus') {
            text.textContent=tr('Player unavailable','玩家不可用');
            return;
          }
          if (err.status===401 || err.status===403) {
            text.textContent=tr('Sign in before joining to add friends','登录后加入房间以添加好友','登入後加入房間以添加好友');
            return;
          }
          socialStyle(button,'refresh','slate');
          text.textContent=labels.retry;
          button.disabled=false;
          button.onclick=()=>update('trainStatus');
          if (op!=='trainStatus') toast(err.message);
        }
      }
      update('trainStatus');
  }
  function playerSheet(name,kind) {
    const d=el('dialog',{class:'pf-player-sheet '+kind,'aria-label':name});
    const close=el('button',{type:'button',class:'pf-x','aria-label':'Close',onclick:()=>d.close(),text:'×'});
    d.append(el('header',{},el('strong',{'data-no-tr':'',text:name}),close));
    d.onclose=()=>d.remove();
    d.onkeydown=e=>e.stopPropagation();
    document.body.append(d);d.showModal();
    return d;
  }
  function playerOptions(p,view,actions) {
    const d=playerSheet(p.name,'pf-player-options');
    d.querySelector('header').prepend(avatar(p.av||p.avatar||'fox',p.bd,p.acc,36));
    for(const [label,fn,danger] of [['View profile',view],...actions]){
      d.append(el('button',{type:'button',class:danger?'danger':'',onclick:()=>{d.close();fn()}},label,el('span',{'aria-hidden':'true',text:'›'})));
    }
  }
  function playerProfile(owner,p,activate) {
    if(!p)return;
    const av=p.av||p.avatar||'fox', d=playerSheet(p.name,'pf-player-preview');
    const canvas=el('canvas',{'aria-label':p.name});
    const note=el('small',{role:'status',text:'Loading 3D…'});
    const stage=el('div',{class:'pf-player-stage'},avatar(av,p.bd,p.acc,100),canvas,note);
    const names=itemNames();
    const detail=(text,key)=>el('div',{},text,el('b',{text:key?names[key]||cap(key):'None'}));
    const info=el('section',{},detail('Avatar',av),detail('Border',p.bd),detail('Accessory',p.acc));
    d.append(stage,info);
    if(p.bot)guestNote(info,'Practice bot · No saved stats');
    else if(p.self || (owner && p.id===owner.pid)){
      if(account)showRecord(info,account.profile,true);
      else guestNote(info,'Guest · Sign in before joining to save future matches.');
    }else if(!owner){
      showRecord(info,p.profile);
      const action=p.state==='incoming'?['Accept request','yes','mint']:
        p.state==='none'?['Add Friend','add','gold']:null;
      if(action && activate)info.append(socialButton(action[0],()=>{d.close();activate()},action[1],action[2],'passenger-friends'));
      else guestNote(info,p.state==='friend'?'Already friends':'Request sent');
    }else if(!p.departed && !p.released && !p.inactive)friendAction(d,info,owner,p);
    import('/avatars3d/studio.js').then(m=>d.open && m.preview(d,av,p.acc||'')).then(()=>{
      if(d.open)note.textContent='Drag to turn';
    }).catch(()=>{note.textContent='3D preview unavailable'});
  }
  const trainFriend = (seat,target,op) => api({action:'friends',op,game:PAGE,room:seat.code,pid:seat.pid,tok:seat.tok,target});
  window.Platform = { canPlay, showRecord, guestNote, trainFriend, playerProfile, playerOptions, friendAction, trackRoom, roomJoined, friendIcon, joinAccepted, openFriends, mobileGames, masterBadge, royalTier, royalButton, gemLink, gemNames, itemNames, designTiers, designPreview, previewAvatar, previewButton, openLogin, openProfile, openShop, shopButton, settingsButton, botControls, optimisticBot, isPendingBot, pendingAvatar, headerNav, dealOptions, roomBar, roomSeats, clearRoom, guestOnly, needsRecovery, account: () => account, accountReady: () => !!config, refreshAccount, avatar, toast };
  // Signed in: pre-fill each game's "Your name" box with the account nickname (only when empty, never over what the player typed).
  const NAME_BOXES = '#gh-name, #gc-name, #tk-name';
  function fillNames() {
    const nick = account?.nick; if (!nick) return;
    document.querySelectorAll(NAME_BOXES).forEach((i) => {
      if (i.value || i.dataset.pfFilled || i.dataset.pfTyped) return;
      i.dataset.pfFilled = '1'; i.value = i.maxLength > 0 ? Array.from(nick).slice(0, i.maxLength).join('') : nick;
      i.dispatchEvent(new Event('input', { bubbles: true }));   // so the game's own state picks it up
    });
  }
  document.addEventListener('input', (e) => { if (e.isTrusted && e.target.matches?.(NAME_BOXES)) e.target.dataset.pfTyped = '1'; }, true);
  new MutationObserver(fillNames).observe(document.documentElement, { childList: true, subtree: true });
  let accountRead = 0;
  async function refreshAccount() {
    const read = ++accountRead, previous = account;
    try {
      const response = await real(API, { credentials: 'same-origin', signal: window.AbortSignal?.timeout?.(10000) });
      if (!response.ok) throw Error('Account unavailable');
      const j = await response.json();
      if (read !== accountRead || previous !== account) return;
      config = { ...j.config, gems: j.gems, catalog: j.catalog, dailyCap: j.dailyCap };
      account = j.account;pingFriends();
    } catch { config ||= { enabled: false }; }
    renderChip();
  }
  if(privateGame(PAGE))document.documentElement.classList.add('checking-game');
  refreshAccount().then(() => {
    if (!appLoginPage) return gemReturn();
    if (appMode === 'auto' && !/^[a-f0-9]{64}$/.test(appChallenge || '')) {
      return modal('Sign-in interrupted', el('p', { text: 'Close this sheet and try signing in again from the app.' }));
    }
    if (config?.enabled) return openLogin(true);
    modal('App sign-in unavailable', el('p', { text: 'Check your connection and try again.' }),
      el('button', { type: 'button', text: 'Try again', onclick: () => location.reload() }));
  });
  document.addEventListener('click', (e) => { if (tray && !e.composedPath().some((n) => n.matches?.('.pf-tray, #pf-dock'))) closeTray(); });
  document.addEventListener('keydown', (e) => {
    if(e.key==='Escape') {closeTray();if(overlay){e.preventDefault();e.stopImmediatePropagation();dismissModal();}}
    if(e.key==='Tab' && overlay) {
      const scope = overlay.querySelector('dialog[open]') || overlay;
      const controls=[...scope.querySelectorAll('button,input,select,textarea,a[href],summary,iframe,[tabindex="0"]')].filter(n=>!n.disabled && !n.closest('[inert]') && n.getClientRects().length);
      const first=controls[0],last=controls.at(-1);if(!first)return;
      if(e.shiftKey && (document.activeElement===first || !controls.includes(document.activeElement))){e.preventDefault();last.focus();}
      else if(!e.shiftKey && (document.activeElement===last || !controls.includes(document.activeElement))){e.preventDefault();first.focus();}
    }
  });
})();

// ---------- keep phones cool ----------
// A looping glow or shimmer made of box-shadow, background-position, filter or an SVG stroke makes the browser repaint the
// screen 60-120 times a second for as long as it runs, which is what heats a phone up. Each one finishes the round it is
// on and then rests until that part of the screen is drawn again. Loops that only move or fade (transform / opacity)
// are cheap and keep going, and a few that carry meaning (a clock in its last seconds, a live microphone) never stop.
(() => {
  if (!document.getAnimations) return;
  const CHEAP = new Set(['transform', 'opacity', 'translate', 'rotate', 'scale', 'offset', 'computedOffset', 'easing', 'composite']);
  const KEEP = new Set(['urgent', 'clock-urgent', 'rec-pulse', 'live-bar']);
  const heavy = new Map();
  const cool = () => {
    if (document.hidden) return;
    for (const a of document.getAnimations()) {
      const name = a.animationName; if (!name || a.playState !== 'running' || KEEP.has(name)) continue;
      const t = a.effect && a.effect.getTiming(); if (!t || t.iterations !== Infinity) continue;
      let h = heavy.get(name);
      if (h === undefined) { h = a.effect.getKeyframes().some((k) => Object.keys(k).some((x) => !CHEAP.has(x))); heavy.set(name, h); }
      if (!h) continue;
      const dur = typeof t.duration === 'number' && t.duration > 0 ? t.duration : 1000;
      let n = Math.max(1, Math.ceil(((a.currentTime || 0) - (t.delay || 0)) / dur + 0.001)); if (/alternate/.test(t.direction) && n % 2) n++;
      try { a.effect.updateTiming({ iterations: n }); } catch {}
    }
  };
  setInterval(cool, 1000);
})();
