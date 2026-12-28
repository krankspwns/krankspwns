// Smooth local movement between server-confirmed, role-filtered corridor snapshots.
import { carriage } from './last-train-carriage.js?cabin=8';

export function nightWalk({ notebook, tools, send, sfx, syncTeamVoice, finish, move, observe, loopLayout, loopPosition, loopPoint, loopLength }) {
  let canvas = document.createElement('canvas');
  const view = document.createElement('dialog');
  view.className = 'lt-walk';
  view.dataset.noTr = '';
  view.innerHTML = `
    <div class="cabin-signs" aria-hidden="true" hidden></div>
    <header><div class="night-shortcuts"></div><strong></strong><svg class="route" viewBox="27 50 286 130" hidden></svg><div class="walk-tools"><time></time></div></header>
    <div class="roam" hidden><i><span></span></i></div><aside></aside><div class="notice"></div>
    <div class="extra"><button class="secret signal"></button></div>
    <div class="receiver"></div><section>
      <button class="scout signal" hidden></button><nav><button class="prev">‹</button><button class="next">›</button></nav>
      <div role="status"><b></b><small></small></div>
      <footer><button class="choose signal" hidden></button><button class="search signal" hidden></button><button class="leave signal"></button><button class="act signal"></button></footer>
    </section>`;
  const find = (q) => view.querySelector(q);
  const optionalTools = [];
  for (const [source,label,openTool,status] of tools) {
    const button = document.createElement('button');
    button.className = 'night-tool';
    button.setAttribute('aria-label',label);
    button.title = label;
    button.innerHTML = source.querySelector('svg').outerHTML.replaceAll('lt-', 'night-tool-').replaceAll('ltmap','nightmap').replaceAll('ltrf','nightrf');
    button.onclick = () => { release(); openTool(); };
    if (status) optionalTools.push([button,status]);
    else find('.night-shortcuts').append(button);
  }
  const leave = find('.leave'),
    act = find('.act'),
    timer = find('time');
  const notesButton = notebook.nightButton();
  notesButton.addEventListener('click', release);
  timer.before(notesButton);
  const scout = find('.scout');
  const search = find('.search'),
    choose = find('.choose'),
    floor = find('.roam');
  const arrows = [find('.prev'), find('.next')];
  const open = document.createElement('button');
  open.className = 'lt-enter-walk';
  open.dataset.noTr = '';
  const keys = new Map([
    ['ArrowLeft', -1],
    ['ArrowRight', 1],
    ['a', -1],
    ['d', 1],
  ]);
  let world,
    frame,
    last = 0,
    s,
    people,
    me,
    key,
    mode,
    lang,
    calm,
    busy,
    failed = false;
  let pos,
    goal,
    held,
    inside,
    transition,
    started,
    action,
    turn,
    stepAt = 0;
  const tr = (en, zh, zht = zh) => (lang === 'en' ? en : lang === 'zh' ? zh : zht);
  let live,
    version = -1,
    received = 0,
    pending = false,
    watching = false,
    nextWatch = 0,
    pulseAt = 0,
    generation = 0;
  // Everyone may look around their own cabin, so a search never gives away a role.
  let rummage = null,
    explored = new Set(),
    foundParts = 0,
    looks = 0,
    heardPasses = 0,
    ask,
    tries = 0;
  const free = () =>
    view.open && !!world?.ready && inside && mine() && !action && !transition && (!live?.at || transition === 'out');
  const exit = () => (passenger() ? scout : leave);
  const names3 = () => [
    [tr('Hat box', '帽盒'), tr('Empty. It smells of cedar.', '空的，有雪松味。', '空的，有雪松味。')],
    [tr('Coat', '外套'), tr('Only a button and old lint.', '只有一颗纽扣和线头。', '只有一顆鈕扣和線頭。')],
    [tr('Boots', '靴子'), tr('Still warm. Nothing inside.', '还有余温，里面没东西。', '還有餘溫，裡面沒東西。')],
    [tr('Books', '书本', '書本'), tr('A pressed flower, nothing more.', '只有一朵压花。', '只有一朵壓花。')],
    [tr('Clock', '时钟', '時鐘'), tr('Three minutes slow.', '慢了三分钟。', '慢了三分鐘。')],
    [tr('Letters', '信件'), tr('Blank paper and dry ink.', '空白信纸和干墨水。', '空白信紙和乾墨水。')],
    [tr('Lamp', '台灯', '檯燈'), tr('Warm brass. Nothing hidden.', '黄铜温热，没有藏东西。', '黃銅溫熱，沒有藏東西。')],
    [tr('Curtain', '窗帘', '窗簾'), tr('Only the moon outside.', '窗外只有月亮。')],
    [tr('Seat', '座椅'), tr('A lost coin. Not yours.', '一枚别人掉的硬币。', '一枚別人掉的硬幣。')],
    [tr('Tin', '茶罐'), tr('Biscuit crumbs.', '饼干碎屑。', '餅乾碎屑。')],
    [tr('Teapot', '茶壶', '茶壺'), tr('Cold tea.', '凉掉的茶。', '涼掉的茶。')],
    [tr('Tray', '托盘', '托盤'), tr('Just a sugar cube.', '只有一块方糖。', '只有一塊方糖。')],
    [tr('Shelf', '置物架'), tr('Dust and a spare blanket.', '灰尘和备用毯子。', '灰塵和備用毯子。')],
    [tr('Bag', '背包'), tr('Socks. Many socks.', '袜子，好多袜子。', '襪子，好多襪子。')],
    [tr('Blanket', '毯子'), tr('Cosy, but empty.', '很暖和，但什么也没有。', '很暖和，但什麼也沒有。')],
  ];
  const device = () => (mode === 'passenger' && s.receiver && !s.receiver.legacy ? s.receiver : null);
  function searchControl() {
    const own = world?.cabin,
      on = free() && !!own;
    if (floor.hidden === on) floor.hidden = !on;
    view.classList.toggle('free', on);
    view.classList.toggle('loading', view.open && !world?.ready);
    const out = exit();
    own?.exits(on && !out.hidden && !out.disabled);
    const near = on ? own.near : '';
    const spot = near && near !== 'door' ? own.spot : -1;
    const done = spot >= 0 && (explored.has(spot) || device()?.tried.includes(spot));
    // The way out keeps its own button. Standing by the door only lights the handle.
    search.hidden = spot < 0 || done || !!rummage || !!device()?.pending || pending;
    if (search.hidden) return;
    search.dataset.spot = spot;
    signal(search, 'search', names3()[spot][0]);
  }
  search.onclick = () => {
    if (search.hidden || !free()) return;
    const spot = +search.dataset.spot,
      d = device();
    rest();
    sfx.play('rummage');
    if (d && !d.found) return post('search', { dir: spot });
    rummage = { spot, from: now() };
    searchControl();
  };
  choose.onclick = () => ask?.();
  let msg = '',
    messageEnd = 0,
    radioKey;
  const now = () => performance.now();
  const left = (field) => Math.max(0, (live?.[field] || 0) - (now() - received));
  const passenger = () => mode === 'passenger' || mode === 'support';
  const forced = () => !!live && (mode === 'attack' || mode === 'check');
  const extra = find('.extra'),
    secret = find('.secret'),
    note = find('.notice');
  function say(value, duration = 2300) {
    msg = value;
    messageEnd = now() + duration;
    text(note, value);
  }
  function snapshot(data) {
    if (!data || data.version < version || !data.corridor) return;
    version = data.version;
    live = data.corridor;
    received = now();
  }
  function refresh() {
    if (
      !live ||
      watching ||
      pending ||
      now() < nextWatch ||
      !view.open ||
      (!live.at && mode !== 'support' && mode !== 'attack')
    )
      return;
    nextWatch = now() + 350;
    watching = true;
    const owner = generation;
    observe()
      .then((data) => {
        if (owner === generation && data && !pending) {
          snapshot(data);
          update();
        }
      })
      .catch(() => {})
      .finally(() => (watching = false));
  }
  async function post(op, params = {}, success = () => {}) {
    if (pending) return;
    const owner = generation;
    pending = true;
    update();
    try {
      const data = await move(op, params);
      if (!data || owner !== generation) return;
      snapshot(data);
      s = data;
      pending = false;
      success();
    } catch (e) {
      if (owner !== generation) return;
      release();
      goal = pos = live?.at ? live.at - 1 : people.indexOf(me);
      say(e.message);
    } finally {
      if (owner === generation) {
        pending = false;
        update();
      }
    }
  }
  function beginStep(dir) {
    goal += dir;
    if (live) post('step', { dir });
  }
  const route = find('.route');
  let distances, marker;
  function mapPosition() {
    if (!distances || distances.length !== people.length) {
      const spots = Object.values(loopLayout(people.length));
      distances = spots.map((p) => loopPosition({ x: p.cx, y: p.cy }));
      route.innerHTML =
        '<rect x="67" y="75" width="206" height="80" rx="40" fill="#071224dd" stroke="#cc9d5a" stroke-width="7"/>' +
        distances
          .map((t, i) => {
            const { x, y } = loopPoint(t);
            return (
              '<circle cx="' +
              x +
              '" cy="' +
              y +
              '" r="17" fill="#122138" stroke="#ffdf91" stroke-width="2"/><text x="' +
              x +
              '" y="' +
              (y + 7) +
              '" text-anchor="middle" fill="white" font-size="21">' +
              (i + 1) +
              '</text>'
            );
          })
          .join('') +
        '<circle r="21" stroke="#6afed4" stroke-width="6" fill="#66ffd431"/>';
      marker = route.lastElementChild;
    }
    const n = people.length,
      i = ((Math.floor(pos) % n) + n) % n;
    const step = (distances[(i + 1) % n] - distances[i] + loopLength) % loopLength;
    const { x, y } = loopPoint(distances[i] + step * (pos - Math.floor(pos)));
    marker.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
  }
  function liveControls() {
    route.toggleAttribute('hidden', inside);
    find('strong').hidden = !inside;
    choose.hidden = !ask || !inside || !mine() || !!transition || !!action;
    if (!choose.hidden) signal(choose, 'power', tr('Use power', '使用技能'));
    const device = inside && !transition && mode === 'passenger' && s.receiver;
    const k = device
      ? [
          key,
          lang,
          device.zone,
          device.listening,
          device.pending?.spot,
          device.tried.length,
          device.log.length,
        ].join('/')
      : null;
    if (k !== radioKey) {
      radioKey = k;
      const slot = find('.receiver');
      slot.replaceChildren();
      if (device)
        slot.append(
          window.trainReceiver(s, (op, dir) =>
            post(op, { dir }, () => sfx.play(op === 'roam' ? 'nightStep' : 'tick')),
            !device.legacy,
          ),
        );
    }
    scout.hidden = !passenger();
    if (mode === 'rest') {
      extra.hidden = find('nav').hidden = leave.hidden = act.hidden = true;
      leave.disabled = act.disabled = true;
      const choice = s.me.medicineChoice || s.me.nightChoice;
      const status = s.me.group === 'saboteur'
        ? s.nightPhase === 2 ? tr('Vote closed', '投票结束', '投票結束')
          : live?.planted ? tr('Bomb planted · vote locked', '炸弹已放置 · 投票已锁定', '炸彈已放置 · 投票已鎖定')
          : tr('Attack vote locked', '袭击投票已锁定', '襲擊投票已鎖定')
        : choice?.dust ? tr('Traces collected', '取证完成', '取證完成')
        : choice ? tr('Action saved', '行动已确认', '行動已確認')
        : tr('Cabin ', '房间 ', '房間 ') + num(me);
      text(find('b'), status);
      const selected = people.find(p => p.id === (choice?.attackId || choice?.targetId));
      text(find('small'), selected ? num(selected) + ' · ' + selected.name : choice || s.me.group === 'saboteur' ? '' : tr('Look around while you wait', '可以四处看看', '可以四處看看'));
      return;
    }
    if (!live) return;
    extra.hidden = inside || !!transition || !!action;
    secret.disabled = pending || !stationary();
    signal(secret, live.hidden ? 'reveal' : 'hide', live.hidden ? tr('Reveal', '现身', '現身') : tr('Hide', '躲藏'));
    const locked = s.me.role === 'passenger' && s.round === 1;
    scout.hidden = !passenger() || !inside || locked;
    if (passenger()) {
      scout.disabled =
        !!transition || pending || locked || !live.remaining || !!device?.pending || device?.doorMs != null;
      signal(scout, 'scout', mode === 'support' ? tr('Walk to vote', '前往投票') : tr('Scout aisle', '探索走廊', '探索走廊'));
      if (!inside) {
        find('nav').hidden = false;
        leave.hidden = true;
        act.hidden = false;
        act.disabled = !stationary() || pending;
        const canVote = mode === 'support' && !mine() && !closed() && !live.hidden;
        signal(act, canVote ? 'vote' : 'home', canVote ? tr('Vote here', '在此投票') : tr('Go home', '回房'));
        text(
          find('small'),
          closed() ? closedLabel() : live.hidden
            ? tr('Hidden · move to reveal', '已隐藏 · 移动后现身', '已隱藏 · 移動後現身')
            : mode === 'support'
              ? tr('Watch for teammates', '留意队友', '留意隊友')
              : tr('All walkers appear as shadows', '所有人都显示为黑影', '所有人都顯示為黑影'),
        );
        return;
      }
      find('nav').hidden = true;
      act.hidden = leave.hidden = true;
      text(find('b'), tr('Cabin ', '房间 ', '房間 ') + num(me));
      text(
        find('small'),
        locked
          ? tr('Night 1 · Stay inside', '首夜请留在房内', '首夜請留在房內')
          : mode === 'support'
            ? tr('Vote at their door', '到目标门前投票', '到目標門前投票')
            : tr('Scout the loop', '探索环形走廊', '探索環形走廊'),
      );
      return;
    }
    if (closed()) {
      act.hidden = true;
      act.disabled = true;
      text(find('small'), closedLabel());
    } else if (live.empty && inside) {
      act.hidden = false;
      signal(
        act, mode === 'attack' ? 'bomb' : 'dust',
        mode === 'attack'
          ? tr('Plant bomb', '放置炸弹', '放置炸彈')
          : tr('Dust for traces', '撒粉取证', '撒粉取證'),
      );
      act.disabled = !stationary();
      text(
        find('small'),
        mode === 'attack'
          ? tr('Empty · plant to lock vote', '空房 · 放置后锁定投票', '空房 · 放置後鎖定投票')
          : tr('Empty · dust uses your check', '空房 · 取证会用掉调查', '空房 · 取證會用掉調查'),
      );
    } else if (!inside && forced()) {
      signal(act, mode, tr('Enter & ', '进入并', '進入並') + tr(...names[mode]));
      if (!blocked())
        text(find('small'), tr('Occupied cabin uses your skill', '有人就自动使用技能', '有人就自動使用技能'));
    }
    if (live.done || !live.remaining) leave.disabled = true;
    if (inside && mine() && !live.remaining)
      text(find('small'), tr('Patrol ended', '巡查结束', '巡查結束'));
    if (pending || action) {
      act.disabled = true;
      leave.disabled = true;
    }
  }
  secret.onclick = () => post('hide');
  function liveFrame(time) {
    if (!live) return;
    refresh();
    const danger = live.at && live.nearby.find((o) => !o.ally);
    if (danger && time - pulseAt > 900) {
      let offset = danger.seat - 1 - pos;
      offset -= Math.round(offset/people.length)*people.length;
      sfx.play('nightStep', offset*.65);
      pulseAt = time;
    }
    if (!transition && !action && (!inside || !mine()) && !pending && (!live.at || !left('remaining'))) {
      returnHome();
      return;
    }
    const info =
      live.at && !action
        ? tr('Outside ', '外出 ') +
          Math.ceil(left('remaining') / 1000) +
          's' +
          (live.hidden ? tr(' · Hidden', ' · 隐藏', ' · 隱藏') : '')
        : '';
    text(
      note,
      time < messageEnd
        ? msg
        : danger
          ? info + tr('  •  Movement nearby', '  •  附近有动静', '  •  附近有動靜')
          : info,
    );
    note.classList.toggle('alert', danger);
  }
  const names = {
    rest: ['Your cabin', '你的房间', '你的房間'],
    support: ['Lookout', '望风', '望風'],
    passenger: ['Night watch', '夜间观察', '夜間觀察'],
    attack: ['Attack', '袭击', '襲擊'],
    check: ['Inspect', '调查', '調查'],
    cover: ['Protect', '保护', '保護'],
    manifest: ['Check ticket', '验票', '驗票'],
    post: ['Watch', '监视', '監視'],
    guard: ['Guard', '守卫', '守衛'],
    pill: ['Give pill', '给药', '給藥'],
    heal: ['Heal', '治疗', '治療'],
    poison: ['Poison', '下毒'],
  };
  const num = (p) => String(p.seat).padStart(2, '0');
  const target = () => people[((Math.round(pos) % people.length) + people.length) % people.length];
  const mine = () => target().id === me.id;
  const closed = () => !target().alive || target().departed;
  const closedLabel = () => tr('Cabin closed', '房间已关闭', '房間已關閉');
  const stationary = () => pos === goal && !transition && !action;
  const medic = () => mode === 'medic';
  function power() {
    return medic() ? (s.me.patientId === target().id && s.me.medicine.heal ? 'heal' : 'poison') : mode;
  }
  function blocked() {
    const p = target(),
      last = s.me.used?.last;
    if (closed()) return closedLabel();
    if (mine()) return tr('Your cabin', '你的房间', '你的房間');
    if (['guard', 'post', 'pill'].includes(mode) && last?.round === s.round - 1 && p.id === last.targetId)
      return tr('Visited last night', '昨晚已去过', '昨晚已去過');
    if (medic() && !s.me.medicine[power()]) return tr('No medicine left', '药已用完', '藥已用完');
    return '';
  }
  function text(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }
  function signal(button, action, label) {
    if (button.dataset.action !== action) button.dataset.action = action;
    if (!button.firstElementChild) button.append(document.createElement('span'));
    text(button.firstElementChild, label);
  }
  function update() {
    if (!mode) return;
    const p = target(),
      home = mine(),
      stop = blocked(),
      still = stationary();
    const previous = s.me.reports?.find((r) => r.type === mode && r.targetId === p.id);
    const ally = s.me.allies?.some((a) => a.id === p.id);
    const label = tr(...names[power()]);
    text(
      open,
      passenger()
        ? s.receiver
          ? tr('Cabin receiver · 3D', '房间监听 · 3D', '房間監聽 · 3D')
          : tr('Night watch · 3D', '夜间观察 · 3D', '夜間觀察 · 3D')
        : tr('Walk the train · 3D', '步行探索 · 3D', '步行探索 · 3D'),
    );
    notesButton.setAttribute('aria-label', tr('Open private notebook', '打开私人笔记本', '開啟私人筆記本'));
    for (const [button,status] of optionalTools) {
      const {available,unread} = status();
      if (!available) button.remove();
      else if (!button.parentNode) find('.night-shortcuts').append(button);
      button.classList.toggle('unread', unread);
    }
    find('.night-shortcuts button').classList.toggle('unread', !!s.me.letters?.some(m=>m.to===s.meId && !m.read));
    text(
      find('strong'),
      tr('Night ', '夜晚 ') + s.round + '  /  ' + (medic() ? tr('Medic', '医生', '醫生') : label),
    );
    text(find('b'), num(p) + '   ·   ' + p.name + (ally && !home ? tr(' · Ally', ' · 队友', ' · 隊友') : ''));
    const hint =
      mode === 'attack'
        ? tr('Team vote · result at dawn', '团队投票 · 清晨揭晓', '團隊投票 · 清晨揭曉')
        : mode === 'cover'
          ? tr('One use · healing together is fatal', '仅一次 · 同时治疗会致命', '僅一次 · 同時治療會致命')
          : tr('One choice tonight', '今晚只能选择一次', '今晚只能選擇一次');
    text(
      find('small'),
      action
        ? tr('Acting…', '行动中…', '行動中…')
        : inside
          ? home
            ? tr('Leave to visit another cabin', '出门前往其他房间', '出門前往其他房間')
            : hint
          : stop ||
            (previous
              ? tr('Checked · night ', '已查 · 夜晚 ') + previous.round
              : tr('Tap or hold to walk', '轻按或长按行走', '輕按或長按行走')),
    );
    signal(leave, 'leave', tr('Leave', '出门', '出門'));
    // Live actions below supply their own icon and label together.
    if (!passenger() && !(inside && live?.empty) && (inside || !forced()))
      signal(act, inside ? power() : 'enter', inside ? label : tr('Enter', '进入', '進入'));
    leave.hidden = !inside;
    act.hidden = inside && home;
    act.disabled = busy || !still || !!stop;
    leave.disabled = busy || !still;
    find('nav').hidden = inside || !!transition;
    const notes = [];
    if (mode === 'attack' || mode === 'support' || (mode === 'rest' && s.me.group === 'saboteur')) {
      if (live?.lead && s.me.teamChoices?.length > 1)
        notes.push(tr('Attacker · ', '袭击者 · ', '襲擊者 · ') + people.find((p) => p.id === live.lead)?.name);
      if (s.event?.key === 'full-moon')
        notes.push(tr('Full moon · first 15s only', '满月 · 仅前15秒', '滿月 · 僅前15秒'));
      for (const v of s.me.teamChoices || []) {
        const t = people.find((p) => p.id === v.attackId);
        if (t) notes.push(people.find((p) => p.id === v.id)?.name + ' → ' + num(t));
      }
    }
    if (medic() && s.me.patientId)
      notes.push(tr('Attacked · ', '被袭 · ', '被襲 · ') + people.find((p) => p.id === s.me.patientId)?.name);
    for (const a of live?.team || [])
      notes.push(people.find((p) => p.id === a.id)?.name + ' ⇢ ' + String(a.seat).padStart(2, '0'));
    text(find('aside'), notes.join('   /   '));
    liveControls();
    searchControl();
  }
  function walk(dir) {
    if (!view.open || inside || transition || action || busy) return;
    held = dir;
    if (!pending && pos === goal) beginStep(dir);
    update();
  }
  // One horizontal stick with two independent tap and keyboard targets.
  const stick = find('nav');
  let pointer = null, center = 0, radius = 0;
  function rest() {
    walkKeys.clear();
    thumb = eye = null;
    floor.firstElementChild.removeAttribute('style');
    floor.firstElementChild.firstElementChild.removeAttribute('style');
    const own = world?.cabin;
    if (own) {
      own.input.x = own.input.y = 0;
      own.looking = false;
    }
  }
  // Inside your own cabin the left thumb walks and the right thumb looks around.
  const walkKeys = new Set();
  let thumb = null,
    eye = null;
  floor.onpointerdown = (e) => {
    const own = world?.cabin;
    if (!own || !free()) return;
    floor.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'mouse' && !thumb && e.clientX < innerWidth * 0.45) {
      thumb = { id: e.pointerId, x: e.clientX, y: e.clientY };
      floor.firstElementChild.style.cssText = 'left:' + e.clientX + 'px;top:' + e.clientY + 'px;bottom:auto;opacity:1';
    } else if (!eye) {
      eye = { id: e.pointerId, x: e.clientX, y: e.clientY };
      own.looking = true;
    }
  };
  floor.onpointermove = (e) => {
    const own = world?.cabin;
    if (!own) return;
    if (thumb?.id === e.pointerId) {
      let x = (e.clientX - thumb.x) / 46,
        y = (e.clientY - thumb.y) / 46;
      const reach = Math.max(1, Math.hypot(x, y));
      own.input.x = x /= reach;
      own.input.y = y /= reach;
      floor.firstElementChild.firstElementChild.style.transform = 'translate(' + x * 36 + 'px,' + y * 36 + 'px)';
    } else if (eye?.id === e.pointerId) {
      const speed = 3.4 / Math.min(innerWidth, 900);
      own.turn((e.clientX - eye.x) * speed, (e.clientY - eye.y) * speed * 0.7);
      eye.x = e.clientX;
      eye.y = e.clientY;
    }
  };
  floor.onpointerup = floor.onpointercancel = floor.onlostpointercapture = (e) => {
    const own = world?.cabin;
    if (thumb?.id === e.pointerId) {
      thumb = null;
      floor.firstElementChild.removeAttribute('style');
      floor.firstElementChild.firstElementChild.removeAttribute('style');
      if (own) own.input.x = own.input.y = 0;
    }
    if (eye?.id === e.pointerId) {
      eye = null;
      if (own) own.looking = false;
    }
  };
  const compass = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
  function stroll() {
    const own = world?.cabin;
    if (!own) return;
    let x = 0,
      y = 0;
    for (const k of walkKeys) {
      x += compass[k][0];
      y += compass[k][1];
    }
    own.input.x = Math.sign(x);
    own.input.y = Math.sign(y);
  }
  function release() {
    rest();
    held = 0;
    pointer = null;
    stick.style.removeProperty('--deflection');
  }
  function steer(e) {
    if (pointer !== e.pointerId) return;
    const x = Math.max(-1,Math.min(1,(e.clientX-center)/radius));
    stick.style.setProperty('--deflection', x*radius*.63+'px');
    const dir = Math.abs(x)<.16 ? 0 : Math.sign(x);
    if (!dir) held=0;
    else if (held!==dir) walk(dir);
  }
  stick.onpointerdown = e => {
    if (!e.isPrimary || e.button!==0) return;
    const box=stick.getBoundingClientRect();
    radius=box.width/2;
    center=box.left+radius;
    pointer=e.pointerId;
    stick.setPointerCapture(pointer);
    steer(e);
  };
  stick.onpointermove=steer;
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{
    if (e.pointerId===pointer) release();
  };
  arrows.forEach((b, i) => {
    b.onclick = (e) => {
      if (!e.detail) {
        walk(i ? 1 : -1);
        release();
      }
    };
  });
  function down(e) {
    if (!view.open || document.querySelector('dialog[open]:not(.lt-walk)') || document.body.classList.contains('notebook-open')) return;
    const k = e.key.toLowerCase();
    if (free()) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (compass[k]) {
        e.preventDefault();
        walkKeys.add(k);
        stroll();
      } else if (k === 'e' && !e.repeat) (search.hidden ? exit() : search).click();
      return;
    }
    if (keys.has(e.key)) {
      e.preventDefault();
      if (!e.repeat) walk(keys.get(e.key));
    }
    if (k === 'e' && !e.repeat && !(inside && mine())) act.click();
  }
  function up(e) {
    if (walkKeys.delete(e.key.toLowerCase())) stroll();
    if (keys.has(e.key)) release();
  }
  function through() {
    if (!stationary() || busy) return;
    release();
    transition = inside ? 'out' : 'in';
    started = performance.now();
    if (transition === 'in' && mine()) world?.cabin?.place(0, 1.2, 0, 0.25);
    sfx.play('door',inside ? -.38 : .38);
    update();
  }
  function commitEffect(kind) {
    action = kind;
    started = now();
    sfx.play('nightCast');
    update();
  }
  function returnHome() {
    release();
    action = transition = null;
    pos = goal = people.indexOf(me);
    if (!inside || !mine()) world?.cabin?.place(0, 1.2, 0, 0.25);
    inside = true;
    turn = 0;
    update();
  }
  scout.onclick = () => post('out', {}, through);
  leave.onclick = () => {
    if (!live) return through();
    if (passenger()) return;
    post(mine() ? 'out' : 'exit', {}, through);
  };
  act.onclick = () => {
    if (passenger()) {
      if (inside) return;
      if (mode === 'support' && !mine() && !closed() && !live.hidden)
        return post('mark', { targetId: target().id }, () => {
          returnHome();
          say(tr('Vote saved', '投票已保存', '投票已儲存'));
          finish();
        });
      return post('return', {}, () => {
        release();
        pos = goal = people.indexOf(me);
        through();
      });
    }
    if (blocked() || !stationary() || busy || pending) return;
    if (live?.empty) {
      const op = mode === 'attack' ? 'bomb' : 'dust';
      return post(op, { targetId: target().id }, () => commitEffect(op));
    }
    if (!inside) {
      if (!live) return through();
      return post('enter', { targetId: target().id }, through);
    }
    const targetId = target().id;
    action = power();
    started = performance.now();
    update();
    sfx.play('nightCast');
    send(
      medic() ? 'medicine' : 'night',
      action === 'attack' ? { attackId: targetId } : { power: action, targetId },
    );
  };
  function close() {
    release();
    action = transition = null;
    if (view.open) { view.close(); syncTeamVoice(); }
    if (world) embed();
  }
  function show() {
    if (!mode || !world || view.open || busy) return;
    pos = goal = live?.at ? live.at - 1 : people.indexOf(me);
    inside = !live?.at || live.empty;
    turn = 0;
    last = 0;
    view.prepend(canvas);
    document.body.append(view);
    view.showModal();
    syncTeamVoice();
    update();
  }
  function embed() {
    const cabin =
      (s?.receiver?.found && document.querySelector('.night-panels .lt-radio')) ||
      document.querySelector('.cabin-view');
    if (cabin && !cabin.closest('.infirmary,.conspiracy') && canvas.parentNode !== cabin) cabin.prepend(canvas);
    else if (!cabin || cabin.closest('.infirmary,.conspiracy')) canvas.remove();
  }
  open.onclick = show;
  view.oncancel = e => e.preventDefault();
  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (!canvas.isConnected || document.hidden) return;
    const active = view.open;
    if (!active && (now - last < (calm ? 200 : 60) || canvas.getBoundingClientRect().bottom < 0)) return;
    const dt = Math.min(0.09, (now - last) / 1000);
    if (active && calm && stationary() && now - last < 100) return;
    last = now;
    let opening = 0, crossing = 0, fade = 0,
      progress = -1;
    if (active) {
      liveFrame(now);
      const seconds = Math.max(0, Math.ceil((s.deadline - s.now - (Date.now() - s.receivedAt)) / 1000));
      text(timer, seconds + 's');
      timer.classList.toggle('low', seconds <= 5);
      if (transition) {
        const home = mine();
        const t = (now - started) / (calm ? 180 : home ? 1300 : 740);
        const travel = transition === 'out' ? t : 1 - t;
        inside = travel < (home ? .68 : .38);
        if (home && !calm && inside) {
          crossing = Math.max(0, travel / .68);
          fade = Math.max(0, (crossing - .5) * 2);
        } else {
          opening = inside ? 0 : Math.max(0,Math.min(1,(1-travel) / (home ? .32 : .62)));
          turn = transition === 'out' ? 0 : Math.PI;
          if (home) fade = Math.max(0, 1 - (travel - .68) * 6);
        }
        if (t >= 1) {
          if (transition === 'in' && forced() && live.done) commitEffect(mode);
          transition = null;
          turn = 0;
          opening = crossing = 0;
          update();
        }
      } else if (held && !inside && !pending && pos === goal) {
        beginStep(held);
      } else if (pos !== goal) {
        const dir = Math.sign(goal - pos);
        turn = dir * 1.37;
        pos += dir * Math.min(dt * 1.94, Math.abs(goal - pos));
        if (now - stepAt > 225) {
          stepAt = now;
          sfx.play('nightStep',dir*.3);
        }
        if (Math.abs(goal - pos) < 0.001) {
          pos = goal;
          if (held && !pending) beginStep(held);
          else turn = 0;
        }
        update();
      }
      if (action) {
        progress = (now - started) / (calm ? 420 : action === 'dust' ? 1550 : action === 'bomb' ? 1250 : 940);
        // Keep the last frame while a crew action awaits server confirmation.
        progress = Math.min(1, progress);
        if (progress === 1 && !busy) {
          returnHome();
          finish();
          return;
        }
      }
    }
    if (active && !inside) mapPosition();
    // Resolve a look around your own cabin, and announce what a receiver search turned up.
    if (rummage && now - rummage.from > (calm ? 500 : 1500)) {
      explored.add(rummage.spot);
      say(names3()[rummage.spot][1]);
      rummage = null;
    }
    const kit = device();
    if (kit && kit.tried.length > looks) {
      const half = kit.parts.length > foundParts;
      if (half) {
        say(kit.found ? tr('Both halves found!', '两半都找到了！', '兩半都找到了！') : tr('Half found!', '找到一半！'));
        sfx.play('chime');
      } else say(tr('Nothing here', '这里没有', '這裡沒有'));
    }
    if (kit) {
      looks = kit.tried.length;
      foundParts = kit.parts.length;
    }
    const passes = kit?.listening && !live?.at ? kit.log.length : 0;
    if (active && passes > heardPasses) {
      const dir = kit.log.at(-1).dir;
      [-0.7, 0, 0.7].forEach((pan, i) => setTimeout(() => view.open && sfx.play('nightStep', pan * dir), i * 380));
    }
    heardPasses = passes;
    const roaming = active && inside && mine() && !action && !!world.ready;
    if (active) {
      searchControl();
      const shade = calm ? 1 : 1 - Math.min(1, fade);
      if (canvas.style.opacity !== String(shade)) canvas.style.opacity = shade;
    }
    const receiver = mode === 'passenger' && s.receiver && (!active || inside) && !live?.at ? s.receiver : null;
    const approach = receiver?.found
      ? 1 - Math.max(0, (receiver.doorMs || 0) - (Date.now() - s.receivedAt)) / receiver.doorDuration
      : null;
    world.draw({
      active,
      approach,
      free: roaming,
      leaving: transition === 'out' ? crossing : 0,
      searching: receiver?.pending?.spot ?? rummage?.spot ?? -1,
      searchProgress: receiver?.pending
        ? 1 - Math.max(0, receiver.pending.ms - (s.paused ? 0 : Date.now() - s.receivedAt)) / 2000
        : rummage ? (now - rummage.from) / 1500 : 0,
      tried: [...explored, ...(receiver?.tried || [])],
      heard: receiver?.listening ? receiver.log.length : null,
      heading: receiver?.log.at(-1)?.dir,
      live: active ? live : null,
      people,
      me,
      pos: active ? pos : people.indexOf(me),
      inside: !active || inside,
      home: !active || mine(),
      turn,
      walking: active && (pos !== goal || transition) ? 1 : 0,
      opening,
      progress,
      power: action,
      dt,
    });
  }
  function dispose() {
    if (view.open && live?.at && !pending && !matchMedia('(orientation: landscape)').matches)
      move('return', {}).catch(() => {});
    generation++;
    canvas.removeEventListener('webglcontextlost', fail);
    canvas.removeEventListener('modelerror', fail);
    close();
    cancelAnimationFrame(frame);
    view.remove();
    open.remove();
    canvas.remove();
    window.removeEventListener('blur', release);
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    world?.dispose();
    world = null;
  }
  // A lost graphics context gets one quiet retry on a fresh canvas. After that, say so plainly.
  let notice;
  function listen() {
    canvas.addEventListener('webglcontextlost', fail);
    canvas.addEventListener('modelerror', fail);
  }
  function restart() {
    canvas = document.createElement('canvas');
    listen();
    failed = false;
    key = undefined;
    finish();
  }
  function fail() {
    if (failed) return;
    failed = true;
    dispose();
    if (tries++ < 1) {
      setTimeout(() => !gone && restart(), 500);
      return;
    }
    explain();
  }
  function explain() {
    if (!mode || notice?.open || gone) return;
    notice = document.createElement('dialog');
    notice.className = 'lt-dialog lt-no3d';
    notice.dataset.noTr = '';
    notice.innerHTML = '<h2></h2><p></p><button type="button" class="gold"></button>';
    text(notice.querySelector('h2'), tr('The 3D cabin could not open', '无法打开 3D 房间', '無法開啟 3D 房間'));
    text(notice.querySelector('p'), tr(
      'Close other apps or tabs, then try again. If it still fails, update your browser or use another phone.',
      '请关闭其他应用或网页后重试。若仍无法打开，请更新浏览器或换一部手机。',
      '請關閉其他應用程式或網頁後重試。若仍無法開啟，請更新瀏覽器或換一部手機。',
    ));
    const again = notice.querySelector('button');
    text(again, tr('Try again', '重试', '重試'));
    again.onclick = () => {
      notice.close();
      restart();
    };
    notice.oncancel = (e) => e.preventDefault();
    const box = notice;
    box.onclose = () => {
      box.remove();
      if (notice === box) notice = null;
    };
    document.body.append(notice);
    notice.showModal();
  }
  let gone = false;
  listen();
  function sync(data) {
    if (failed) {
      s = data.state;
      mode = data.mode;
      lang = data.lang;
      if (!mode) notice?.close();
      else if (tries > 1) explain();
      return;
    }
    const stayInCabin =
      view.open &&
      inside &&
      s?.receiver &&
      data.state.receiver &&
      s.round === data.state.round &&
      s.match === data.state.match &&
      s.meId === data.state.meId;
    s = data.state;
    lang = data.lang;
    busy = data.busy;
    calm = data.calm;
    people = s.players
      .filter((p) => p.seat)
      .sort((a, b) => a.seat - b.seat)
      .map((p) => ({ ...p, cos: p.look || { av: 'fox' } }));
    me = people.find((p) => p.id === s.meId);
    const fresh = key !== data.key;
    ask = data.ask;
    if (fresh) {
      const night = s.code + '/' + s.match + '/' + s.round;
      if (night !== explored.night) {
        explored = new Set();
        explored.night = night;
        looks = s.receiver?.tried?.length || 0;
        foundParts = s.receiver?.parts?.length || 0;
      }
      rummage = null;
      radioKey = undefined;
      generation++;
      pending = false;
      version = -1;
      live = null;
      messageEnd = 0;
    }
    snapshot(s);
    if ((fresh && !stayInCabin) || data.error) {
      close();
      pos = goal = people.indexOf(me);
      inside = true;
      turn = 0;
    }
    key = data.key;
    if (!world) {
      try {
        world = carriage(canvas, calm, find('.cabin-signs'), { onSpot: searchControl, onStep: () => sfx.play('nightStep') });
      } catch {
        mode = data.mode;
        return fail();
      }
      window.addEventListener('blur', release);
      frame = requestAnimationFrame(draw);
      window.addEventListener('keydown', down);
      window.addEventListener('keyup', up);
    }
    if (action || pending || transition) return;
    mode = data.mode;
    if (mode === 'rest' && view.open && (!inside || !mine())) returnHome();
    if (mode) {
      arrows.forEach((b, i) =>
        b.setAttribute('aria-label', i ? tr('Walk right', '向右走') : tr('Walk left', '向左走')),
      );
      view.setAttribute('aria-label', tr('Night carriage', '夜间车厢', '夜間車廂'));
      if (matchMedia('(orientation: landscape)').matches)
        (document.querySelector('.action-console') || document.querySelector('.rest-note'))?.prepend(open);
      else {
        open.remove();
        if (view.open) close();
      }
      update();
      // Enter the shared 3D experience for every active role, including
      // receiver searches and supporting saboteurs.
      if (fresh && !data.error && !busy && matchMedia('(orientation: landscape)').matches &&
          !document.querySelector('dialog[open]')) show();
    } else close();
    if (!view.open) embed();
  }
  // Lets the browser tests stand the traveller beside a hiding place.
  view.stand = (...at) => world?.cabin?.place(...at);
  view.where = () => world?.cabin?.info();
  return {
    sync,
    dispose() {
      gone = true;
      notice?.close();
      dispose();
    },
    acting: () => !!action,
  };
}

// Reconstruct only the resolved attempt. Protection and the outcome remain private.
export function replay(state, calm) {
  const { by, target, bomb } = state.corridor.strike;
  const people = state.players
    .filter((p) => p.seat)
    .sort((a, b) => a.seat - b.seat)
    .map((p) => ({ ...p, cos: p.look || { av: 'fox' } }));
  const me = people.find((p) => p.id === by),
    pos = people.findIndex((p) => p.id === target);
  if (!me || pos < 0) return;
  const box = document.createElement('div');
  box.className = 'lt-strike';
  box.dataset.noTr = '';
  box.innerHTML = '<button type="button" aria-label="Close">×</button><b></b><canvas></canvas>';
  const canvas = box.querySelector('canvas');
  const lang = window.ltI18n.lang;
  const title = bomb
    ? lang === 'en'
      ? 'Bomb'
      : '爆破'
    : lang === 'en'
      ? 'Attack'
      : lang === 'zh'
        ? '袭击'
        : '襲擊';
  box.querySelector('b').textContent = title + ' · ' + me.name + ' → ' + people[pos].name;
  (document.querySelector('.lt-walk[open]') || document.body).append(box);
  let frame,
    world,
    start,
    last = performance.now(),
    timer,
    done = false;
  function close() {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    world?.dispose();
    box.remove();
  }
  box.querySelector('button').onclick = close;
  timer = setTimeout(close, 7500);
  try {
    world = carriage(canvas, calm);
  } catch {
    canvas.remove();
    return close;
  }
  canvas.addEventListener('modelerror', close);
  function draw(t) {
    const dt = Math.min(0.08, (t - last) / 1000);
    last = t;
    const progress = start ? Math.min(1, (t - start - 450) / 1650) : -1;
    const ready = world.draw({
      people,
      me,
      pos,
      inside: true,
      home: false,
      turn: 0,
      walking: 0,
      opening: 0,
      dt,
      progress: calm ? 0.59 : progress,
      power: bomb ? 'bomb' : 'attack',
    });
    if (ready && !start) {
      start = t;
      clearTimeout(timer);
      timer = setTimeout(close, 4200);
    }
    if (!done && (!start || (!calm && progress < 1))) frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return close;
}
