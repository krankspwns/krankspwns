// Private movement is local. Only an explicit cabin action submits a normal, fenced night choice.
import { carriage } from './last-train-carriage.js';

export function nightWalk({ send, sfx, finish }) {
  const canvas = document.createElement('canvas');
  const view = document.createElement('dialog');
  view.className = 'lt-walk';
  view.dataset.noTr = '';
  view.innerHTML = `
    <header><button class="back"></button><strong></strong><time></time></header>
    <aside></aside>
    <section>
      <nav><button class="prev">‹</button><button class="next">›</button></nav>
      <div role="status"><b></b><small></small></div>
      <footer><button class="leave"></button><button class="act"></button></footer>
    </section>`;
  const find = (q) => view.querySelector(q);
  const back = find('.back'),
    leave = find('.leave'),
    act = find('.act'),
    timer = find('time');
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
  const names = {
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
    text(open, tr('Walk the train · 3D', '步行探索 · 3D', '步行探索 · 3D'));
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
    text(find('aside'), notes.join('   /   '));
  }
  function walk(dir) {
    if (!view.open || inside || transition || action || busy) return;
    held = dir;
    if (pos === goal) goal += dir;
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
  leave.onclick = through;
  act.onclick = () => {
    if (!inside) return through();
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
    if (view.open) view.close();
    if (world) embed();
  }
  function show() {
    if (!mode || !world || view.open || busy) return;
    pos = goal = people.indexOf(me);
    inside = true;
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
  back.onclick = close;
  view.oncancel = (e) => {
    e.preventDefault();
    close();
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
      const seconds = Math.max(0, Math.ceil((s.deadline - s.now - (Date.now() - s.receivedAt)) / 1000));
      text(timer, seconds + 's');
      timer.classList.toggle('low', seconds <= 5);
      if (transition) {
        const t = (now - started) / (calm ? 180 : 740);
        inside = transition === 'out' ? t < 0.38 : t >= 0.62;
        opening = inside ? 0 : Math.min(1, (transition === 'out' ? 1 - t : t) * 2.4);
        turn = transition === 'out' ? 0 : Math.PI;
        if (t >= 1) {
          transition = null;
          turn = 0;
          opening = 0;
          update();
        }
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
          if (held) goal += held;
          else turn = 0;
        }
        update();
      }
      if (action) {
        progress = (now - started) / (calm ? 320 : 940);
        if (progress >= 1) {
          action = null;
          close();
          finish();
          return;
        }
      }
    }
    world.draw({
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
    if (action) return;
    mode = data.mode;
    if (mode) {
      arrows.forEach((b, i) =>
        b.setAttribute('aria-label', i ? tr('Walk right', '向右走') : tr('Walk left', '向左走')),
      );
      view.setAttribute('aria-label', tr('Night carriage', '夜间车厢', '夜間車廂'));
      document.querySelector('.action-console')?.prepend(open);
      update();
      if (fresh && !data.error && !busy && !document.querySelector('dialog[open]')) show();
    } else close();
    if (!view.open) embed();
  }
  return { sync, dispose, acting: () => !!action };
}
