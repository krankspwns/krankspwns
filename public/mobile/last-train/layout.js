// Keep the same room, controls and event handlers as the browser game.
(() => {
  if (!window.Platform?.mobileGames) return;
  document.body.classList.add('lt-mobile');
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
      for (const control of settings.querySelectorAll(':scope > :is(.departure-button,.waiting)'))
        actions.append(control);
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
      for (const name of ['waiting-panel','roster','team-intros','boarding-board']) {
        const pane = content.querySelector('.'+name+':not(.departure-controls)');
        if (!pane) continue;
        pane.dataset.scrollPane = name;
        if (offsets.has(name)) pane.scrollTo(...offsets.get(name));
      }
    };
  };
})();
