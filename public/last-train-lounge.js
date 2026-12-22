// A persistent surface so polling never replaces the microphone, chat input or canvas.
window.createTrainLounge = ({ el, avatar, send, request, notebook, sfx, outs, reportsDialog }) => {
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
    roster,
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
    listKey,
    updateRoom,
    lastCue;
  const name = (id) => s.players.find((p) => p.id === id)?.name || 'Traveller';
  const elapsed = () => s.duration - (s.remainingMs - (s.paused ? 0 : Date.now() - s.receivedAt)) / 1000;
  const playerTile = (p) =>
    node(
      'span',
      'floor-person',
      p.look && window.Platform?.avatar
        ? node('span', 'floor-face', Platform.avatar(p.look.av, '', p.look.acc, 44))
        : avatar(p, 'floor-face'),
      node('span', '', p.name),
    );
  const note = (message, ms = 3000) => {
    notice.textContent = message;
    alertUntil = Date.now() + ms;
  };
  function close() {
    stopScene?.();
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
  }
  function minimize() {
    if (!panel || !['morning', 'discussion', 'voting'].includes(s.phase)) return;
    voice?.leave();
    panel.close();
  }
  function mountRoom(controls) {
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    const stage = node('div', 'salon', canvas);
    const hint = node(
      'small',
      'salon-tip',
      s.me.alive ? 'Tap carpet to walk · Tap a player to pin' : 'Watching the discussion',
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
          label = node('span', 'salon-label');
        const b = button(
          playerTile(person),
          () => send('suspect', { targetId: s.me.suspect === id ? null : id }),
          'salon-player',
        );
        b.disabled = !s.me.alive || own;
        b.dataset.rider = id;
        b.setAttribute('aria-label', own ? 'You' : 'Pin ' + person.name);
        b.classList.toggle('mine', own);
        b.append(label, bubble);
        stage.append(b);
        const { x, y } = s.spots?.[id] || { x: 0.5, y: 0.5 };
        const shadow = node('i', 'salon-shadow' + (own ? ' mine' : ''));
        stage.append(shadow);
        return { id, person, own, x, y, bubble, label, button: b, shadow };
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
    import('/last-train-salon.js')
      .then(({ salon }) => {
        if (!dead) world = salon(canvas, riders);
      })
      .catch(() => {});
    canvas.onwebglcontextlost = () => {
      world?.dispose();
      world = null;
      for (const r of riders) r.button.classList.remove('model-ready');
    };
    const clamp = (x) => Math.max(0, Math.min(1, x));
    const carpet = (w, h) => ({ left: 0.075 * w, width: 0.85 * w, top: 0.44 * h, height: 0.48 * h });
    stage.onclick = (e) => {
      if (!s.me.alive || e.target.closest('button')) return;
      const rect = stage.getBoundingClientRect(),
        c = carpet(rect.width, rect.height);
      const x = clamp((e.clientX - rect.left - c.left) / c.width),
        y = clamp((e.clientY - rect.top - c.top) / c.height);
      if (e.clientY - rect.top < c.top - 24) return;
      if (riders.some((r) => !r.own && Math.hypot((r.goal.x - x) * 12, (r.goal.y - y) * 3) < 1))
        return note('That spot is taken.', 1200);
      send('roam', { x, y });
    };
    updateRoom = () => {
      const latest = s.messages.at(-1);
      if (latest && unread !== latest.at) {
        if (drawer.hidden && latest.id !== s.meId) toggle.classList.add('unread');
        unread = latest.at;
      }
      const messages = new Map(s.messages.map((m) => [m.id, m]));
      for (const r of riders) {
        r.goal = s.spots?.[r.id] || r;
        const player = s.players.find((p) => p.id === r.id);
        r.button.hidden = player.departed;
        const pinned = s.me.suspect === r.id;
        r.button.setAttribute('aria-pressed', pinned);
        const text =
          (s.calls?.[r.id] ? '● ' : '') + (r.own ? 'You' : player.name) + (player.pins ? ' ⚑ ' + player.pins : '');
        if (r.label.textContent !== text) r.label.textContent = text;
        const m = messages.get(r.id);
        const live = m && s.now + Date.now() - s.receivedAt - m.at < 6500;
        r.bubble.hidden = !live;
        r.button.classList.toggle('speaking', !!live);
        if (live && r.bubble.textContent !== m.text) r.bubble.textContent = m.text;
      }
    };
    function draw(now) {
      if (dead) return;
      frame = requestAnimationFrame(draw);
      if (!stage.clientWidth || document.hidden || now - last < (idle ? (calm ? 150 : 62) : 32)) return;
      if (last && now - last > 120) slow++;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const w = stage.clientWidth,
        h = stage.clientHeight,
        c = carpet(w, h);
      for (const r of riders) {
        const dx = r.goal.x - r.x,
          dy = r.goal.y - r.y,
          d = Math.hypot(dx, dy * 0.42);
        const step = calm || !d ? 1 : Math.min(1, (dt * 0.38) / d);
        r.moving = step < 1;
        r.changed = d > 0.0001;
        r.direction = Math.atan2(dx, dy * 0.42);
        r.x += dx * step;
        r.y += dy * step;
        r.left = c.left + c.width * r.x;
        r.top = c.top + c.height * r.y;
        r.size = Math.min(h * 0.305, w * 0.134, 156) * (0.78 + 0.23 * r.y);
        r.shadow.hidden = r.button.hidden;
        r.shadow.style.transform =
          'translate(' + r.left + 'px,' + r.top + 'px) translate(-50%,-50%) scale(' + r.size / 100 + ')';
        const style = r.button.style;
        style.left = r.left + 'px';
        style.top = r.top + 'px';
        style.setProperty('--size', r.size + 'px');
        style.zIndex = Math.round(r.top) + (r.bubble.hidden ? 0 : 1000);
        style.setProperty('--shift', Math.max(0, Math.min(w - 166, r.left - 83)) + 83 - r.left + 'px');
        if (r.own) {
          marker.hidden = !r.moving;
          marker.style.left = c.left + c.width * r.goal.x + 'px';
          marker.style.top = c.top + c.height * r.goal.y + 'px';
        }
      }
      if (!idle) settle = now + 320;
      const freeze = idle && (calm || slow >= 4) && now > settle && !riders.some((r) => r.changed);
      idle = !riders.some((r) => r.moving);
      world?.draw(w, h, dt, freeze);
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

  function start() {
    const phase = s.phase;
    lastCue = elapsed();
    const labels = {
      morning: 'Morning report',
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
    roster = node('div', 'floor-roster');
    listKey = chatKey = selected = null;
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
      body.append(
        outs(s.history.at(-1)),
        node(
          'div',
          'floor-minutes',
          node('h3', '', 'How long should we talk?'),
          node(
            'div',
            '',
            ...[2, 3, 4, 5].map((minutes) => button(minutes + ' min', () => send('minutes', { minutes }))),
          ),
          node('p', '', 'Change your pick until time runs out. We round the average to the nearest 30 seconds.'),
        ),
      );
      if (s.me.reports?.some((r) => r.round === s.round))
        body.append(button('View private reports', reportsDialog));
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
      finish = button('End discussion', () => send('endFloor'), 'floor-end');
      const owner = seat,
        context = s;
      if (s.canTalk) voice = window.trainCall(controls, (data) => request('call', data, owner, context), note);
      mountRoom(controls);
      if (!s.canTalk)
        form.replaceChildren(node('span', '', s.me.alive ? 'Silenced this round' : 'Watching the discussion'));
    } else if (phase === 'voting') {
      body.append(roster);
      if (s.me.role === 'speaker' && !s.me.used.double && !s.me.vote) {
        const double = button(
          'Double vote',
          () => {
            twice = !twice;
            double.setAttribute('aria-pressed', twice);
          },
          'floor-double',
        );
        body.append(double);
      }
      finish = button(
        'Seal vote',
        () => send('vote', { targetId: selected || null, doubled: !!selected && twice }),
        'floor-seal',
      );
      body.append(finish);
    } else {
      if (phase !== 'gathering') body.append(roster);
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
      if (out || phase === 'gathering') {
        const canvas = el('canvas', { 'aria-label': caption.textContent });
        const vestibule = node('div', 'vestibule', canvas);
        body.append(out ? vestibule : canvas);
        import('/last-train-procession.js')
          .then(({ procession }) => {
            if (canvas.isConnected) stopScene = procession(canvas, s, out?.id, elapsed);
          })
          .catch(() => {
            if (!canvas.isConnected) return;
            const lineup = out ? s.players.filter((p) => p.id === out.id) : s.players.filter((p) => p.alive);
            canvas.replaceWith(node('div', 'floor-fallback', ...lineup.map(playerTile)));
          });
      }
      body.append(caption);
    }
  }
  function update(silent) {
    const phase = s.phase,
      talk = phase === 'discussion',
      vote = phase === 'voting';
    if (phase === 'gathering') {
      body.querySelector('.floor-caption').textContent = elapsed() < 4 ? 'Cabin doors open' : 'Take your seat';
      return;
    }
    if (phase === 'morning') {
      body.querySelectorAll('.floor-minutes button').forEach((b, i) => {
        b.disabled = silent;
        b.setAttribute('aria-pressed', s.minutes === i + 2);
      });
      return;
    }
    if (talk) updateRoom();
    const out = s.history.at(-1)?.outs?.[0];
    const eligible = s.players.filter((p) => p.alive || (!talk && !vote && p.id === out?.id));
    const next = JSON.stringify([
      eligible.map((p) => [p.id, p.pins, p.departed]),
      s.me.suspect,
      s.me.vote,
      s.calls,
      s.totals,
    ]);
    if (!talk && next !== listKey) {
      listKey = next;
      const left = roster.scrollLeft;
      roster.replaceChildren();
      const options = eligible.filter((p) => !vote || !s.voteCandidates || s.voteCandidates.includes(p.id));
      roster.style.setProperty('--tiles', options.length + (vote ? 1 : 0));
      for (const p of options) {
        const tile = playerTile(p);
        if (vote) choice(tile, p.id);
        else {
          tile.append(node('b', 'floor-total', String(s.totals[p.id] || 0)));
          roster.append(tile);
        }
      }
      if (vote) choice(node('span', 'floor-person', 'Skip'), '');
      roster.scrollLeft = left;
    }
    function choice(tile, id) {
      const b = button(tile, () => {
        selected = id;
        update();
      });
      b.dataset.pick = id;
      b.disabled = !!s.me.vote || !s.me.alive;
      roster.append(b);
    }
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
      if (!silent) voice?.sync(s);
      input.readOnly = silent;
    } else if (vote) {
      for (const b of roster.children)
        b.setAttribute('aria-pressed', b.dataset.pick === (s.me.vote ? s.me.vote.targetId || '' : selected));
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
        sfx.play(out.alignment === 'bad' ? 'bad' : 'good');
        const seal = node('div', 'verdict-seal');
        seal.setAttribute('aria-hidden', 'true');
        const sigil =
          out.alignment === 'bad'
            ? '<path d="M19 39 9 20l28 12 13-12 13 12 28-12-10 19-6 30-25 14-25-14Z"/><path d="m26 44 19 9-5 7-11-6zm48 0-19 9 5 7 11-6z" fill="#4a1124"/>'
            : '<path fill-rule="evenodd" d="m50 12 31 12v23q-1 25-31 40Q20 72 19 47V24zm0 9-23 9v17q1 19 23 31 22-12 23-31V30z"/><path d="m34 47 12 12 21-23" fill="none" stroke="#fff6d0" stroke-width="7" stroke-linejoin="round"/>';
        seal.innerHTML = '<svg viewBox="0 0 100 100" fill="#fff3c8">' + sigil + '</svg>';
        body.querySelector('.vestibule').append(seal);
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
      close();
      key = next;
    }
    if (!active) return;
    s = state;
    seat = owner;
    const time = elapsed();
    if (phase === 'voteResult' && time >= Math.min(11, s.duration - 4)) {
      close();
      return;
    }
    if (!panel) start();
    if (phase === 'voteResult' && s.history.at(-1).outs.length) {
      for (const [at, sound] of [
        [2, 'door'],
        [4.15, 'punch'],
        [5.8, 'door'],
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
