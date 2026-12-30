// A persistent surface so polling never replaces the microphone, chat input or canvas.
window.createTrainLounge = ({ el, avatar, lobbyFigure, mountTravellers, send, request, notebook, sfx, outs, reportsDialog, onState }) => {
  const node = (tag, cls, ...children) => el(tag, { class: cls }, ...children);
  const button = (label, onclick, cls = '') => el('button', { type: 'button', class: cls, onclick }, label);
  const book = notebook.nightButton();
  book.setAttribute('aria-label', 'Open private notebook');
  let panel,
    key,
    s,
    seat,
    clock,
    notice,
    body,
    feed,
    form,
    input,
    voice,
    finish,
    stopScene,
    selected,
    twice,
    previous,
    alertUntil,
    chatKey,
    carried,
    line,
    updateRoom,
    revealAt,
    lastCue;
  const name = (id) => s.players.find((p) => p.id === id)?.name || 'Traveller';
  const elapsed = () => s.duration - (s.remainingMs - (s.paused ? 0 : Date.now() - s.receivedAt)) / 1000;
  const playerTile = (p, model = false) =>
    node(
      'span',
      'floor-person',
      model ? node('span', 'floor-face cast-member', lobbyFigure(p)) : p.look && window.Platform?.avatar
        ? node('span', 'floor-face', Platform.avatar(p.look.av, '', p.look.acc, 44))
        : avatar(p, 'floor-face'),
      node('span', '', p.name),
    );
  const note = (message, ms = 3000) => {
    notice.textContent = message;
    alertUntil = Date.now() + ms;
  };
  function close(keep) {
    carried = stopScene?.(keep === true) || null;
    stopScene = updateRoom = null;
    voice?.stop();
    voice = null;
    panel?.close();
    panel?.remove();
    panel = null;
  }
  function show() {
    if (!panel || panel.open) return;
    panel.showModal();
    if (s.phase === 'morning') mountTravellers(panel);
  }
  function minimize() {
    if (!panel || !['morning', 'discussion', 'voting'].includes(s.phase)) return;
    voice?.leave();
    panel.close();
    if (s.phase === 'morning') mountTravellers(document.querySelector('.lounge-scene'));
  }
  function mountTimeVote() {
    const owner = seat;
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    const stage = node('div', 'time-lounge', canvas);
    const choices = [2, 3, 4, 5];
    const lanes = choices.map(m => button(node('b', '', m + ' min'), () => goTo(m)));
    const floor = node('div', 'floor-minutes', lanes);
    const tally = node('span', 'time-tally');
    const entry = s.history.at(-1);
    const losses = entry?.outs || [];
    const report = node('div', 'time-news', losses.length
      ? losses.map(p => name(p.id) + ' is out').join(' · ') : 'Everyone is still aboard.');
    const bar = node('div', 'time-bar', tally, report);
    if (losses.length) {
      const details = node('div', 'time-details', outs(entry, true));
      details.hidden = true;
      const toggle = button('Morning report', () => {
        details.hidden = !details.hidden;
        toggle.setAttribute('aria-expanded', !details.hidden);
        if (!details.hidden) mountTravellers(panel);
      });
      toggle.setAttribute('aria-expanded', 'false');
      bar.append(toggle);
      body.append(details);
    }
    if (s.me.reports?.some(r => r.round === s.round)) bar.append(button('View private reports', reportsDialog));
    const stick = button(node('i', ''), () => {}, 'salon-stick');
    stick.setAttribute('aria-label', 'Drag to walk to a discussion time');
    stage.append(floor, stick);
    body.append(stage, bar);
    const riders = s.players.filter(p => p.alive && !p.departed).map(person => {
      const own = person.id === s.meId;
      const tag = node('span', 'time-rider' + (own ? ' mine' : ''), playerTile(person),
        node('b', '', own ? 'You' : person.name));
      tag.dataset.rider = person.id;
      stage.append(tag);
      return { person, own, button: tag, mouth: 0 };
    });
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clamp = n => Math.max(0, Math.min(1, n));
    // The floor is 16 by 7.4 steps. The server uses the same quarters.
    const WIDE = 16, DEEP = 7.4;
    const zoneOf = (x, y) => Math.hypot((x - .5) * WIDE, (y - .5) * DEEP) < 1.5 ? null
      : 2 + (x >= .5 ? 1 : 0) + (y >= .5 ? 2 : 0);
    const mine = riders.find(r => r.own);
    // Everyone gathers on the medallion, facing out, until they walk.
    riders.forEach((r, i) => {
      const a = (i + .5) / riders.length * Math.PI * 2;
      r.start = { x: .5 + Math.sin(a) * 1.08 / WIDE, y: .5 - Math.cos(a) * 1.02 / DEEP };
      const at = s.timeSpots?.[r.person.id] || r.start;
      r.x = at.x; r.y = at.y;
      r.goal = at;
    });
    let dead = false, sending = false, desired, locked, world, frame, last = 0, idle = false, nextSend = 0;
    async function publish() {
      const point = desired, sentAt = performance.now();
      desired = null;
      sending = true;
      try {
        const data = await request('minutes', { minutes: zoneOf(point.x, point.y), ...point }, owner, s);
        if (!dead) onState(data, owner);
      } catch (e) {
        if (!dead) note(e.message);
      } finally {
        sending = false;
        nextSend = sentAt + 160;
      }
    }
    function head(x, y) {
      if (dead || locked || !mine) return;
      mine.goal = desired = { x: clamp(x), y: clamp(y) };
      idle = false;
    }
    // The signs walk you to a free place in that quarter.
    function goTo(minutes) {
      const cx = minutes % 2 ? .77 : .23, cy = minutes > 3 ? .76 : .24;
      const free = [[0, 0], [-.07, 0], [.07, 0], [0, -.13], [0, .13], [-.14, 0], [.14, 0], [-.07, .13], [.07, .13], [-.07, -.13], [.07, -.13], [.14, .13]]
        .find(([x, y]) => riders.every(r => r.own || Math.hypot((r.goal.x - cx - x) * WIDE, (r.goal.y - cy - y) * DEEP) > 1.2)) || [0, 0];
      head(cx + free[0], cy + free[1]);
    }
    let pointer = null, vx = 0, vy = 0;
    const keys = new Set();
    function steer(e) {
      if (e.pointerId !== pointer) return;
      const rect = stick.getBoundingClientRect(), radius = rect.width * .32;
      const x = e.clientX - rect.left - rect.width / 2, y = e.clientY - rect.top - rect.height / 2;
      const length = Math.max(radius, Math.hypot(x, y));
      vx = x / length; vy = y / length;
      stick.firstChild.style.transform = 'translate(' + vx * radius + 'px,' + vy * radius + 'px)';
    }
    stick.onpointerdown = e => {
      if (pointer !== null || e.button !== 0) return;
      pointer = e.pointerId;
      stick.setPointerCapture(pointer);
      idle = false;
      steer(e);
    };
    stick.onpointermove = steer;
    stick.onlostpointercapture = stick.onpointercancel = stick.onpointerup = () => {
      pointer = null; vx = vy = 0;
      stick.firstChild.style.transform = '';
    };
    stage.onclick = e => {
      if (e.target.closest('button')) return;
      const rect = stage.getBoundingClientRect();
      const at = world?.pick(e.clientX - rect.left, e.clientY - rect.top);
      if (at) head(at.x, at.y);
    };
    const WALK = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
    panel.onkeydown = e => {
      if (!WALK[e.code]) return;
      e.preventDefault();
      keys.add(e.code);
      idle = false;
    };
    panel.onkeyup = e => keys.delete(e.code);
    panel.addEventListener('focusout', e => { if (!e.relatedTarget) keys.clear(); });
    function drive(dt) {
      let dx = vx, dy = vy;
      for (const k of keys) { dx += WALK[k][0]; dy += WALK[k][1]; }
      const push = Math.hypot(dx, dy);
      if (push < .15 || locked) return;
      const step = dt * 5.2 / Math.max(1, push);
      // Aim a little ahead, so the walk stays smooth between frames.
      head(mine.x + dx * step / WIDE, mine.y + dy * step / DEEP);
    }
    function count() {
      const votes = [];
      const counts = choices.map(m => riders.filter(r => !r.button.hidden && r.zone === m).length);
      for (const r of riders) if (!r.button.hidden && r.zone && !r.person.bot) votes.push(r.zone);
      lanes.forEach((lane, i) => {
        lane.disabled = !!locked;
        lane.setAttribute('aria-pressed', mine?.zone === i + 2);
        lane.dataset.count = counts[i];
        lane.firstChild.textContent = (i + 2) + ' min' + (counts[i] ? ' · ' + counts[i] : '');
      });
      const seconds = votes.length ? Math.round(2 * votes.reduce((a, b) => a + b, 0) / votes.length) * 30 : 120;
      tally.textContent = votes.length ? 'Talk time ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : 'Walk into a corner';
    }
    updateRoom = silent => {
      locked = silent;
      for (const r of riders) {
        r.button.hidden = !!s.timeZones && !(r.person.id in s.timeZones);
        if (!r.own) {
          const at = s.timeSpots?.[r.person.id] || r.start;
          if (at.x !== r.goal.x || at.y !== r.goal.y) idle = false;
          r.goal = at;
        }
      }
      stick.hidden = !mine;
      zones();
    };
    function zones() {
      for (const r of riders) r.zone = zoneOf(r.goal.x, r.goal.y);
      count();
    }
    import('/last-train-procession.js?lounge=7').then(({ procession }) => {
      if (!dead) world = procession(canvas, s, elapsed, riders, true);
    }).catch(() => {});
    canvas.onwebglcontextlost = () => {
      world?.dispose();
      world = null;
      for (const r of riders) r.button.classList.remove('model-ready');
    };
    function draw(now) {
      if (dead) return;
      frame = requestAnimationFrame(draw);
      if (document.hidden || !panel.open || now - last < (idle ? 60 : 15)) return;
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      const dt = Math.min(.1, (now - last) / 1000);
      last = now;
      const before = mine?.zone;
      drive(dt);
      if (mine && zoneOf(mine.goal.x, mine.goal.y) !== before) zones();
      if (desired && !sending && !locked && now >= nextSend) publish();
      let moving = false;
      for (const r of riders) {
        const dx = (r.goal.x - r.x) * WIDE, dy = (r.goal.y - r.y) * DEEP, far = Math.hypot(dx, dy);
        const part = calm || far < .001 ? 1 : Math.min(1, dt * 5.4 / far);
        r.moving = part < 1 || (r.own && far > .01);
        moving ||= r.moving;
        if (far > .01) r.direction = Math.atan2(dx, dy);
        r.x += (r.goal.x - r.x) * part;
        r.y += (r.goal.y - r.y) * part;
        // Where the room has not loaded yet, use the same view flattened.
        if (!world) { r.left = w * (.1 + .8 * r.x); r.top = h * (.42 + .5 * r.y); r.size = h * .26; }
      }
      // Two travellers never share a spot on screen: ease them apart without touching the vote.
      for (const r of riders) { r.px = r.x; r.py = r.y; }
      for (let k = 0; k < 6; k++) for (const a of riders) for (const b of riders) {
        if (a === b || a.own || a.moving || !a.zone || a.button.hidden || b.button.hidden) continue;
        let dx = (a.px - b.px) * WIDE, dy = (a.py - b.py) * DEEP, d = Math.hypot(dx, dy);
        if (d >= 1.35) continue;
        if (d < .01) { dx = Math.sin(riders.indexOf(a)); dy = Math.cos(riders.indexOf(a)); d = 1; }
        const shift = (1.35 - Math.min(d, 1.34)) * (b.own ? 1 : .5);
        a.px += dx / d * shift / WIDE; a.py += dy / d * shift / DEEP;
        // Nobody is nudged out of the quarter they chose.
        if (a.zone) {
          const right = a.zone % 2, front = a.zone > 3;
          a.px = Math.max(right ? .53 : .03, Math.min(right ? .97 : .47, a.px));
          a.py = Math.max(front ? .56 : .04, Math.min(front ? .96 : .44, a.py));
        }
      }
      world?.draw(now, idle && !moving, w, h, { mix: 1, zone: mine?.zone, counts: lanes.map(l => +l.dataset.count) });
      for (const r of riders) {
        const style = r.button.style;
        style.transform = 'translate(' + r.left + 'px,' + r.top + 'px)';
        style.zIndex = Math.round(r.top);
        style.setProperty('--figure', r.size + 'px');
        style.setProperty('--label', Math.max(46, r.size * .95) + 'px');
      }
      // Each sign stands at the outer edge of its own quarter.
      lanes.forEach((lane, i) => {
        const x = i % 2 ? 1.03 : -.03, y = i > 1 ? .56 : .1;
        const at = world?.place(x, y, w, h) || { left: w * (.1 + .8 * x), top: h * (.42 + .5 * y) };
        lane.style.transform = 'translate(-50%,-50%) translate(' + Math.max(48, Math.min(w - 48, at.left)) + 'px,' + Math.max(20, at.top) + 'px)';
      });
      idle = !moving && !desired && pointer === null && !keys.size;
    }
    frame = requestAnimationFrame(draw);
    // keep: the talk opens in this same room, so hand over the live scene instead of rebuilding it.
    stopScene = keep => {
      dead = true;
      cancelAnimationFrame(frame);
      canvas.onwebglcontextlost = null;
      if (keep && world) return { world, canvas };
      world?.dispose();
    };
  }

  function mountRoom(controls) {
    const from = carried;
    carried = null;
    const canvas = from?.canvas || el('canvas', { 'aria-hidden': 'true' });
    const stage = node('div', 'salon', canvas);
    const hint = node(
      'small',
      'salon-tip',
      s.me.alive ? 'Drag to walk · Tap a player to pin' : 'Watching the discussion',
    );
    const toggle = button('', () => chat(drawer.hidden), 'salon-chat');
    toggle.innerHTML =
      '<svg viewBox="0 0 28 28" width="25" height="25" aria-hidden="true"><path d="M5 4h18a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H12l-7 5v-5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" fill="#91e7dd"/><path d="M8 10h12m-12 5h8" stroke="#174653" stroke-width="2.4" stroke-linecap="round"/></svg>';
    toggle.setAttribute('aria-label', 'Lounge chat');
    const dismiss = button('×', () => chat(false), 'floor-close');
    dismiss.setAttribute('aria-label', 'Close chat');
    const drawer = node(
      'aside',
      'salon-drawer',
      node('div', 'floor-top', node('h2', '', 'Lounge chat'), dismiss),
      feed,
      form,
    );
    function chat(open) {
      drawer.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) {
        toggle.classList.remove('unread');
        feed.scrollTop = feed.scrollHeight;
      } else if (panel.open) toggle.focus({ preventScroll: true });
    }
    drawer.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    panel.oncancel = (e) => {
      e.preventDefault();
      if (!drawer.hidden) chat(false);
      else minimize();
    };
    controls.prepend(toggle);
    controls.append(hint, finish);
    body.append(stage, drawer, controls);
    const marker = node('i', 'salon-mark');
    stage.append(marker);
    const riders = s.players
      .filter((p) => p.alive && !p.departed)
      .map((person) => {
        const id = person.id,
          own = id === s.meId;
        const bubble = node('span', 'salon-bubble'),
          caption = node('span', 'salon-caption'),
          label = node('span', 'salon-label', caption);
        const b = button(
          playerTile(person),
          () => send('suspect', { targetId: s.me.suspect === id ? null : id }),
          'salon-player',
        );
        b.disabled = !s.me.alive || own;
        b.dataset.rider = id;
        b.setAttribute('aria-label', own ? 'You' : 'Pin ' + person.name);
        b.classList.toggle('mine', own);
        const bars = Array.from({ length: 7 }, () => node('i', ''));
        const badge = node('span', 'salon-wave', ...bars);
        badge.setAttribute('aria-hidden', 'true');
        label.append(badge);
        b.append(label, bubble);
        stage.append(b);
        const { x, y } = s.spots?.[id] || { x: 0.5, y: 0.5 };
        const shadow = node('i', 'salon-shadow' + (own ? ' mine' : ''));
        const effect = node('span', 'salon-impact');
        effect.setAttribute('aria-hidden', 'true');
        stage.append(shadow, effect);
        return {
          effect,
          caption,
          bars,
          levels: new Float32Array(bars.length),
          id,
          person,
          own,
          x,
          y,
          bubble,
          label,
          button: b,
          shadow,
        };
      });
    let dead = false,
      world,
      frame,
      last = 0,
      slow = 0,
      settle = 0,
      idle = false,
      unread = s.messages.at(-1)?.at;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Straight from the dawn vote: everyone is walked to their place while the camera draws back.
    let arrival = null;
    if (from) {
      world = from.world;
      world.adopt(riders);
      if (!calm) {
        arrival = { began: null, walk: 0, mix: 1 };
        stage.classList.add('assembling');
      }
    } else
      import('/last-train-procession.js?lounge=7')
        .then(({ procession }) => {
          if (!dead) world = procession(canvas, s, elapsed, riders);
        })
        .catch(() => {});
    canvas.onwebglcontextlost = () => {
      world?.dispose();
      world = null;
      for (const r of riders) r.button.classList.remove('model-ready');
    };
    const clamp = (x) => Math.max(0, Math.min(1, x));
    const carpet = (w, h) => {
      const left = matchMedia('(orientation: landscape)').matches
        ? Math.max(0.14 * w, stick.offsetWidth + 0.045 * w)
        : 0.075 * w;
      return { left, width: 0.925 * w - left, top: 0.44 * h, height: 0.48 * h };
    };
    const mine = riders.find((r) => r.own);
    let readyAt = 0, lastSwing = -Infinity;
    const punch = button(node('span', '', '👊'), swing, 'salon-punch');
    punch.setAttribute('aria-label', 'Punch');
    punch.append(node('small', '', 'Punch'));
    punch.onpointerdown = e => {
      if (e.button === 0) swing();
    };
    if (mine) stage.append(punch);
    function swing() {
      const start = performance.now();
      if (arrival || !mine || start < readyAt || mine.hit) return;
      const aiming = pointer != null && Math.hypot(vx,vy) > .12;
      let victim, reach = .25;
      for (const r of riders) {
        if (r.own || r.button.hidden || r.hit) continue;
        const x = r.x - mine.x, y = (r.y - mine.y) * .42;
        const d = Math.hypot(x,y);
        if (d > reach || (aiming && x*vx + y*vy < .45*d)) continue;
        victim = r;
        reach = d;
      }
      const direction = victim ? Math.atan2(victim.x-mine.x,(victim.y-mine.y)*.42)
        : aiming ? Math.atan2(vx,vy) : mine.facing || 0;
      mine.hit = {start, attack:true, direction, distance:victim ? reach : .12,
        dx:Math.sin(direction), dy:Math.cos(direction)};
      lastSwing = start;
      readyAt = start + (victim ? 3000 : 900);
      idle = false;
      punch.disabled = true;
      const owner = seat;
      request('punch', {targetId:victim?.id || null,direction}, owner, s).then(data => {
        if (!dead) onState(data,owner);
      }).catch(e => {
        if (!dead && lastSwing === start) {
          readyAt = start + 900;
          if (!/closer|recover|space/.test(e.message)) note(e.message,1500);
        }
      });
    }
    const seen = new Set();
    function punches() {
      for (const hit of s.punches || []) {
        const key = hit.from + ':' + hit.at;
        if (seen.has(key)) continue;
        seen.add(key);
        const age = s.now - hit.at;
        const local = hit.from === s.meId && performance.now() - lastSwing < 4000;
        if (hit.from === s.meId && !local) readyAt = performance.now() + (hit.to ? 3000 : 900) - age;
        const from = riders.find((r) => r.id === hit.from),
          to = riders.find((r) => r.id === hit.to);
        if (!from || age > 3200) continue;
        if (!hit.to) {
          if (!local && age < 900) {
            idle = false;
            from.hit = {start:performance.now(),attack:true,direction:hit.direction,
              distance:.12,dx:Math.sin(hit.direction),dy:Math.cos(hit.direction)};
          }
          continue;
        }
        if (!to) continue;
        const start = performance.now();
        if (!hit.origin || !hit.landing || s.spots[hit.to]?.bump !== hit.at) continue;
        if (to.own) {
          release();
          pending = queued = null;
          to.goal = s.spots[hit.to];
        }
        const dx = hit.origin.x - from.x,
          dy = (hit.origin.y - from.y) * 0.42;
        const distance = Math.max(0.01, Math.hypot(dx, dy));
        const direction = Math.atan2(dx, dy);
        idle = false;
        const time = local ? Math.min(.29, (start-lastSwing)/1000) : Math.min(.14, Math.max(0,age / 1000));
        const motion = { start, time, direction, dx: dx / distance, dy: dy / distance, distance };
        if (!local) from.hit = { ...motion, attack: true };
        to.hit = { ...motion, attack: false, origin: hit.origin, landing: hit.landing };
      }
    }
    function animateHit(r, now, c) {
      const hit = r.hit;
      if (!hit) return;
      // Avoid dropping the entire contact pose on a slow WebGL frame.
      hit.time = (hit.time || 0) + Math.max(0, Math.min(0.105, (now - hit.start) / 1000));
      hit.start = now;

      const t = hit.time;
      if (t >= 0.9) {
        r.hit = null;
        return;
      }
      // Anticipation, contact and spring recovery, relative to the live walk path.
      const jab =
        t < 0.14
          ? (-0.18 * t) / 0.14
          : t < 0.29
            ? -0.18 + 1.18 * ((t - 0.14) / 0.15) ** 2
            : 1 - Math.sin((clamp((t - 0.39) / 0.32) * Math.PI) / 2) ** 2;
      const u = clamp((t - 0.29) / 0.61);
      const recoil = Math.sin(Math.PI * Math.sqrt(u)) * (1 - u) * 1.45;
      hit.weight = hit.attack ? jab : recoil;
      if (hit.attack) {
        const offset = calm ? 0 : jab * Math.max(0.018, hit.distance - 0.06);
        r.left = c.left + c.width * clamp(r.x + offset * hit.dx);
        r.top = c.top + c.height * clamp(r.y + (offset * hit.dy) / 0.42);
      } else {
        const travel = calm ? 1 : 1 - (1 - clamp(u * 1.6)) ** 3;
        r.x = hit.origin.x + (hit.landing.x - hit.origin.x) * travel;
        r.y = hit.origin.y + (hit.landing.y - hit.origin.y) * travel;
        r.left = c.left + c.width * r.x;
        r.top = c.top + c.height * r.y;
        r.moving = false;
      }
      if (!hit.attack && t >= 0.29 && !hit.sound) {
        hit.sound = true;
        sfx.play('punch');
      }
      const angle = Math.atan2((hit.dy * c.height) / 0.42, hit.dx * c.width);
      const x = Math.cos(angle),
        y = Math.sin(angle);
      if (!hit.attack && t >= 0.29 && t < 0.72) {
        if (!r.effect.textContent) r.effect.textContent = '💥';
        const edge = -r.size * 0.43;
        r.effect.style.transform = `translate(-50%,-50%) translate(${x * edge}px,${y * edge}px) scale(${calm ? 1 : 0.35 + recoil * 0.37})`;
      } else return;
      r.effect.hidden = false;
      r.effect.style.left = r.left + 'px';
      r.effect.style.top = r.top - r.size * 0.61 + 'px';
    }
    const stick = button(node('i', ''), () => {}, 'salon-stick');
    stick.setAttribute('aria-label', 'Drag to walk around the lounge');
    if (mine) stage.append(stick);
    let pointer,
      vx = 0,
      vy = 0,
      pending,
      sending = false,
      nextMove = 0;
    function steer(e) {
      if (e.pointerId !== pointer) return;
      const rect = stick.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2,
        y = e.clientY - rect.top - rect.height / 2;
      const radius = rect.width * 0.32,
        length = Math.max(radius, Math.hypot(x, y));
      vx = x / length;
      vy = y / length;
      stick.firstChild.style.transform = 'translate(' + vx * radius + 'px,' + vy * radius + 'px)';
    }
    stick.onpointerdown = (e) => {
      if (arrival || pointer != null || e.button !== 0) return;
      pointer = e.pointerId;
      stick.setPointerCapture(pointer);
      steer(e);
    };
    stick.onpointermove = steer;
    function release() {
      pointer = null;
      vx = vy = 0;
      stick.firstChild.style.transform = '';
    }
    stick.onlostpointercapture = stick.onpointercancel = stick.onpointerup = release;
    const occupied = (x, y) =>
      riders.some((r) => !r.own && !r.button.hidden && Math.hypot((r.goal.x - x) * 12, (r.goal.y - y) * 4.5) < 1);
    // Keep movement separate from chat and voting. Only send the newest point after each acknowledgement.
    async function publish() {
      const sentAt = performance.now(), dest = pending,
        owner = seat;
      pending = null;
      sending = true;
      try {
        const data = await request('roam', { ...dest, bump: s.spots?.[mine.id]?.bump }, owner, s);
        if (!dead) onState(data, owner);
      } catch (e) {
        if (!dead && !pending) note(e.message, 1200);
      } finally {
        sending = false;
        nextMove = sentAt + 215;
        if (!dead && !pending) mine.goal = s.spots[mine.id] || mine;
      }
    }
    function drive(now, dt) {
      // A tap during your own punch waits for the swing to finish.
      if (queued && !mine.hit) {
        const spot = queued;
        queued = null;
        if (occupied(spot.x, spot.y)) note('That spot is taken.', 1200);
        else mine.goal = pending = spot;
      }
      // A held stick works through your own swing, and takes over again after a knockback.
      if (pointer != null && Math.hypot(vx, vy) > 0.12 && (!mine.hit || mine.hit.attack)) {
        const x = clamp(mine.x + vx * dt * 0.36),
          y = clamp(mine.y + (vy * dt * 0.36) / 0.42);
        const goal = !occupied(x, y) ? { x, y } : !occupied(x, mine.y) ? { x, y: mine.y } : { x: mine.x, y };
        if (!occupied(goal.x, goal.y) && (goal.x !== mine.x || goal.y !== mine.y)) {
          mine.goal = pending = goal;
        }
      }
      if (pending && !sending && now >= nextMove) publish();
    }
    let queued = null;
    stage.onclick = (e) => {
      if (arrival || !mine || (mine.hit && !mine.hit.attack) || e.target.closest('button')) return;
      const rect = stage.getBoundingClientRect(),
        c = carpet(rect.width, rect.height);
      const x = clamp((e.clientX - rect.left - c.left) / c.width),
        y = clamp((e.clientY - rect.top - c.top) / c.height);
      if (e.clientY - rect.top < c.top - 24) return;
      queued = mine.hit ? { x, y } : null;
      if (queued) return;
      if (occupied(x, y)) return note('That spot is taken.', 1200);
      mine.goal = pending = { x, y };
    };
    updateRoom = () => {
      punches();
      const latest = s.messages.at(-1);
      if (latest && unread !== latest.at) {
        if (drawer.hidden && latest.id !== s.meId) toggle.classList.add('unread');
        unread = latest.at;
      }
      const messages = new Map(s.messages.map((m) => [m.id, m]));
      let bubblesChanged = false;
      for (const r of riders) {
        if (!r.own || (!sending && !pending)) r.goal = s.spots?.[r.id] || r;
        const player = s.players.find((p) => p.id === r.id);
        r.button.hidden = player.departed;
        const angle = r.goal.angle;
        r.button.classList.toggle('arc-left', angle < -0.92 && angle > -1.95);
        r.button.classList.toggle('arc-right', angle > 0.92 && angle < 1.95);
        const pinned = s.me.suspect === r.id;
        r.button.setAttribute('aria-pressed', pinned);
        r.button.classList.toggle('in-call', !!s.calls?.[r.id]);
        const text = (r.own ? 'You' : player.name) + (player.pins ? ' ⚑ ' + player.pins : '');
        if (r.caption.textContent !== text) r.caption.textContent = text;
        const m = messages.get(r.id);
        const live = m && s.now + Date.now() - s.receivedAt - m.at < 6500;
        if (r.bubble.hidden !== !live) bubblesChanged = true;
        r.bubble.hidden = !live;
        r.button.classList.toggle('speaking', !!live);
        if (live && r.bubble.textContent !== m.text) r.bubble.textContent = m.text;
      }
      // Chat arrives between frames. Move the voice plates before the new
      // bubbles paint, even when the idle renderer is throttled.
      if (bubblesChanged && last) showSpeakers(stage.clientWidth, stage.clientHeight);
    };
    const speakers = node('span', 'salon-names');
    const live = node('div', 'salon-live', node('strong', '', 'On air'), speakers);
    live.hidden = true;
    clock.before(live);
    let speakerKey = '';
    function showSpeakers(w, h) {
      const active = riders.filter((r) => r.volume > 0);
      const key = active.map((r) => r.id).join('/');
      if (key !== speakerKey) {
        speakerKey = key;
        live.hidden = !active.length;
        live.parentNode.classList.toggle('has-speaker', !!active.length);
        const names = active.map((r) => (r.own ? 'You' : r.person.name));
        speakers.replaceChildren(...names.slice(0, 3).map((n) => node('span', '', n)));
        if (names.length > 3) speakers.append(node('b', '', '+' + (names.length - 3)));
        live.setAttribute('aria-label', 'Speaking, ' + names.join(', '));
      }
      // One nameplate per speaker. Give faces, typed messages and earlier plates priority.
      if (!active.length) return;
      const compact = innerWidth <= 690,
        half = compact ? 50 : 61;
      const bounds = [];
      for (const r of riders) {
        if (r.button.hidden) continue;
        bounds.push([r.left, r.top - r.size * 0.53, r.size * 0.45, r.size * 0.47]);
        if (!r.volume) {
          const side =
            innerWidth <= innerHeight
              ? 0
              : r.button.classList.contains('arc-right')
                ? 1
                : r.button.classList.contains('arc-left')
                  ? -1
                  : 0;
          bounds.push([
            r.left + side * (r.size * 0.6 + 30),
            side ? r.top - r.size * 0.46 : r.top + 10,
            compact ? 27 : 36,
            11,
          ]);
        }
        if (!r.bubble.hidden) bounds.push([Math.max(83, Math.min(w - 83, r.left)), r.top - r.size - 27, 83, 26]);
      }
      for (const r of active) {
        const above = r.top - r.size - 22;
        const side = half + r.size * 0.48 + 6;
        const near = r.left < w / 2 ? -side : side;
        const options = [
          [r.left, above, 'up'],
          [r.left, r.top + 18, 'down'],
          [r.left + near, r.top - r.size * 0.52, 'side'],
          [r.left - near, r.top - r.size * 0.52, 'side'],
        ];
        let best = Infinity;
        let plate;
        for (const [x, y, place] of options) {
          if (x < half || x > w - half || y < 18 || y > h - 16) continue;
          let overlap = place === 'side' ? 220 : 0;
          for (const [cx, cy, rx, ry] of bounds) {
            overlap += Math.max(0, half + rx - Math.abs(x - cx)) * Math.max(0, 17 + ry - Math.abs(y - cy));
          }
          if (overlap < best) {
            plate = { x, y, place };
            best = overlap;
            if (!overlap) break;
          }
        }
        const { x, y, place } = plate || {
          x: Math.max(half, Math.min(w - half, r.left)),
          y: Math.max(18, above),
          place: 'up',
        };
        bounds.push([x, y, half, 16]);
        if (r.label.dataset.place !== place) r.label.dataset.place = place;
        r.label.style.setProperty('--dx', x - r.left + 'px');
        r.label.style.setProperty('--dy', y - r.top + 'px');
        if (calm) continue;
        r.bars.forEach((bar, i) => {
          const level = 0.2 + Math.min(0.8, Math.sqrt(r.levels[i] * 5));
          bar.style.transform = 'scaleY(' + level.toFixed(2) + ')';
        });
      }
    }
    function draw(now) {
      if (dead) return;
      frame = requestAnimationFrame(draw);
      if (!stage.clientWidth || document.hidden || now - last < (idle ? (calm ? 150 : 62) : 15)) return;
      if (last && now - last > 120) slow++;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      drive(now, dt);
      const w = stage.clientWidth,
        h = stage.clientHeight,
        c = carpet(w, h);
      for (const r of riders) {
        const dx = r.goal.x - r.x,
          dy = r.goal.y - r.y,
          d = Math.hypot(dx, dy * 0.42);
        const step = calm || !d ? 1 : Math.min(1, (dt * 0.38) / d);
        r.moving = step < 1 || (r.own && pointer != null && d > 0 && !calm);
        r.changed = d > 0.0001;
        r.facing = r.goal.angle == null ? null : -r.goal.angle * 0.67;
        r.direction = Math.atan2(dx, dy * 0.42);
        r.x += dx * step;
        r.y += dy * step;
        r.left = c.left + c.width * r.x;
        r.top = c.top + c.height * r.y;
        r.size = Math.min(h * (riders.length > 9 ? 0.21 : 0.235), w * 0.134, 156) * (0.78 + 0.23 * r.y);
        if (!r.hit || r.hit.attack || r.hit.time >= .72) r.effect.hidden = true;
        if (!r.button.hidden) animateHit(r, now, c);
        const wasTalking = !!r.volume;
        r.volume = r.button.hidden ? 0 : voice?.level(r.id, r.own, now, r.levels) || 0;
        if (wasTalking !== !!r.volume) r.changed = true;
        r.mouth = r.volume ? Math.min(1, 0.32 + r.volume * 1.2) * (0.58 + 0.42 * Math.sin(now * 0.029)) : 0;
        r.shadow.classList.toggle('talking', r.volume > 0);
        r.button.classList.toggle('talking', r.volume > 0);
        r.shadow.hidden = r.button.hidden;
        r.shadow.style.transform =
          'translate(' + r.left + 'px,' + r.top + 'px) translate(-50%,-50%) scale(' + r.size / 100 + ')';
        const style = r.button.style;
        style.left = r.left + 'px';
        style.top = r.top + 'px';
        style.setProperty('--size', r.size + 'px');
        style.zIndex = Math.round(r.top) + (r.bubble.hidden ? (r.volume ? 500 : 0) : 1000);
        style.setProperty('--shift', Math.max(0, Math.min(w - 166, r.left - 83)) + 83 - r.left + 'px');
        if (r.own) {
          marker.hidden = !r.moving || pointer != null;
          marker.style.left = c.left + c.width * r.goal.x + 'px';
          marker.style.top = c.top + c.height * r.goal.y + 'px';
        }
      }
      if (arrival) {
        arrival.began ??= now;
        const age = (now - arrival.began) / 1000;
        const soft = (a, b) => { const u = clamp((age - a) / (b - a)); return u * u * (3 - 2 * u); };
        arrival.walk = soft(.15, 2.3);
        arrival.mix = 1 - soft(.7, 4);
        for (const r of riders) r.moving = arrival.walk > 0 && arrival.walk < 1;
        marker.hidden = true;
        world?.draw(now, false, w, h, arrival);
        for (const r of riders) {
          const style = r.button.style;
          style.left = r.left + 'px';
          style.top = r.top + 'px';
          style.setProperty('--size', r.size + 'px');
          r.shadow.style.transform = 'translate(' + r.left + 'px,' + r.top + 'px) translate(-50%,-50%) scale(' + r.size / 100 + ')';
        }
        showSpeakers(w, h);
        if (age >= 4 || !world) {
          arrival = null;
          stage.classList.remove('assembling');
        }
        idle = false;
        return;
      }
      showSpeakers(w, h);
      if (mine && punch.disabled && now >= readyAt) punch.disabled = false;
      if (!idle) settle = now + 320;
      const freeze =
        idle &&
        (calm || slow >= 4) &&
        now > settle &&
        !riders.some((r) => r.changed || r.hit || (r.volume && !calm));
      idle = !riders.some((r) => r.moving || r.hit || (r.volume && !calm));
      // The canvas fills the stage. Reuse the measurements taken before nameplates moved.
      world?.draw(now, freeze, w, h);
    }
    updateRoom();
    marker.hidden = true;
    frame = requestAnimationFrame(draw);
    stopScene = () => {
      dead = true;
      cancelAnimationFrame(frame);
      canvas.onwebglcontextlost = null;
      world?.dispose();
    };
  }

  // Everyone in one row by the exit door, from the vote to the cannon. The same scene is kept between those phases.
  const BALLOT = ['voting', 'revoteInfo', 'voteResult'];
  function mountLine() {
    const out = s.phase === 'voteResult' && s.history.at(-1).outs[0];
    body.classList.add('lined');
    line = carried?.tags ? carried : null;
    if (line) carried = null;
    else {
      const canvas = el('canvas', { 'aria-hidden': 'true' });
      const people = s.players.filter((p) => p.alive || p.id === out?.id);
      const tags = people.map((p) => {
        const tag = button(playerTile(p), () => {
          selected = p.id;
          update();
        }, 'line-tag');
        tag.dataset.pick = p.id;
        tag.setAttribute('aria-label', p.name);
        return tag;
      });
      const stage = node('div', 'vestibule line-stage', canvas, ...tags);
      stage.style.setProperty('--tiles', Math.max(1, tags.length));
      const mine = (line = { stage, tags, view: { mode: 'vote', elapsed: () => elapsed() } });
      import('/last-train-ballot.js?v=4')
        .then(({ ballot }) => {
          if (mine.dead) return;
          stage.classList.add('modelled');
          mine.world = ballot(canvas, people.map((p, i) => ({ id: p.id, look: p.look, tag: tags[i] })), mine.view);
        })
        // The portraits stay in a row, so a vote can still be cast.
        .catch(() => stage.classList.remove('modelled'));
      mine.drop = () => {
        mine.dead = true;
        mine.world?.dispose();
      };
    }
    body.prepend(line.stage);
    stopScene = (keep) => {
      const held = line;
      line = null;
      if (keep) return held;
      held.drop();
    };
  }
  function updateLine(silent) {
    const { view, tags } = line,
      voting = s.phase === 'voting',
      choice = s.me.vote ? s.me.vote.targetId || '' : selected;
    view.mode = voting ? 'vote' : s.phase === 'revoteInfo' ? 'tie' : 'result';
    view.candidates = s.phase === 'voteResult' ? null : s.voteCandidates;
    view.picked = voting ? choice : null;
    view.out = s.phase === 'voteResult' ? s.history.at(-1).outs[0]?.id : null;
    view.team = view.out ? s.history.at(-1).outs[0].alignment : null;
    for (const tag of [...tags, body.querySelector('.ballot-actions [data-pick]')]) {
      if (!tag) continue;
      const id = tag.dataset.pick;
      tag.disabled = !voting || !!s.me.vote || !s.me.alive || silent || !!(id && view.candidates && !view.candidates.includes(id));
      tag.setAttribute('aria-pressed', voting && id === choice);
      if (!id) continue;
      tag.classList.toggle('barred', !!view.candidates && !view.candidates.includes(id));
      tag.classList.toggle('mine', id === s.meId);
      const total = voting || !s.totals[id] ? null : String(s.totals[id]),
        badge = tag.querySelector('.floor-total');
      if (total === null) badge?.remove();
      else if (!badge) tag.append(node('b', 'floor-total', total));
      else if (badge.textContent !== total) badge.textContent = total;
    }
  }

  function start() {
    const phase = s.phase;
    revealAt = null;
    lastCue = elapsed();
    const labels = {
      morning: 'Walk to choose discussion time',
      gathering: 'To the observation lounge',
      discussion: 'Observation lounge',
      voting: s.voteAttempt === 2 ? 'Runoff vote' : 'Who leaves the train?',
      revoteInfo: 'Tied vote',
      voteResult: 'Ballot results',
    };
    panel = node('dialog', 'train-floor ' + phase);
    panel.setAttribute('aria-label', labels[phase]);
    panel.oncancel = (e) => {
      e.preventDefault();
      minimize();
    };
    clock = node('time', '');
    notice = el('div', { class: 'floor-notice', role: 'status' });
    body = node('div', 'floor-content');
    chatKey = selected = null;
    twice = false;
    previous = Infinity;
    alertUntil = 0;
    const interactive = ['morning', 'discussion', 'voting'].includes(phase);
    const exit = button('×', minimize, 'floor-close');
    exit.setAttribute('aria-label', 'Close lounge');
    panel.append(
      node(
        'div',
        'floor-top',
        node('h2', '', labels[phase]),
        clock,
        interactive ? book : null,
        interactive ? exit : null,
      ),
      body,
      notice,
    );
    document.body.append(panel);
    show();
    if (phase === 'morning') {
      mountTimeVote();
    } else if (phase === 'discussion') {
      feed = el('div', { role: 'log', class: 'floor-feed' });
      input = el('input', {
        type: 'text',
        maxLength: 280,
        placeholder: 'Share a clue…',
        'aria-label': 'Message the lounge',
        autocomplete: 'off',
      });
      form = el(
        'form',
        {
          class: 'floor-compose',
          onsubmit: async (e) => {
            e.preventDefault();
            const text = input.value.trim();
            if (!text || input.readOnly) return;
            input.readOnly = true;
            const field = input;
            try {
              if (await send('loungeChat', { text })) field.value = '';
            } finally {
              field.readOnly = false;
              field.focus();
            }
          },
        },
        input,
        el('button', { type: 'submit' }, 'Send'),
      );
      const controls = node('div', 'floor-controls');
      finish = button('End discussion', () => {
        if (s.hostId !== s.meId || panel.querySelector('.end-confirm')) return;
        const turn = key;
        const confirm = node('dialog','end-confirm');
        confirm.setAttribute('aria-label','End discussion?');
        const cancel = button('Keep talking', () => confirm.close());
        confirm.append(node('h2','','End discussion?'),node('p','','Everyone will move straight to voting.'),
          node('div','',cancel,button('Start voting', () => {
            confirm.close();
            if (key === turn && s.phase === 'discussion' && s.hostId === s.meId) send('endFloor');
          },'floor-confirm')));
        confirm.onclose = () => confirm.remove();
        panel.append(confirm);
        confirm.showModal();
        cancel.focus();
      }, 'floor-end');
      const owner = seat,
        context = s;
      if (s.canTalk) voice = window.trainCall(controls, (data) => request('call', data, owner, context), note);
      mountRoom(controls);
      if (!s.canTalk)
        form.replaceChildren(node('span', '', s.me.alive ? 'Silenced this round' : 'Watching the discussion'));
    } else if (phase === 'voting') {
      const actions = node('div','ballot-actions');
      mountLine();
      body.append(actions);
      if (s.me.role === 'speaker' && !s.me.used.double && !s.me.vote) {
        const double = button(
          'Double vote',
          () => {
            twice = !twice;
            double.setAttribute('aria-pressed', twice);
          },
          'floor-double',
        );
        actions.append(double);
      }
      const skip = button('Skip', () => {
        selected = '';
        update();
      });
      skip.dataset.pick = '';
      actions.prepend(skip);
      finish = button(
        'Seal vote',
        () => send('vote', { targetId: selected || null, doubled: !!selected && twice }),
        'floor-seal',
      );
      actions.append(finish);
    } else {
      const out = phase === 'voteResult' && s.history.at(-1).outs[0];
      const caption = node(
        'div',
        'floor-caption',
        out
          ? name(out.id) + ' leaves the train'
          : phase === 'gathering'
            ? 'Cabin doors open'
            : phase === 'revoteInfo'
              ? 'Only tied players enter the runoff'
              : 'Everyone stays aboard',
      );
      if (phase === 'gathering') {
        const canvas = el('canvas', { 'aria-label': caption.textContent });
        body.append(canvas);
        import('/last-train-procession.js?lounge=7')
          .then(({ procession }) => {
            if (canvas.isConnected) stopScene = procession(canvas, s, elapsed);
          })
          .catch(() => {
            if (!canvas.isConnected) return;
            canvas.replaceWith(node('div', 'floor-fallback', ...s.players.filter((p) => p.alive).map((p) => playerTile(p))));
          });
      } else {
        if (out) for (const team of ['good', 'bad']) new Image().src = '/last-train/verdict-' + team + '.webp';
        mountLine();
      }
      body.append(caption);
    }
  }
  function update(silent) {
    const phase = s.phase,
      talk = phase === 'discussion',
      vote = phase === 'voting';
    if (phase === 'gathering') {
      body.querySelector('.floor-caption').textContent = elapsed() < 4 ? 'Cabin doors open' : 'Enter the lounge';
      return;
    }
    if (phase === 'morning') {
      updateRoom(silent);
      return;
    }
    if (talk) updateRoom();
    const out = s.history.at(-1)?.outs?.[0];
    if (line) updateLine(silent);
    if (talk) {
      const last = s.messages.at(-1);
      const messageKey = last && last.at + ':' + last.id;
      if (messageKey !== chatKey) {
        chatKey = messageKey;
        const bottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 45;
        feed.replaceChildren(
          ...(s.messages.length
            ? s.messages.map((m) => node('p', '', node('b', '', name(m.id) + '  '), m.text))
            : [
                node(
                  'p',
                  '',
                  'Tap a traveller to pin a suspect. Join voice or type below. The timer keeps running.',
                ),
              ]),
        );
        if (bottom || last?.id === s.meId) feed.scrollTop = feed.scrollHeight;
      }
      finish.hidden = s.hostId !== s.meId;
      if (finish.hidden) panel.querySelector('.end-confirm')?.close();
      if (!silent) voice?.sync(s);
      input.readOnly = silent;
    } else if (vote) {
      if (s.me.vote) body.querySelector('.floor-double')?.remove();
      finish.disabled = !!s.me.vote || selected === null || !s.me.alive || silent;
      finish.textContent = !s.me.alive
        ? 'Watching'
        : s.me.vote
          ? 'Vote sealed'
          : selected === null
            ? 'Select a player or skip'
            : selected
              ? 'Vote for ' + name(selected)
              : 'Confirm skip';
    } else if (phase === 'voteResult' && out?.alignment) {
      if (!panel.dataset.team) {
        revealAt = performance.now();
        sfx.play(out.alignment === 'bad' ? 'bad' : 'good');
        // The moon says it. The painted emblem only stands in where the scene could not be drawn.
        const seal = node('div', 'verdict-seal');
        seal.setAttribute('aria-hidden', 'true');
        seal.append(el('img', { alt: '', src: '/last-train/verdict-' + out.alignment + '.webp' }));
        if (!line.stage.classList.contains('modelled')) line.stage.append(seal);
      }
      panel.dataset.team = out.alignment;
      panel.querySelector('.floor-caption').textContent =
        name(out.id) + '  ·  ' + (out.alignment === 'bad' ? 'BAD' : 'GOOD');
    }
  }
  function sync(state, owner, busy, error, connected) {
    const phase = state?.phase;
    const active =
      owner &&
      state?.openFloor &&
      !state.paused &&
      (state.canChooseTime || ['gathering', 'discussion', 'voting', 'revoteInfo', 'voteResult'].includes(phase));
    const next = active ? [state.code, state.match, state.round, state.step, owner.pid].join('/') : null;
    if (next !== key) {
      const turn = [state?.code, state?.match, state?.round, owner?.pid].join('/');
      close(
        panel?.dataset.turn === turn &&
          ((panel.classList.contains('morning') && phase === 'discussion') || (!!line && BALLOT.includes(phase))),
      );
      key = next;
    }
    if (!active) return;
    s = state;
    seat = owner;
    const time = elapsed();
    if (phase === 'voteResult' && time >= Math.min(11, s.duration - 4)) {
      if (!panel) return;
      // A slow frame or poll may deliver the verdict after the normal exit cue.
      // Keep it readable without extending the server clock or taking the last words slot.
      const waiting = s.history.at(-1)?.outs.length && (revealAt == null || performance.now()-revealAt < 1800);
      if (!waiting || time >= s.duration - 3) {
        close();
        mountTravellers(document.querySelector('.lounge-scene'));
        return;
      }
    }
    if (!panel) {
      start();
      panel.dataset.turn = [state.code, state.match, state.round, owner.pid].join('/');
      carried?.drop ? carried.drop() : carried?.world.dispose();
      carried = null;
    }
    if (phase === 'voteResult' && s.history.at(-1).outs.length) {
      for (const [at, sound] of [
        [0.9, 'door'],
        [2.4, 'pop'],
        [3.3, 'creak'],
        [4.7, 'boom'],
        [4.85, 'throw'],
        [4.9, 'wail'],
      ])
        if (lastCue < at && time >= at) sfx.play(sound);
      lastCue = time;
    }
    if (!connected || time >= s.duration) voice?.stop();
    const seconds = Math.max(0, Math.ceil(s.duration - time));
    clock.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    if (phase === 'discussion') {
      for (const n of [90, 60, 30])
        if (previous > n && seconds <= n && (previous !== Infinity || seconds === n)) {
          note(n + ' seconds left');
          sfx.play('chime');
        }
      previous = seconds;
    }
    if (error) note(error);
    if (Date.now() > alertUntil) notice.textContent = '';
    update(busy || seconds === 0 || !connected);
  }
  return { sync, show };
};
