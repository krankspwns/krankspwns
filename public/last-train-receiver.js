// A passenger's private receiver. The server never sends unsearched locations or walker identities.
window.trainReceiver = function (state, search) {
  const d = state.receiver,
    lang = window.ltI18n.lang;
  const tr = (en, zh, zht = zh) => (lang === 'en' ? en : lang === 'zh' ? zh : zht);
  const box = document.createElement('div');
  box.className = 'lt-radio ' + (d.found ? 'tuned' : 'searching');
  box.dataset.noTr = '';
  function add(tag, label) {
    const child = document.createElement(tag);
    child.textContent = label;
    box.append(child);
    return child;
  }
  if (!d.found) {
    add('strong', tr('Find the listening device', '寻找窃听器', '尋找竊聽器'));
    const labels = [
      tr('Lamp', '台灯', '檯燈'),
      tr('Curtain', '窗帘', '窗簾'),
      tr('Pillow', '枕头', '枕頭'),
      tr('Drawer', '抽屉', '抽屜'),
      tr('Seat', '座椅'),
    ];
    labels.forEach((label, i) => {
      const tried = d.tried.includes(i);
      const b = add('button', (tried ? '× ' : '⊕ ') + label);
      b.type = 'button';
      b.dataset.spot = i;
      b.disabled = tried || state.paused;
      b.onclick = () => search(i);
    });
    add('em', tr('Tap a hiding place to search', '点击藏匿处搜索', '點擊藏匿處搜索'));
  } else {
    const n = d.count,
      m = d.log.length;
    add(
      'strong',
      (state.phase === 'night' ? tr('Listening', '监听中', '監聽中') : tr('Night', '夜晚') + ' ' + state.round) +
        '  ·  ' +
        n +
        tr(n === 1 ? ' walker' : ' walkers', ' 人') +
        '  /  ' +
        m +
        tr(m === 1 ? ' pass' : ' passes', ' 次'),
    );
    if (!m) add('em', tr('No footsteps since you tuned in', '暂时没有脚步声', '暫時沒有腳步聲'));
    const log = add('ol', '');
    log.tabIndex = 0;
    d.log.forEach(({ walker, dir }, index) => {
      const row = document.createElement('li');
      row.textContent = String(index + 1).padStart(2, '0') + '   ' + tr('Walker ', '行人 ') + walker;
      const arrow = document.createElement('span');
      arrow.textContent =
        dir === 1 ? tr('From left →', '左侧来 →', '左側來 →') : tr('← From right', '← 右侧来', '← 右側來');
      row.append(arrow);
      log.append(row);
    });
    requestAnimationFrame(() => (log.scrollTop = log.scrollHeight));
  }
  return box;
};
