// Smooth local movement between server-confirmed, role-filtered corridor snapshots.
import { carriage } from './last-train-carriage.js';

export function nightWalk({ send, sfx, finish, move, observe }) {
  const canvas = document.createElement('canvas');
  const view = document.createElement('dialog');
  view.className = 'lt-walk';
  view.dataset.noTr = '';
  view.innerHTML = `
    <header><button class="back"></button><strong></strong><time></time></header>
    <aside></aside><div class="notice"></div>
    <div class="extra"><button class="lamp"></button><button class="secret"></button></div>
    <section>
      <button class="scout" hidden></button><nav><button class="prev">‹</button><button class="next">›</button></nav>
      <div role="status"><b></b><small></small></div>
      <footer><button class="leave"></button><button class="act"></button></footer>
    </section>`;
  const find = (q) => view.querySelector(q);
  const back = find('.back'),
    leave = find('.leave'),
    act = find('.act'),
    timer = find('time');
  const scout = find('.scout');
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
  let msg = '',
    messageEnd = 0,
    beat = 0,
    hits = 0,
    deadline = 0,
    playing = false;
  const now = () => performance.now();
  const left = (field) => Math.max(0, (live?.[field] || 0) - (now() - received));
  const passenger = () => mode === 'passenger';
  const forced = () => !!live && (mode === 'attack' || mode === 'check');
  const extra = find('.extra'),
    lamp = find('.lamp'),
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
      (!live.at && !left('peek') && mode !== 'attack')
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
  function activity() {
    if (playing) {
      const delta = Math.abs(now() - beat);
      if (delta < 215) {
        hits++;
        beat += 980;
        sfx.play('punch');
        if (hits === 3) {
          playing = false;
          post('listen', {}, () =>
            say(
              live.echo?.dir === 1
                ? tr('Steps heading right →', '脚步向右', '腳步向右')
                : live.echo?.dir === -1
                  ? tr('← Steps heading left', '脚步向左', '腳步向左')
                  : tr('Quiet nearby · last 12s', '附近12秒内没有动静', '附近12秒內沒有動靜'),
              5200,
            ),
          );
        }
      } else {
        hits = 0;
        beat = now() + 700;
        sfx.play('tick');
      }
    } else {
      playing = true;
      beat = now() + 720;
      deadline = now() + 10000;
      hits = 0;
    }
    update();
  }
  function liveControls() {
    scout.hidden = !passenger();
    if (!live) return;
    const peek = left('peek') > 0;
    view.classList.toggle('peek', peek);
    extra.hidden = inside || !!transition || !!action;
    secret.disabled = pending || !stationary();
    lamp.disabled = secret.disabled || !live.battery || !!left('light');
    lamp.hidden = mode !== 'check';
    text(lamp, '◉ ' + tr('Torch', '照明') + ' ×' + live.battery);
    text(secret, live.hidden ? tr('Reveal', '现身', '現身') : tr('Hide', '躲藏'));
    scout.hidden = !passenger() || !inside;
    if (passenger()) {
      scout.disabled = !!transition || pending || playing || peek || !live.remaining;
      text(scout, tr('Scout aisle', '探索走廊', '探索走廊'));
      if (!inside) {
        find('nav').hidden = false;
        leave.hidden = true;
        act.hidden = false;
        act.disabled = !stationary() || pending;
        text(act, tr('Go home', '回房'));
        text(
          find('small'),
          live.hidden
            ? tr('Hidden · move to reveal', '已隐藏 · 移动后现身', '已隱藏 · 移動後現身')
            : tr('All walkers appear as shadows', '所有人都显示为黑影', '所有人都顯示為黑影'),
        );
        return;
      }
      find('nav').hidden = true;
      act.hidden = false;
      leave.hidden = false;
      leave.disabled = pending || playing || peek || !live.uses;
      act.disabled = pending || peek || !live.uses;
      text(leave, peek ? Math.ceil(left('peek') / 1000) + 's' : tr('Peek', '偷看'));
      text(act, playing ? tr('Tap', '轻按', '輕按') + ' ' + hits + '/3' : tr('Listen', '听声', '聽聲'));
      text(
        find('b'),
        tr('Cabin ', '房间 ', '房間 ') + num(me) + ' · ' + live.uses + tr(' chances', ' 次机会', ' 次機會'),
      );
      text(
        find('small'),
        playing
          ? tr('Tap on each gold pulse', '金圈亮起时轻按', '金圈亮起時輕按')
          : peek
            ? tr('Watch for shadows', '留意黑影')
            : tr('Watch the aisle or trace footsteps', '观察走廊或追踪脚步', '觀察走廊或追蹤腳步'),
      );
      return;
    }
    if (live.empty && inside) {
      act.hidden = false;
      text(
        act,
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
      text(act, tr('Enter & ', '进入并', '進入並') + tr(...names[mode]));
      if (!blocked())
        text(find('small'), tr('Occupied cabin uses your skill', '有人就自动使用技能', '有人就自動使用技能'));
    }
    if (live.done || !live.remaining) leave.disabled = true;
    if (inside && mine() && !live.remaining)
      text(find('small'), tr('Patrol ended · use Console', '巡查结束 · 返回控制台', '巡查結束 · 返回控制台'));
    if (pending || action) {
      act.disabled = true;
      leave.disabled = true;
    }
  }
  lamp.onclick = () => post('flash', {}, () => sfx.play('pop'));
  secret.onclick = () => post('hide');
  function liveFrame(time) {
    if (!live) return;
    refresh();
    const peek = left('peek') > 0;
    if (playing) {
      if (time > deadline) {
        playing = false;
        update();
      } else {
        if (time > beat + 215) {
          beat += 980;
          hits = 0;
          update();
        }
        const pulse = Math.abs(time - beat) < 215;
        act.classList.toggle('lit', pulse);
        if (pulse && time - pulseAt > 500) {
          pulseAt = time;
          sfx.play('tick');
        }
      }
    } else act.classList.remove('lit');
    if (passenger()) liveControls();
    const danger = (live.at || peek) && live.nearby.some((o) => !o.ally);
    if (danger && time - pulseAt > 900) {
      sfx.play('nightStep');
      pulseAt = time;
    }
    if (!transition && !action && (!inside || !mine()) && !pending && (!live.at || !left('remaining'))) {
      close();
      finish();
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
  const stationary = () => pos === goal && !transition && !action;
  const medic = () => mode === 'medic';
  function power() {
    return medic() ? (s.me.patientId === target().id && s.me.medicine.heal ? 'heal' : 'poison') : mode;
  }
  function blocked() {
    const p = target(),
      last = s.me.used?.last;
    if (!p.alive) return tr('Empty cabin', '空房');
    if (mine()) return tr('Your cabin', '你的房间', '你的房間');
    if (['guard', 'post', 'pill'].includes(mode) && last?.round === s.round - 1 && p.id === last.targetId)
      return tr('Visited last night', '昨晚已去过', '昨晚已去過');
    if (medic() && !s.me.medicine[power()]) return tr('No medicine left', '药已用完', '藥已用完');
    return '';
  }
  function text(el, value) {
    if (el.textContent !== value) el.textContent = value;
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
        ? tr('Scout, peek & listen · 3D', '探索、窥视与听声 · 3D', '探索、窺視與聽聲 · 3D')
        : tr('Walk the train · 3D', '步行探索 · 3D', '步行探索 · 3D'),
    );
    text(back, '‹ ' + tr('Console', '控制台'));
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
    text(leave, tr('Leave', '出门', '出門'));
    text(act, inside ? label : tr('Enter', '进入', '進入'));
    leave.hidden = !inside;
    act.hidden = inside && home;
    act.disabled = busy || !still || !!stop;
    leave.disabled = busy || !still;
    act.classList.toggle('danger', inside && ['attack', 'poison'].includes(power()));
    find('nav').hidden = inside;
    const notes = [];
    if (mode === 'attack') {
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
  }
  function walk(dir) {
    if (!view.open || inside || transition || action || busy || pending) return;
    held = dir;
    if (pos === goal) beginStep(dir);
    update();
  }
  function release() {
    held = 0;
  }
  arrows.forEach((b, i) => {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      walk(i ? 1 : -1);
    };
    b.onlostpointercapture = b.onpointercancel = b.onpointerup = release;
    b.onclick = (e) => {
      if (!e.detail) {
        walk(i ? 1 : -1);
        release();
      }
    };
  });
  function down(e) {
    if (!view.open) return;
    if (keys.has(e.key)) {
      e.preventDefault();
      if (!e.repeat) walk(keys.get(e.key));
    }
    if (e.key === 'e' && !e.repeat) (inside && mine() ? leave : act).click();
  }
  function up(e) {
    if (keys.has(e.key)) release();
  }
  function through() {
    if (!stationary() || busy) return;
    release();
    transition = inside ? 'out' : 'in';
    started = performance.now();
    sfx.play('door');
    update();
  }
  function commitEffect(kind) {
    action = kind;
    started = now();
    sfx.play('nightCast');
    update();
  }
  scout.onclick = () => post('out', {}, through);
  leave.onclick = () => {
    if (!live) return through();
    if (passenger()) return post('peek', {}, () => sfx.play('door'));
    post(mine() ? 'out' : 'exit', {}, through);
  };
  act.onclick = () => {
    if (passenger()) {
      if (inside) return activity();
      return post('return', {}, () => {
        release();
        pos = goal = people.indexOf(me);
        inside = true;
        turn = 0;
        sfx.play('door');
      });
    }
    if (live?.empty) {
      const op = mode === 'attack' ? 'bomb' : 'dust';
      return post(op, { targetId: target().id }, () => commitEffect(op));
    }
    if (!inside) {
      if (!live) return through();
      return post('enter', { targetId: target().id }, through);
    }
    if (!stationary() || busy || blocked()) return;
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
    playing = false;
    if (view.open) view.close();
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
    update();
  }
  function embed() {
    const cabin = document.querySelector('.cabin-view');
    if (cabin && !cabin.closest('.infirmary,.conspiracy') && canvas.parentNode !== cabin) cabin.prepend(canvas);
    else if (!cabin || cabin.closest('.infirmary,.conspiracy')) canvas.remove();
  }
  open.onclick = show;
  back.onclick = () => {
    if (pending) return;
    if (live?.at)
      return post('return', {}, () => {
        close();
        finish();
      });
    close();
    finish();
  };
  view.oncancel = (e) => {
    e.preventDefault();
    back.click();
  };
  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (!canvas.isConnected || document.hidden) return;
    const active = view.open;
    if (!active && (now - last < (calm ? 200 : 60) || canvas.getBoundingClientRect().bottom < 0)) return;
    const dt = Math.min(0.09, (now - last) / 1000);
    if (active && calm && stationary() && now - last < 100) return;
    last = now;
    let opening = 0,
      progress = -1;
    if (active) {
      liveFrame(now);
      const seconds = Math.max(0, Math.ceil((s.deadline - s.now - (Date.now() - s.receivedAt)) / 1000));
      text(timer, seconds + 's');
      timer.classList.toggle('low', seconds <= 5);
      if (transition) {
        const t = (now - started) / (calm ? 180 : 740);
        inside = transition === 'out' ? t < 0.38 : t >= 0.62;
        opening = inside ? 0 : Math.min(1, (transition === 'out' ? 1 - t : t) * 2.4);
        turn = transition === 'out' ? 0 : Math.PI;
        if (t >= 1) {
          if (transition === 'in' && forced() && live.done) commitEffect(mode);
          transition = null;
          turn = 0;
          opening = 0;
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
          sfx.play('nightStep');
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
        if (progress >= 1) {
          action = null;
          close();
          finish();
          return;
        }
      }
    }
    world.draw({
      live: active ? live : null,
      peek: active && left('peek') > 0,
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
  function fail() {
    if (failed) return;
    failed = true;
    dispose();
    finish();
  }
  canvas.addEventListener('webglcontextlost', fail);
  canvas.addEventListener('modelerror', fail);
  function sync(data) {
    if (failed) return;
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
    if (fresh) {
      generation++;
      pending = false;
      version = -1;
      live = null;
      messageEnd = 0;
    }
    snapshot(s);
    if (fresh || data.error) {
      close();
      pos = goal = people.indexOf(me);
      inside = true;
      turn = 0;
    }
    key = data.key;
    if (!world) {
      try {
        world = carriage(canvas, calm);
      } catch {
        return fail();
      }
      window.addEventListener('blur', release);
      frame = requestAnimationFrame(draw);
      window.addEventListener('keydown', down);
      window.addEventListener('keyup', up);
    }
    if (action || pending || transition) return;
    mode = data.mode;
    if (mode) {
      arrows.forEach((b, i) =>
        b.setAttribute('aria-label', i ? tr('Walk right', '向右走') : tr('Walk left', '向左走')),
      );
      view.setAttribute('aria-label', tr('Night carriage', '夜间车厢', '夜間車廂'));
      (document.querySelector('.action-console') || document.querySelector('.rest-note'))?.prepend(open);
      update();
      if (fresh && !passenger() && !data.error && !busy && !document.querySelector('dialog[open]')) show();
    } else close();
    if (!view.open) embed();
  }
  return { sync, dispose, acting: () => !!action };
}
