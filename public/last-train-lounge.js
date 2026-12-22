// A persistent surface so polling never replaces the microphone, chat input or canvas.
window.createTrainLounge = ({ el, avatar, send, request, notebook, sfx, outs }) => {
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
    stopScene = null;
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
  function start() {
    const phase = s.phase;
    lastCue = elapsed();
    const labels = {
      morning: 'Morning report',
      gathering: 'To the observation lounge',
      discussion: 'Open discussion',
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
          node('p', '', 'We round the average to 30 seconds. No votes means 3 minutes.'),
        ),
      );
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
      controls.append(finish);
      body.append(roster, feed, form, controls);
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
        body.append(canvas);
        import('/last-train-procession.js')
          .then(({ procession }) => {
            if (canvas.isConnected) stopScene = procession(canvas, s, out?.id, elapsed);
          })
          .catch(() => {
            if (!canvas.isConnected) return;
            const lineup = out ? s.players.filter(p=>p.id===out.id) : s.players.filter(p=>p.alive);
            canvas.replaceWith(node('div','floor-fallback',...lineup.map(playerTile)));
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
    const out = s.history.at(-1)?.outs?.[0];
    const eligible = s.players.filter((p) => p.alive || (!talk && !vote && p.id === out?.id));
    const next = JSON.stringify([
      eligible.map((p) => [p.id, p.pins, p.departed]),
      s.me.suspect,
      s.me.vote,
      s.calls,
      s.totals,
    ]);
    if (next !== listKey) {
      listKey = next;
      const left = roster.scrollLeft;
      roster.replaceChildren();
      const options = eligible.filter((p) => !vote || !s.voteCandidates || s.voteCandidates.includes(p.id));
      roster.style.setProperty('--tiles', options.length + (vote ? 1 : 0));
      for (const p of options) {
        const tile = playerTile(p);
        if (talk) {
          tile.append(
            node(
              'small',
              '',
              p.pins ? '⚑ ' + p.pins : s.calls?.[p.id] ? 'Voice' : p.id === s.meId ? 'You' : 'Pin',
            ),
          );
          const b = button(tile, () => send('suspect', { targetId: s.me.suspect === p.id ? null : p.id }));
          b.disabled = !s.me.alive || p.id === s.meId;
          b.setAttribute('aria-pressed', p.id === s.me.suspect);
          roster.append(b);
        } else if (vote) choice(tile, p.id);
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
      if (!panel.dataset.team) sfx.play(out.alignment === 'bad' ? 'bad' : 'good');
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
