// A passenger's private receiver. The server never sends unsearched locations or walker identities.
// `roam` leaves out the area buttons: the traveller walks the 3D cabin and searches there.
window.trainReceiver = function (state, search, roam) {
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
  // Mirror the two earpieces so the missing half stays visible as a silhouette.
  const halves = d.found ? 2 : d.parts.length;
  const badge = document.createElement('span');
  badge.className = 'receiver-icon';
  badge.dataset.halves = halves;
  badge.setAttribute('aria-hidden', 'true');
  badge.innerHTML = '<svg viewBox="0 0 36 32" fill="none">' +
    [0, 1].map(i => `<g transform="${i ? 'translate(36 0) scale(-1 1)' : ''}" opacity="${i < halves ? 1 : 0.25}">
      <path d="M18 4C8 4 5 11 5 21" stroke="currentColor" stroke-width="4"/>
      <path d="M17 3Q7 3 5 14" stroke="#fff6da" stroke-width="1.4"/>
      <rect x="1" y="16" width="10" height="12" rx="4" fill="currentColor"/>
      <rect x="7" y="14" width="6" height="16" rx="3" fill="#243040" stroke="currentColor" stroke-width="2"/>
      <path d="M4 20v4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    </g>`).join('') + '</svg>';
  if (!d.found) {
    const zones = [
      [
        tr('Wardrobe', '衣柜', '衣櫃'),
        tr('Hat box', '帽盒'),
        tr('Coat', '外套'),
        tr('Boots', '靴子'),
        tr('Trunk', '大箱子'),
      ],
      [
        tr('Writing desk', '书桌', '書桌'),
        tr('Books', '书本', '書本'),
        tr('Clock', '时钟', '時鐘'),
        tr('Letters', '信件'),
        tr('Desk', '桌子'),
      ],
      [
        tr('Window seat', '窗边', '窗邊'),
        tr('Lamp', '台灯', '檯燈'),
        tr('Curtain', '窗帘', '窗簾'),
        tr('Seat', '座椅'),
        tr('Pillow', '枕头', '枕頭'),
      ],
      [
        tr('Tea cart', '茶车', '茶車'),
        tr('Tin', '茶罐'),
        tr('Teapot', '茶壶', '茶壺'),
        tr('Tray', '托盘', '托盤'),
        tr('Basket', '篮子', '籃子'),
      ],
      [
        tr('Sleeper berth', '卧铺', '臥鋪'),
        tr('Shelf', '置物架'),
        tr('Bag', '背包'),
        tr('Blanket', '毯子'),
        tr('Suitcase', '手提箱'),
      ],
    ];
    const [zone, ...labels] = zones[d.zone];
    if (roam) box.classList.add('walkabout');
    if (!d.legacy) labels.pop();
    const remaining = Math.max(0, d.moving - (Date.now() - state.receivedAt));
    const busy = !!d.pending || state.paused;
    const status = add('strong', roam ? tr('Find the receiver', '寻找窃听器', '尋找竊聽器') : zone + '   ·   ' + (d.zone + 1) + ' / 5');
    status.setAttribute('aria-live', 'polite');
    if (!roam) labels.forEach((label, i) => {
      const spot = d.zone * labels.length + i,
        tried = d.tried.includes(spot),
        checking = d.pending?.spot === spot;
      const half = d.parts.includes(spot);
      const b = add('button', (half ? '✓ ' : checking ? '◷ ' : tried ? '× ' : '⊕ ') + label);
      b.type = 'button';
      b.dataset.spot = spot;
      b.dataset.pin = i;
      b.disabled = busy || tried;
      if (half) b.className = 'collected';
      if (checking) b.className = 'checking';
      b.onclick = () => search('search', spot);
    });
    const controls = add('div', '');
    controls.className = 'radio-nav';
    if (roam) controls.remove();
    else for (const dir of [-1, 1]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.walk = dir;
      b.textContent = dir < 0 ? '‹' : '›';
      b.setAttribute('aria-label', dir < 0 ? tr('Walk left', '向左走') : tr('Walk right', '向右走'));
      b.disabled = busy || !zones[d.zone + dir];
      b.onclick = () => search('roam', dir);
      controls.append(b);
    }
    const progress = d.legacy ? '' : d.parts.length + '/2 ' + tr('parts', '零件') + '  ·  ';
    const message =
      progress +
      (d.pending
        ? tr('Searching…', '搜索中…')
        : d.parts.includes(d.tried.at(-1))
          ? tr('Half found!', '找到一半！')
          : d.tried.length
            ? tr('Empty · ', '没有找到 · ', '沒有找到 · ') + d.tried.length + (d.legacy ? '/20' : '/15')
            : roam ? tr('Search what glints', '搜索闪光处', '搜尋閃光處') : tr('Find the receiver', '寻找窃听器', '尋找竊聽器'));
    const hint = add('em', message);
    hint.setAttribute('role', 'status');
    if (d.pending) {
      box.style.setProperty('--check-left', Math.max(0, d.pending.ms - (Date.now() - state.receivedAt)) + 'ms');
      box.classList.add('checking');
    }
    if (remaining > 0) {
      box.inert = true;
      box.classList.add('moving');
      setTimeout(() => {
        box.inert = false;
        box.classList.remove('moving');
      }, remaining);
    }
  } else if (!d.listening) {
    box.className = 'lt-radio attaching';
    add('strong', tr('Receiver assembled', '组装完成', '組裝完成'));
    add(
      'em',
      state.corridor?.at
        ? tr('Away from the door', '已离开房门', '已離開房門')
        : tr('Moving to the door…', '正在前往房门…', '正在前往房門…'),
    ).setAttribute('role', 'status');
    box.style.setProperty('--attach-left', (d.doorMs || 0) + 'ms');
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
    if (!m) add('em', tr('No footsteps since you reached the door', '暂时没有脚步声', '暫時沒有腳步聲'));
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
  if (!d.legacy || d.found) box.querySelector(d.found ? 'strong' : 'em').prepend(badge);
  return box;
};
