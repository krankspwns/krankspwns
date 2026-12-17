// ---- the animated table: your row in your hands, everyone else around the felt, and a card-by-card reveal ----
// A per-phone choice (Settings → Animated table). Off, the stage is the classic grid of tiles.
// The reveal is staged from the scored row every phone already has: the best card turns over first, then the rest in a
// shuffled order shared by every phone, while a danger marker hops to whoever is losing so far. The showdown then
// strikes the loser's seat; if that is you, the hit lands on your own hand.
const tableMode = () => ui.table !== false;
let revealPlan = null;   // { round, row, t0, at: { pid: ms }, order, end, steps } for the latest scored row
const AR_FLIP = 440;     // one card turning over
const arStart = (row) => ROWS.slice(0, row).reduce((a, n) => a + n, 0);
const arUp = (p, row) => { const cs = (p.board || []).slice(arStart(row), arStart(row) + ROWS[row]); return cs.length > 0 && cs.every((c) => c && c.up); };

// who would lose if only these entries were on the table (nobody while it is still level)
function arLosers(row, list) {
  if (list.length < 2) return [];
  let out;
  if (row === 2) { const bust = list.filter((e) => e.bust); out = bust.length ? bust : list.filter((e) => e.total === Math.min(...list.map((x) => x.total))); }
  else { const s = (e) => strengthOf({ row }, e), lo = Math.min(...list.map(s)); out = list.filter((e) => s(e) === lo); }
  return out.length === list.length ? [] : out.map((e) => e.id);
}
// the penalty the cards on show have built so far (Aces, 2s and exact 10.5s double it); row 4 is only known at the end
function arPot(row, list, mult) {
  const n = row === 0 ? list.filter((e) => e.val === 14).length : row === 1 ? list.filter((e) => e.val === 2).length : row === 2 ? list.filter((e) => e.total === 10.5).length : -1;
  return n < 0 ? null : Math.ceil((n ? n * 2 : 1) * mult);
}
function arSeeded(str) {
  let h = 7; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
  if (h <= 0) h += 2147483646;
  return () => (h = (h * 16807) % 2147483647) / 2147483647;
}
// plan the reveal of a freshly scored row. Cards that were already face up (players who opened their own) stay put.
function planReveal(r, view, prev, elapsed) {
  const wasUp = new Set(prev ? prev.players.filter((p) => arUp(p, r.row)).map((p) => p.id) : []);
  const s = (e) => strengthOf(r, e);
  const hidden = r.entries.filter((e) => !wasUp.has(e.id));
  const best = hidden.reduce((a, e) => (!a || s(e) > s(a) ? e : a), null);
  const rest = hidden.filter((e) => e !== best), rnd = arSeeded(view.code + ':' + view.round + ':' + r.row);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const order = best ? [best, ...rest] : [];
  const step = Math.max(260, Math.min(520, 2600 / Math.max(1, rest.length)));
  const at = {}; let tt = 700;
  order.forEach((e, i) => { at[e.id] = tt; tt += i === 0 ? 820 : step; });
  const end = order.length ? at[order[order.length - 1].id] + AR_FLIP + 420 : 400;
  const mult = ((view.settings || {}).mult) || 1, shown = r.entries.filter((e) => wasUp.has(e.id));
  const steps = [{ t: 0, los: arLosers(r.row, shown), pot: shown.length ? arPot(r.row, shown, mult) : null }];
  order.forEach((e) => { shown.push(e); steps.push({ t: at[e.id] + AR_FLIP / 2, los: arLosers(r.row, shown), pot: arPot(r.row, shown, mult) }); });
  steps[steps.length - 1].pot = r.tie ? null : r.penalty;   // the last card settles the real penalty (row 4's strong hands included)
  return { round: view.round, row: r.row, t0: Date.now() - elapsed, at, order: order.map((e) => e.id), end, steps };
}
const arLag = () => (revealPlan ? Date.now() - revealPlan.t0 : Infinity);
const arPlanFor = (row) => (revealPlan && st && revealPlan.round === st.round && revealPlan.row === row && !reduceFx() && arLag() < revealPlan.end + 300 ? revealPlan : null);
// the sounds of the reveal, on the same clock as the pictures
function arSounds(plan, lag) {
  const later = (ms, name) => { if (ms - lag >= -60) setTimeout(() => SND.play(name), Math.max(0, ms - lag)); };
  later(80, 'whoosh');
  plan.order.forEach((id, i) => later(plan.at[id], i === 0 ? 'flip' : 'tick'));
  plan.steps.forEach((s, i) => { const was = i ? plan.steps[i - 1].pot : null; if (i && s.pot != null && was != null && s.pot > was) later(s.t + 60, 'chime'); });
}
function arAnim(node, frames, opts) { try { return node.animate(frames, opts); } catch { return null; } }
// show a node from a to b (ms after the reveal began); b = Infinity keeps it
function arWindow(node, a, b, lag, pop = true) {
  if (b !== Infinity && lag >= b + 160) { node.style.display = 'none'; return; }
  if (lag < a + 300) {
    node.style.opacity = '0';
    arAnim(node, pop ? [{ opacity: 0, transform: 'scale(1.8)' }, { opacity: 1, transform: 'scale(1)' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 280, delay: a - lag, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'forwards' });
  }
  if (b !== Infinity) arAnim(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, delay: b - lag, fill: 'forwards' });
}
// the intervals in which a player is the one losing so far
function arDangerSpans(plan, pid) {
  const out = []; let from = null;
  plan.steps.forEach((s, i) => {
    const on = s.los.includes(pid), t = s.t;
    if (on && from === null) from = t;
    if (!on && from !== null) { out.push([from, t]); from = null; }
    if (i === plan.steps.length - 1 && from !== null) out.push([from, plan.end]);
  });
  return out;
}
// a label under a seat once its cards are known: the row 3 total or the row 4 hand
function arValue(res, pid) {
  const e = res && res.entries.find((x) => x.id === pid);
  if (!e) return null;
  if (res.row === 2) return e.bust ? { txt: t('arBust', { n: e.total }), cls: 'bad' } : { txt: String(e.total), cls: e.total === 10.5 ? 'top' : '' };
  if (res.row === 3) return { txt: t('gh_' + e.hand), cls: (HAND_PENALTY_C[e.hand] ? 'top' : e.hand === 'none' ? 'dim' : '') };
  return null;
}
const HAND_PENALTY_C = { flush: 1, triple: 1, sflush: 1, royal: 1 };

// how the seats sit: as few tiers as keep the cards readable
function arLayout(n, row, W) {
  const k = ROWS[row], cap = (W > 700 ? [80, 80, 64, 54] : [62, 62, 50, 42])[row];
  let best = null;
  for (let tiers = 1; tiers <= 4; tiers++) {
    const per = Math.max(1, Math.ceil(n / tiers)), sw = Math.min(190, (W - (per - 1) * 8) / per);
    const full = (sw - 14 - (k - 1) * 4) / k, ov = (sw - 14) / (1 + 0.62 * (k - 1));
    const overlap = k > 1 && full < 30;
    const cw = Math.floor(Math.min(cap, overlap ? ov : full));
    const pick = { tiers, per, sw, cw, overlap };
    if (!best || cw > best.cw + 2) best = pick;
    if (cw >= 34 || (row < 2 && cw >= 30)) { best = pick; break; }
  }
  return best;
}

function tableScene(active, c) {
  const { row, res, isCurrent, guessing, picks, tearNow } = c;
  const start = arStart(row), k = ROWS[row];
  const plan = res ? arPlanFor(row) : null, lag = plan ? arLag() : Infinity;
  const meI = active.findIndex((p) => p.id === st.meId), me = meI >= 0 ? active[meI] : null;
  const others = meI >= 0 ? [...active.slice(meI + 1), ...active.slice(0, meI)] : active;   // clockwise from your left
  const W = Math.min(900, (document.getElementById('app').clientWidth || window.innerWidth) - (isLandscape() ? 300 : 40));
  const held = !!res && (res.losers.some((id) => atkHeld.has(id)) || (res.tie && atkHeld.has('tie:' + res.row)) || !!plan);
  const cellsOf = (p) => p.board.slice(start, start + k);

  // the cards of one seat (or your hand), with their reveal when it is still to come
  const cardsOf = (p, mine) => {
    const loseReal = !!res && !res.tie && res.losers.includes(p.id), lose = loseReal && !held;
    const cells = cellsOf(p);
    const tiers = tiersOf(row, cells.map((cell) => cell && cell.up && cell.c !== '?' ? cell.c : null));
    const at = plan ? plan.at[p.id] : undefined, flipping = at !== undefined && lag < at + AR_FLIP;
    const wrap = el('div', { class: 'tcards', 'data-k': String(k) });
    cells.forEach((cell, i) => {
      const known = !!cell && cell.c !== '?', vis = known && (cell.up || mine);
      const as = vis && res ? effOf(res, p.id, i) : null;
      if (vis && lose) { wrap.append(tornCard(cell.c, tearNow, as, 0, res ? atkStyleOf(res) : '')); return; }
      if (!vis) { wrap.append(cardEl('?', {})); return; }
      const f = !flipping && fx[p.id + ':' + (start + i)];
      const front = cardEl(cell.c, { up: true, extra: f ? 'fx-' + f : '', as, morph: !!as && tearNow, prime: cell.up ? tiers[i] : '', onclick: mine && isCurrent && !res && !guessing ? () => act('flipRow', { row, up: !arUp(p, row) }) : null });
      if (mine && !cell.up && !res) front.classList.add('peek');
      if (flipping && !mine) {
        const back = cardEl('?', {}), w = el('span', { class: 'arflip' + (plan.order[0] === p.id ? ' best' : '') }, back, front);
        arAnim(back, [{ transform: 'perspective(600px) rotateY(0)' }, { transform: 'perspective(600px) rotateY(90deg)' }], { duration: AR_FLIP / 2, delay: at - lag, easing: 'ease-in', fill: 'forwards' });
        arAnim(front, [{ transform: 'perspective(600px) rotateY(-90deg)' }, { transform: 'perspective(600px) rotateY(0)' }], { duration: AR_FLIP / 2, delay: at - lag + AR_FLIP / 2, easing: 'ease-out', fill: 'backwards' });
        wrap.append(w);
      } else if (flipping && mine) {   // you knew your card all along: it lifts out of your hand as the table sees it
        arAnim(front, [{ transform: 'translateY(0)', filter: 'brightness(1)' }, { transform: 'translateY(-18px) scale(1.06)', filter: 'brightness(1.35)', offset: .4 }, { transform: 'translateY(0)', filter: 'brightness(1)' }], { duration: 640, delay: at - lag, easing: 'ease-out' });
        wrap.append(front);
      } else wrap.append(front);
    });
    if (flipping && plan.order[0] === p.id) {   // the best card turns over first, in a burst of gold
      const burst = el('i', { class: 'arburst' }); wrap.append(burst);
      arWindow(burst, at + AR_FLIP / 2, at + AR_FLIP + 700, lag, false);
    }
    return { wrap, lose, loseReal };
  };
  const statusOf = (p, lose, loseReal) => {
    const safe = !!res && !res.tie && !loseReal && !held;
    if (res) return lose ? el('span', { class: 'tstat lost' }, icon('x', 12), t('lostTag')) : safe ? el('span', { class: 'tstat safe' }, icon('tick', 12), t('safeTag')) : el('span', { class: 'tstat wait pend', 'aria-label': '…' }, el('i'), el('i'), el('i'));
    const up = arUp(p, row);
    return el('span', { class: 'tstat ' + (up ? 'open' : 'wait') }, ...(up ? [icon('tick', 12), t('openedState')] : [t('hiddenState')]));
  };
  const extrasOf = (p, node) => {   // the danger marker while the cards turn over, and the value once they are known
    if (plan) for (const [a, b] of arDangerSpans(plan, p.id)) { const d = el('i', { class: 'ardanger', 'aria-hidden': 'true' }, el('b', {}, '💀')); node.append(d); arWindow(d, a, b, lag); }
    const v = res && arValue(res, p.id);
    if (v) { const lbl = el('span', { class: 'arval ' + v.cls }, v.txt); node.append(lbl); if (plan) { const at = plan.at[p.id]; if (at !== undefined) arWindow(lbl, at + AR_FLIP, Infinity, lag); } }
  };
  const votesOf = (p) => {
    const voters = picks ? active.filter((q) => picks[q.id] === p.id) : [];
    if (!voters.length) return '';
    const verdict = res && !res.tie && !held ? (res.losers.includes(p.id) ? 'right' : 'wrong') : '';
    return el('div', { class: 'arvotes ' + verdict, title: t('pickedBy') + ' ' + voters.map((q) => q.name).join(', ') },
      ...voters.slice(0, 3).map((q) => el('span', { class: 'tvav' }, avatarEl(q.avatar, 16, '', q.acc, q.bd))), voters.length > 3 ? el('span', { class: 'tvn' }, '+' + (voters.length - 3)) : '',
      verdict ? el('span', { class: 'tvv' }, icon(verdict === 'right' ? 'check' : 'x', 10)) : '');
  };

  // ---- the seats around the far side of the table ----
  const L = arLayout(Math.max(1, others.length), row, W);
  const seatsEl = el('div', { class: 'arseats' });
  const tierOf = [];
  for (let i = 0; i < L.tiers; i++) tierOf.push(others.slice(i * L.per, (i + 1) * L.per));
  tierOf.filter((x) => x.length).forEach((list, ti, all) => {
    const back = ti < all.length - 1, cw = Math.max(18, Math.floor(L.cw * (back ? 0.92 : 1)));
    const tier = el('div', { class: 'artier' + (back ? ' back' : ''), style: `--cw:${cw}px` });
    list.forEach((p, i) => {
      const m = list.length, x = m > 1 ? (i - (m - 1) / 2) / ((m - 1) / 2) : 0;
      const { wrap, lose, loseReal } = cardsOf(p, false);
      const safe = !!res && !res.tie && !loseReal && !held;
      const seat = el('div', { class: 'tile aseat' + (L.overlap ? ' ov' : '') + (lose ? ' lose' : '') + (safe ? ' safe' : '') + (arUp(p, row) ? ' opened' : ''),
        style: `--lift:${((1 - x * x) * (back ? 10 : 16)).toFixed(1)}px; --tilt:${(x * 3).toFixed(1)}deg; max-width:${Math.floor(L.sw)}px` },
        el('div', { class: 'arwho' }, avatarEl(p.avatar, back ? 26 : 30, lose ? 'sad' : safe ? 'happy' : '', p.acc, p.bd), el('span', { class: 'tn' }, p.name), p.isHost ? el('span', { class: 'arhost', title: t('host') }, '★') : ''),
        wrap, el('div', { class: 'arfoot' }, statusOf(p, lose, loseReal), votesOf(p)));
      seat.dataset.pid = p.id;
      extrasOf(p, seat);
      if (plan && plan.at[p.id] !== undefined && lag < plan.at[p.id] + AR_FLIP) arAnim(seat, [{ scale: 1 }, { scale: 1.07 }, { scale: 1 }], { duration: 520, delay: plan.at[p.id] - lag, easing: 'ease-out' });
      tier.append(seat);
    });
    seatsEl.append(tier);
  });

  // ---- the middle of the felt: the row, then the penalty building up ----
  const centre = el('div', { class: 'arcentre' });
  if (res) {
    const pot = el('div', { class: 'arpot' });
    if (plan) {
      const spans = [];
      plan.steps.forEach((s) => { if (s.pot == null) return; const last = spans[spans.length - 1]; if (last && last.v === s.pot) return; if (last) last.b = s.t; spans.push({ v: s.pot, a: s.t, b: Infinity }); });
      if (!spans.length) pot.append(el('span', { class: 'arpv q' }, '×?'));
      for (const sp of spans) { const n = el('span', { class: 'arpv' + (sp.v > 1 ? ' hot' : '') }, '×' + sp.v); pot.append(n); arWindow(n, sp.a, sp.b, lag); }
      if (spans.length && spans[0].a > 0) { const q = el('span', { class: 'arpv q' }, '×?'); pot.append(q); arWindow(q, 0, spans[0].a, lag, false); }
    } else pot.append(el('span', { class: 'arpv' + (res.penalty > 1 ? ' hot' : '') }, res.tie ? t('tie') : '×' + res.penalty));
    centre.append(el('span', { class: 'arck' }, t('penalty')), pot);
  } else {
    const opened = active.filter((p) => arUp(p, row)).length;
    centre.append(el('span', { class: 'arck' }, t('rowN', { n: row + 1 })), el('span', { class: 'arcrule' }, t('rule' + (row + 1))), el('span', { class: 'arcount' }, t('openedN', { n: opened, total: active.length })));
  }
  const felt = el('div', { class: 'arfelt' }, centre);

  // ---- your own cards, held in your hands ----
  let hand = '';
  if (me) {
    const cwH = Math.floor(Math.min([112, 112, 96, 84][row], (W - 40 - (k - 1) * 12) / k * 0.92));
    const { wrap, lose, loseReal } = cardsOf(me, true);
    const safe = !!res && !res.tie && !loseReal && !held, up = arUp(me, row);
    hand = el('div', { class: 'tile arhand me' + (lose ? ' lose' : '') + (safe ? ' safe' : ''), style: `--cw:${cwH}px` },
      wrap,
      el('div', { class: 'arhfoot' },
        avatarEl(me.avatar, 26, lose ? 'sad' : safe ? 'happy' : '', me.acc, me.bd),
        el('span', { class: 'tn' }, t('arYou')),
        !res && !up ? el('span', { class: 'aronly' }, icon('eye', 12), t('arOnlyYou')) : statusOf(me, lose, loseReal),
        votesOf(me),
        isCurrent && !res ? el('button', { class: 'ghost tflip', disabled: guessing, onclick: () => act('flipRow', { row, up: !up }) }, up ? t('flipDown') : t('flipUp')) : ''));
    hand.dataset.pid = me.id;
    extrasOf(me, hand);
  }

  const tools = el('div', { class: 'artools' }, el('button', { type: 'button', class: 'ghost arwhole', onclick: () => openWholeTable(active) }, icon('cards', 15), t('arWhole')));
  return el('div', { class: 'arena' + (others.length ? '' : ' solo') }, tools, seatsEl, felt, hand);
}

// ---- everyone's whole board, rows 1-4: opened rows face up, the rest face down (your own always visible to you) ----
function openWholeTable(active) {
  document.querySelector('.arov')?.remove();
  const back = document.activeElement;
  const rs = Object.fromEntries((st.rowResults || []).filter((r) => !r.losers.some((id) => atkHeld.has(id)) && !(r.tie && atkHeld.has('tie:' + r.row)) && !arPlanFor(r.row)).map((r) => [r.row, r]));
  const ordered = [...active].sort((a, b) => (b.id === st.meId) - (a.id === st.meId));
  const close = () => { o.remove(); if (back && back.isConnected && back.focus) back.focus(); };
  const boards = ordered.map((p) => {
    const mine = p.id === st.meId;
    let pen = 0;
    const rows = ROWS.map((n, r) => {
      const res = rs[r], lost = !!res && !res.tie && res.losers.includes(p.id);
      if (lost) pen += res.penalty;
      const cells = p.board.slice(arStart(r), arStart(r) + n);
      return el('div', { class: 'arwr' + (lost ? ' lose' : res ? ' safe' : '') }, el('span', { class: 'arwn' }, String(r + 1)),
        el('div', { class: 'arwc' }, ...cells.map((cell) => {
          if (!cell || cell.c === '?' || (!cell.up && !mine)) return cardEl('?', {});
          const cn = cardEl(cell.c, { up: true, as: res ? effOf(res, p.id, cells.indexOf(cell)) : null });
          if (!cell.up) cn.classList.add('peek');
          return cn;
        })),
        lost ? el('span', { class: 'arwp' }, '×' + res.penalty) : res ? el('span', { class: 'arwp ok' }, icon('tick', 11)) : el('span', { class: 'arwp' }));
    });
    return el('div', { class: 'arwb' + (mine ? ' me' : '') },
      el('div', { class: 'arwh' }, avatarEl(p.avatar, 22, '', p.acc, p.bd), el('span', { class: 'tn' }, p.name + (mine ? t('you') : '')), el('span', { class: 'arwt' + (pen ? ' bad' : '') }, pen ? '×' + pen : '0')),
      ...rows);
  });
  const shut = el('button', { type: 'button', class: 'ghost arwclose', onclick: close }, t('tipClose'));
  const box = el('div', { class: 'arwbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('arWhole') },
    el('div', { class: 'arwhead' }, el('b', {}, t('arWhole')), shut),
    el('p', { class: 'arwhint' }, t('arWholeHint')),
    el('div', { class: 'arwgrid' }, ...boards));
  const o = el('div', { class: 'arov', onclick: (e) => { if (e.target === o) close(); } }, box);
  o.close = close;   // the shared dialog handling (accessibility.js) traps Tab and closes on Escape through this
  document.body.append(o);
  shut.focus();
}

// ---- you lost: the strike lands on your own hand, and the screen takes the hit ----
function firstPersonHit() {
  if (reduceFx()) return;
  const W = window.innerWidth, H = window.innerHeight, cx = W / 2, cy = H * 0.78;
  const rnd = arSeeded(String(Date.now()));
  let paths = '';
  for (let i = 0; i < 9; i++) {
    let a = (i / 9) * Math.PI * 2 + rnd() * 0.5, x = cx, y = cy, d = `M${x.toFixed(0)},${y.toFixed(0)}`;
    const len = Math.max(W, H) * (0.35 + rnd() * 0.5);
    for (let s = 0; s < 6; s++) { a += (rnd() - 0.5) * 0.6; x += Math.cos(a) * len / 6; y += Math.sin(a) * len / 6; d += ` L${x.toFixed(0)},${y.toFixed(0)}`; }
    paths += `<path d="${d}"/>`;
  }
  const o = el('div', { class: 'fphit', 'aria-hidden': 'true' });
  o.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g class="fpc">${paths}</g><circle cx="${cx}" cy="${cy}" r="18" class="fpdot"/></svg>`;
  document.body.append(o);
  buzz([60, 40, 160]);
  setTimeout(() => o.remove(), 1700);
}
