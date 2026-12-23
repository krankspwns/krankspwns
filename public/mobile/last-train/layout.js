// Keep the same room, controls and event handlers as the browser game.
(() => {
  if (!window.Platform?.mobileGames) return;
  document.body.classList.add('lt-mobile');
  // iOS can report the notch inset on both edges. A +90° rotation puts
  // the top of the phone on the left. A 180° flip need not resize the page.
  if (/iPhone/i.test(navigator.userAgent)) {
    const updateCutout = () => {
      const angle = screen.orientation?.angle ?? window.orientation;
      document.body.classList.toggle('lt-cutout-left', angle === 90);
    };
    updateCutout();
    screen.orientation?.addEventListener('change', updateCutout);
    window.addEventListener('orientationchange', updateCutout);
    window.addEventListener('pageshow', updateCutout);
  }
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
    top.append(...card.querySelectorAll('.restart-button,.leave-button'));
    menu.append(toggle, top);
    card.prepend(menu);
    // Anchor-based sound and language menus calculate their position on click.
    top.addEventListener('click', e => {
      if (e.target.closest('button,a')) menu.open = false;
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
  window.trainMobileLayout = (root, content, phase) => {
    const samePhase = root.dataset.phase === phase;
    const offsets = new Map();
    if (samePhase) {
      for (const panel of root.querySelectorAll('[data-scroll-pane]'))
        offsets.set(panel.dataset.scrollPane, [panel.scrollLeft, panel.scrollTop]);
    }
    if (content.matches('.finale')) {
      content.querySelector('.winner-stage').after(content.querySelector('.victory-actions'));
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
      if (content.classList.contains("compact-room")) window.trainSalon(content, people, settings, actions, !!pace);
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
      roomBar(root, phase);
      for (const name of ['waiting-panel','roster','team-intros','boarding-board']) {
        const pane = content.querySelector('.'+name+':not(.departure-controls)');
        if (!pane) continue;
        pane.dataset.scrollPane = name;
        if (offsets.has(name)) pane.scrollTo(...offsets.get(name));
      }
    };
  };
})();
