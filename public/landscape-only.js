// A modal keeps the underlying game mounted and preserves focus across rotation.
(() => {
  const portrait = matchMedia('(orientation: portrait)');
  const prompt = document.createElement('dialog');
  prompt.id = 'rotate-game';
  prompt.setAttribute('aria-labelledby', 'rotate-title');
  prompt.setAttribute('aria-describedby', 'rotate-help');
  const train = location.pathname.endsWith('/last-train.html');
  const vault = location.pathname.endsWith('/vault.html');
  prompt.dataset.game = vault ? 'vault' : train ? 'train' : 'crown';
  prompt.innerHTML = `
    <div class="turn-scene" aria-hidden="true"></div>
    <a href="/?games=1">
      <svg width="25" height="25" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M11 5 4 12l7 7M5 12h15" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </a>
    <div class="turn-content">
      <div class="turn-name"><span>${vault ? 'Vault' : train ? 'Last' : 'Crown'}</span> <span>${vault ? 'Rush' : train ? 'Train' : 'Clash'}</span></div>
      <div class="turn-demo" aria-hidden="true">
        <svg viewBox="0 0 240 180" fill="none">
          <g stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="5">
            <path d="M22 60Q36 10 108 10M96 2l13 8-13 10" transform="translate(0 4)"/>
            <path d="M22 60Q36 10 108 10M96 2l13 8-13 10" transform="rotate(180 120 90) translate(0 4)"/>
          </g>
          <path fill="currentColor" d="M184 12q1 13 12 14-11 1-12 14-1-13-12-14 11-1 12-14M59 142q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11M211 29l3 5-3 5-3-5zM29 141l3 5-3 5-3-5z"/>
        </svg>
        <div class="turn-phone"><div class="turn-face"></div></div>
      </div>
      <h1 id="rotate-title" tabindex="-1" autofocus></h1><p id="rotate-help"></p>
    </div>`;
  prompt.addEventListener('cancel', event => event.preventDefault());
  const game = document.getElementById(train ? 'lt-app' : 'app');
  const face = prompt.querySelector('.turn-face');
  let current, controller;
  function clearAvatar() {
    controller?.abort();
    controller = current = null;
    face.replaceChildren();
  }
  function updateAvatar() {
    if (!prompt.open) return;
    const look = game.rotationLook?.();
    if (!look?.av && !window.Platform?.accountReady()) return;
    const av = window.AvatarArt?.has(look?.av) ? look.av : (train ? 'fox' : 'goldlion');
    const acc = look?.acc || '';
    if (current?.av === av && current.acc === acc) return;
    clearAvatar();
    current = { av, acc };
    controller = new AbortController();
    const { signal } = controller;
    const slot = document.createElement('div');
    slot.dataset.model = av;
    slot.dataset.acc = acc;
    const canvas = document.createElement('canvas');
    slot.append(AvatarArt.el(av, acc), canvas);
    face.append(slot);
    canvas.addEventListener('webglcontextlost', () => slot.classList.remove('ready'), {once:true});
    import('/avatars3d/studio.js').then(({preview}) => {
      if (!signal.aborted) return preview(slot, av, acc, signal);
    }).catch(() => {}); // Keep the equipped portrait when 3D is unavailable.
  }
  const roomChanges = new MutationObserver(updateAvatar);
  window.addEventListener('platform-account-change', updateAvatar);
  function show() {
    const lang = document.documentElement.lang;
    const [title, help, back] = lang === 'zh-TW'
      ? ['請將裝置轉為橫向', '畫面沒轉動？請關閉直向鎖定。', '返回遊戲大廳']
      : lang.startsWith('zh')
      ? ['请将设备转为横向', '屏幕没转动？请开启自动旋转。', '返回游戏大厅']
      : ['Rotate to landscape', 'Still upright? Turn off rotation lock.', 'Back to games'];
    prompt.querySelector('h1').textContent = title;
    prompt.querySelector('p').textContent = help;
    prompt.querySelector('a').setAttribute('aria-label', back);
    document.body.append(prompt);
    prompt.showModal();
    updateAvatar();
    roomChanges.observe(game, {childList:true});
  }

  // A round can open another modal while the player is holding the phone upright.
  const watch = new MutationObserver(records => {
    if (records.some(({target}) => target !== prompt && target.matches('dialog[open]'))) {
      prompt.close();
      prompt.showModal();
    }
  });
  function sync() {
    if (portrait.matches) {
      if (!prompt.open) show();
      watch.observe(document.body, {subtree:true, attributes:true, attributeFilter:['open']});
    } else {
      watch.disconnect();
      roomChanges.disconnect();
      clearAvatar();
      if (prompt.open) prompt.close();
      prompt.remove();
    }
  }
  window.addEventListener('keydown', event => {
    if (prompt.open) event.stopImmediatePropagation();
  }, true);
  if (portrait.addEventListener) portrait.addEventListener('change', sync);
  else portrait.addListener(sync);
  window.addEventListener('pageshow', sync);
  sync();
})();
