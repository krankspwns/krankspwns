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
    toggle.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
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
      profile?.classList.add('menu-tile');
      const crew = [
        profile,
        tile('.settings-button', 'settings', 'Settings'),
        tile('.guide-button', 'guide', 'How to play'),
        tile('.sound-pill', 'sound', 'Sound'),
        tile('.lang-pill', 'lang', 'Language'),
        tile('[data-focus="players"]', 'players', 'Players'),
        tile('[data-invite]', 'invite', 'Invite'),
      ];
      const remove = tile('.pf-bot-remove', 'bot', 'Remove a bot');
      tile('.pf-bot-add', 'bot', 'Add a bot');
      if (remove) remove.querySelector('.tile-art').dataset.minus = '−';
      const tools = top.querySelector('.lt-fabs');
      // These buttons arrive late and redraw themselves, so name them as the menu opens. The style prints the name.
      menu.addEventListener('toggle', () => {
        for (const [name, label] of [['roles-fab','Roles'],['notebook-launcher','Notes'],['letters-launcher','Letters'],['emote-fab','Reactions']]) {
          const button = tools?.querySelector('.' + name);
          if (button) button.dataset.label = window.ltI18n.t(label);
        }
      });
      crew.push(card.querySelector('.pf-bot-controls'), tile('.leave-button', 'leave', 'Leave'),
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
