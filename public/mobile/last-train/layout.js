// Keep the same room, controls and event handlers as the browser game.
(() => {
  // The app and web share the same landscape screens, including after rotation.
  const landscape = matchMedia('(orientation: landscape)');
  Object.defineProperty(window, 'trainMobileLayout', {
    get: () => landscape.matches || window.Platform?.mobileGames ? layout : undefined,
  });
  function roomBar(root, phase) {
    const card = root.querySelector('.lt-gamecard');
    if (!card) return;
    const menu = document.createElement('details');
    menu.className = 'train-menu';
    menu.dataset.details = 'room-tools-' + phase;
    const toggle = document.createElement('summary');
    toggle.setAttribute('aria-label', 'Room menu');
    // The three bars are railway sleepers on a brass and enamel badge. Opened, they cross.
    toggle.innerHTML = '<svg class="track-menu" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="track-brass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0b4"/><stop offset=".45" stop-color="#dca343"/><stop offset=".62" stop-color="#ffe9a5"/><stop offset="1" stop-color="#a8661c"/></linearGradient><radialGradient id="track-enamel" cx=".4" cy=".28" r=".85"><stop stop-color="#a5304a"/><stop offset=".6" stop-color="#6b1830"/><stop offset="1" stop-color="#3a0b1c"/></radialGradient></defs><circle cx="24" cy="24" r="23" fill="#2a1408"/><circle cx="24" cy="24" r="22" fill="url(#track-brass)"/><circle cx="24" cy="24" r="18.6" fill="#2a0913"/><circle cx="24" cy="24" r="17.8" fill="url(#track-enamel)"/><path class="track-rails" d="M20.4 9.5 16.4 38.5M27.6 9.5 31.6 38.5" stroke="#d9e3ee" stroke-width="1.8" stroke-linecap="round" opacity=".62"/><g fill="url(#track-brass)" stroke="#3a0b1c" stroke-width=".7"><rect class="track-a" x="14.4" y="13.6" width="19.2" height="4.4" rx="1.6"/><rect class="track-b" x="13" y="21.8" width="22" height="4.6" rx="1.6"/><rect class="track-c" x="11.8" y="30.2" width="24.4" height="4.8" rx="1.6"/></g><path d="M10.5 18.5A14.8 14.8 0 0 1 24 9" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".3"/></svg>';
    const top = root.querySelector('.lt-topbar');
    // The station scene fills the page. Everything the room bar held folds into this menu.
    const station = root.classList.contains('full-scene');
    if (station) {
      const badge = card.querySelector('.room-badge');
      const tile = (selector, icon, label) => {
        const button = root.querySelector('.lt-header').querySelector(selector);
        if (!button) return null;
        const art = document.createElement('i');
        art.className = 'tile-art';
        const text = document.createElement('span');
        text.textContent = label;
        // The bot buttons bring their own robot.
        if (icon === 'bot') art.append(button.querySelector('.pf-av') || document.querySelector('.lt-header .pf-bot-add .pf-av')?.cloneNode(true) || '');
        button.className = 'menu-tile tile-' + icon + (icon === 'bot' ? ' ' + button.className : '');
        button.replaceChildren(art, text);
        button.setAttribute('aria-label', label);
        button.title = label;
        return button;
      };
      const profile = card.querySelector('.profile-tile');
      const crew = [
        tile('.settings-button', 'settings', 'Settings'),
        tile('.guide-button', 'guide', 'How to play'),
        tile('.sound-pill', 'sound', 'Sound'),
        tile('.lang-pill', 'lang', 'Language'),
      ];
      const players = tile('[data-focus="players"]', 'players', 'Players'), invite = tile('[data-invite]', 'invite', 'Invite');
      const remove = tile('.pf-bot-remove', 'bot', 'Remove a bot');
      tile('.pf-bot-add', 'bot', 'Add a bot');
      if (remove) {
        remove.querySelector('.tile-art').dataset.minus = '−';
        remove.querySelector(':scope>span').textContent = 'Remove';
      }
      const tools = top.querySelector('.lt-fabs');
      // These buttons arrive late and redraw themselves, so name them as the menu opens. The style prints the name.
      menu.addEventListener('toggle', () => {
        // Keep the whole menu on the screen, wherever the sign hangs.
        top.style.translate = '';
        const inset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-right')) || 0;
        const over = top.getBoundingClientRect().right - (innerWidth - inset - 8);
        if (menu.open && over > 0) top.style.translate = -over + 'px';
        for (const [name, label] of [['roles-fab','Roles'],['notebook-launcher','Notes'],['letters-launcher','Letters'],['emote-fab','Reactions']]) {
          const button = tools?.querySelector('.' + name);
          if (button) button.dataset.label = window.ltI18n.t(label);
        }
      });
      // The lobby invites through the glowing empty places instead.
      const board = root.querySelector('.departure-board'), bots = card.querySelector('.pf-bot-controls');
      if (board) {
        // Your own face and credits, then the players, stand beside the sign.
        const head = document.createElement('div'), side = document.createElement('div');
        head.className = 'platform-head';
        side.className = 'platform-side';
        board.replaceWith(head);
        side.append(...[profile, players].filter(Boolean));
        // Filling an empty place: bots stand above the invite circle. A full train has none, so they join the sign.
        const place = [...root.querySelectorAll('.open-seat')].pop();
        if (bots && place) {
          const stack = document.createElement('div');
          stack.className = 'bot-stack';
          stack.append(bots);
          place.append(stack);
        } else if (bots) side.append(bots);
        head.append(board, side);
      } else {
        profile?.classList.add('menu-tile');
        if (profile) crew.unshift(profile);
        crew.push(...[players, bots, invite].filter(Boolean));
      }
      crew.push(tile('.leave-button', 'leave', 'Leave'),
        tile('.restart-button', 'restart', 'Restart'), phase === 'lobby' ? null : badge, tools);
      badge?.remove(); // in the lobby the departure board shows the code
      top.replaceChildren(...crew.filter(Boolean));
      top.classList.add('menu-tiles');
    } else top.append(...card.querySelectorAll('.restart-button,.leave-button'));
    const pause = card.querySelector('[data-focus="pause"]');
    const timer = root.querySelector('.role-intro .journey-clock');
    if (pause && timer) {
      pause.setAttribute('aria-label',pause.textContent);
      pause.className = 'journey-pause';
      const path = pause.textContent === 'Pause' ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M6 3l15 9-15 9z';
      pause.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true"><path d="'+path+'"/></svg>';
      timer.before(pause);
    }
    menu.append(toggle, top);
    if (station) {
      root.querySelector('.departure-board,.scene-hud').prepend(menu);
      if (pause && !timer) root.querySelector('.scene-hud')?.append(pause);
    } else card.prepend(menu);
    // Anchor-based sound and language menus calculate their position on click.
    top.addEventListener('click', e => {
      // Adding several bots in a row should not mean reopening the menu each time.
      if (e.target.closest('button,a') && !e.target.closest('.pf-bot-controls')) menu.open = false;
    });
  }
  document.addEventListener('pointerdown', e => {
    for (const menu of document.querySelectorAll('.train-menu[open],.pace-picker[open]'))
      if (!menu.contains(e.target)) menu.open = false;
  }, true);
  document.addEventListener('keydown', e => {
    const menu = document.querySelector('.train-menu[open]');
    if (menu && e.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  // Reuse the original pace buttons so both layouts save the same room settings.
  function compactPace(group) {
    const picker = document.createElement('details');
    picker.className = 'pace-picker';
    picker.dataset.details = 'pace';
    const trigger = document.createElement('summary');
    trigger.dataset.focus = 'pace-trigger';
    trigger.textContent = group.querySelector('.selected').textContent;
    const choices = document.createElement('div');
    for (const button of group.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.classList.contains('selected')));
      choices.append(button);
    }
    picker.append(trigger, choices);
    group.append(picker);
    let hold, held = false;
    const cancel = () => clearTimeout(hold);
    trigger.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      held = false;
      if (picker.open) return;
      hold = setTimeout(() => {
        if (!picker.isConnected) return;
        held = true;
        picker.open = true;
      }, 380);
    };
    trigger.onpointerup = trigger.onpointercancel = trigger.onpointerleave = cancel;
    trigger.oncontextmenu = e => e.preventDefault();
    trigger.onclick = e => {
      if (held && e.detail) e.preventDefault();
      held = false;
    };
    choices.addEventListener('click', () => {
      picker.open = false;
      trigger.focus({preventScroll:true});
    }, true);
    picker.onkeydown = e => {
      if (e.key === 'Escape') {
        picker.open = false;
        trigger.focus();
      }
    };
    picker.onfocusout = e => {
      if (e.relatedTarget && !picker.contains(e.relatedTarget)) picker.open = false;
    };
  }
  function layout(root, content, phase) {
    const samePhase = root.dataset.phase === phase;
    const offsets = new Map();
    if (samePhase) {
      for (const panel of root.querySelectorAll('[data-scroll-pane]'))
        offsets.set(panel.dataset.scrollPane, [panel.scrollLeft, panel.scrollTop]);
    }
    if (content.matches('.finale')) {
    }
    const bots = content.matches('.lobby-grid') && content.querySelector('.pf-bot-controls');
    if (content.matches('.lobby-grid')) {
      const settings = content.querySelector('.waiting-panel');
      const people = content.querySelector('.roster-panel');
      const actions = document.createElement('div');
      actions.className = 'departure-controls waiting-panel';
      const pace = settings.querySelector('.pace-switch');
      if (matchMedia('(orientation: landscape)').matches) {
        content.classList.add('compact-room');
        if (pace) compactPace(pace);
        const counts = settings.querySelector('.team-counts') || settings.querySelector(':scope > .muted:not(h1+p)');
        if (counts) actions.append(counts);
      }
      for (const control of settings.querySelectorAll(':scope > :is(.departure-button,.waiting)'))
        actions.append(control);
      if (content.classList.contains("compact-room")) window.trainSalon(content, settings, actions, !!pace);
      people.append(actions);
      content.prepend(people);
    }
    return (tools, overlay) => {
      if (bots) root.querySelector('.gamecard-row').after(bots);
      // Share the header on single-screen pages. Longer scenes keep floating tools.
      const inHeader = ['lobby','briefing','boarding'].includes(phase);
      root.classList.toggle('full-width', inHeader || !phase || phase === 'home');
      if (inHeader) {
        root.querySelector('.lt-spacer').before(tools);
      } else if (tools.parentNode !== overlay) overlay.append(tools);
      root.classList.toggle('full-scene', inHeader);
      roomBar(root, phase);
      for (const name of ['waiting-panel','roster','team-intros','boarding-board','winner-cast']) {
        const pane = content.querySelector('.'+name+':not(.departure-controls)');
        if (!pane) continue;
        pane.dataset.scrollPane = name;
        if (offsets.has(name)) pane.scrollTo(...offsets.get(name));
      }
    };
  };
})();
