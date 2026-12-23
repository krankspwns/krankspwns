// A modal keeps the underlying game mounted and preserves focus across rotation.
(() => {
  const portrait = matchMedia('(orientation: portrait)');
  const prompt = document.createElement('dialog');
  prompt.id = 'rotate-game';
  prompt.setAttribute('aria-labelledby', 'rotate-title');
  prompt.setAttribute('aria-describedby', 'rotate-help');
  prompt.innerHTML = `
    <div>
      <svg aria-hidden="true" viewBox="0 0 128 112" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M23 45a44 44 0 0 1 79-10m-17-4 18 6 3-18"/>
        <g stroke="#fff6d7"><rect x="17" y="50" width="94" height="52" rx="11" fill="#223556"/>
          <path d="M28 71v10" stroke-width="4"/></g>
        <path d="m50 69 10 6 9-12 9 12 10-6-5 17H55Z" fill="currentColor" stroke-width="2"/>
      </svg>
      <h1 id="rotate-title" tabindex="-1" autofocus></h1><p id="rotate-help"></p>
      <a href="/?games=1"></a>
    </div>`;
  prompt.addEventListener('cancel', event => event.preventDefault());
  function show() {
    const lang = document.documentElement.lang;
    const [title, help, back] = lang === 'zh-TW'
      ? ['請將裝置轉為橫向', '此遊戲僅支援橫向模式。若畫面沒有旋轉，請關閉直向鎖定。', '返回遊戲大廳']
      : lang.startsWith('zh')
      ? ['请将设备转为横向', '此游戏仅支持横屏模式。若画面没有旋转，请开启自动旋转。', '返回游戏大厅']
      : ['Rotate to landscape', 'Turn your device sideways to play. If the screen stays upright, turn off rotation lock.', 'Back to games'];
    prompt.querySelector('h1').textContent = title;
    prompt.querySelector('p').textContent = help;
    prompt.querySelector('a').textContent = back;
    document.body.append(prompt);
    prompt.showModal();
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
