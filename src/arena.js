// ---- the animated table: first-person hands holding your row, opponents seated around the felt,
//      card-by-card reveal with center spotlight, themed first-person impacts, and live table views ----
// Respect the saved browser preference without carrying Classic View into the app.
const appTableOnly = () => !!window.Platform?.mobileGames;
const tableMode = () => appTableOnly() || ui.table !== false;
let revealPlan = null;     // { round, row, t0, at: { pid: ms }, order, end, steps, res, view }
let revealSkipFn = null;   // callback registered by showResult() to jump straight to battle/verdict
let myRowsOpen = false;    // compact "My 4 rows" drawer toggle inside the table
const arTimers = new Set();
const AR_FLIP = 440;       // one card turning over
const HAND_PENALTY_V = { flush: 2, triple: 3, sflush: 4, royal: 5 };
const arStart = (row) => ROWS.slice(0, row).reduce((a, n) => a + n, 0);
const arUp = (p, row) => { const cs = (p.board || []).slice(arStart(row), arStart(row) + ROWS[row]); return cs.length > 0 && cs.every((c) => c && c.up); };

function arTimeout(fn, ms) {
  const id = setTimeout(() => { arTimers.delete(id); fn(); }, Math.max(0, ms));
  arTimers.add(id);
  return id;
}
function arClearTimers() {
  for (const id of arTimers) clearTimeout(id);
  arTimers.clear();
}
// body.arbusy pauses decorative loops elsewhere on the page while a row is revealed and fought (with a safety timeout)
let arBusyTimer = 0;
function arSetBusy(on, ms = 0) {
  document.body.classList.toggle('arbusy', !!on);
  clearTimeout(arBusyTimer);
  if (on && ms) arBusyTimer = setTimeout(() => arSetBusy(false), ms);
}
function arCancelReveal(clearHeld = false) {
  arSetBusy(false);
  arClearTimers();
  revealPlan = null;
  revealSkipFn = null;
  if (clearHeld) atkHeld.clear();
}
const arLag = () => (revealPlan ? Date.now() - revealPlan.t0 : Infinity);
const arPlanFor = (row) => (revealPlan && st && revealPlan.round === st.round && revealPlan.row === row && !reduceFx() && arLag() < revealPlan.end + 250 ? revealPlan : null);
const arRevealActive = () => !!(revealPlan && st && revealPlan.round === st.round && !reduceFx() && arLag() < revealPlan.end + 250);
const arRevealExtra = (row) => (revealPlan && st && revealPlan.round === st.round && revealPlan.row === row && !reduceFx() ? revealPlan.end + 1200 : 0);

// who would lose if only these entries were on the table (nobody while it is still level)
function arLosers(row, list) {
  if (list.length < 2) return [];
  let out;
  if (row === 2) { const bust = list.filter((e) => e.bust); out = bust.length ? bust : list.filter((e) => e.total === Math.min(...list.map((x) => x.total))); }
  else { const s = (e) => strengthOf({ row }, e), lo = Math.min(...list.map(s)); out = list.filter((e) => s(e) === lo); }
  return out.length === list.length ? [] : out.map((e) => e.id);
}
// the penalty the cards on show have built so far (Aces, 2s, exact 10.5s, and Row 4 strong hands by non-losers)
function arPot(row, list, mult) {
  if (!list.length) return null;
  if (row === 3) {
    const curLos = arLosers(3, list);
    const bonus = list.reduce((a, e) => a + (curLos.includes(e.id) ? 0 : HAND_PENALTY_V[e.hand] || 0), 0);
    return Math.ceil((bonus || 1) * mult);
  }
  const n = row === 0 ? list.filter((e) => e.val === 14).length : row === 1 ? list.filter((e) => e.val === 2).length : list.filter((e) => e.total === 10.5).length;
  return Math.ceil((n ? n * 2 : 1) * mult);
}
function arSeeded(str) {
  let h = 7; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
  if (h <= 0) h += 2147483646;
  return () => (h = (h * 16807) % 2147483647) / 2147483647;
}
// plan the reveal of a freshly scored row. Cards that were already face up stay put.
// Best card flips first (sets the bar); remaining cards use a shared deterministic shuffle with at least one
// eventual loser nudged into the second half at larger tables so the danger skull hops with real suspense.
function planReveal(r, view, prev, elapsed) {
  const wasUp = new Set(prev ? prev.players.filter((p) => arUp(p, r.row)).map((p) => p.id) : []);
  const s = (e) => strengthOf(r, e);
  const hidden = r.entries.filter((e) => !wasUp.has(e.id));
  const best = hidden.reduce((a, e) => (!a || s(e) > s(a) ? e : a), null);
  const rest = hidden.filter((e) => e !== best), rnd = arSeeded(view.code + ':' + view.round + ':' + r.row);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  if (!r.tie && rest.length >= 4) {
    const half = Math.floor(rest.length / 2);
    const hasLateLoser = rest.slice(half).some((e) => r.losers.includes(e.id));
    if (!hasLateLoser) {
      const earlyIdx = rest.findIndex((e) => r.losers.includes(e.id));
      if (earlyIdx >= 0) {
        const swapTo = half + Math.floor(rnd() * (rest.length - half));
        [rest[earlyIdx], rest[swapTo]] = [rest[swapTo], rest[earlyIdx]];
      }
    }
  }
  const order = best ? [best, ...rest] : [];
  const step = Math.max(280, Math.min(540, 2600 / Math.max(1, rest.length)));
  const at = {}; let tt = 650;
  order.forEach((e, i) => { at[e.id] = tt; tt += i === 0 ? 820 : step; });
  const end = order.length ? at[order[order.length - 1].id] + AR_FLIP + 420 : 400;
  const mult = ((view.settings || {}).mult) || 1, shown = r.entries.filter((e) => wasUp.has(e.id));
  const steps = [{ t: 0, los: arLosers(r.row, shown), pot: shown.length ? arPot(r.row, shown, mult) : null }];
  order.forEach((e) => { shown.push(e); steps.push({ t: at[e.id] + AR_FLIP / 2, los: arLosers(r.row, shown), pot: arPot(r.row, shown, mult), pid: e.id }); });
  steps[steps.length - 1].pot = r.tie ? 'tie' : r.penalty;   // settle the final penalty or tie cleanly
  return { round: view.round, row: r.row, t0: Date.now() - elapsed, at, order: order.map((e) => e.id), end, steps, res: r };
}
// the sounds of the reveal, tracked so they cancel cleanly on skip/switch/new round
function arSounds(plan, lag) {
  const later = (ms, name) => { if (ms - lag >= -60) arTimeout(() => SND.play(name), Math.max(0, ms - lag)); };
  later(60, 'whoosh');
  plan.order.forEach((id, i) => {
    later(plan.at[id], i === 0 ? 'flip' : 'tick');
    const e = plan.res && plan.res.entries.find((x) => x.id === id);
    if (e && e.as) later(plan.at[id] + AR_FLIP + 80, 'morph');
  });
  plan.steps.forEach((s, i) => {
    const was = i ? plan.steps[i - 1].pot : null;
    if (i && typeof s.pot === 'number' && typeof was === 'number' && s.pot > was) later(s.t + 60, 'chime');
  });
}
function arSkipReveal() {
  const fn = revealSkipFn;
  arCancelReveal(false);
  if (fn) fn();
  else if (st) render();
}
// Animations that start later are created when their moment comes. A delayed animation is already "active" to the
// browser, so creating the whole reveal up front promoted ~100 elements to their own GPU layers at once and every frame
// paid to commit them. Until it starts, a node keeps the look of the first keyframe when the animation fills backwards.
function arAnim(node, frames, opts) {
  const delay = opts.delay || 0, play = (o) => { try { return node.animate(frames, o); } catch { return null; } };
  if (delay <= 120) return play(opts);
  const fillBack = opts.fill === 'backwards' || opts.fill === 'both', held = [];
  if (fillBack) for (const [k, v] of Object.entries(frames[0])) if (!['offset', 'easing', 'composite'].includes(k)) { held.push(k); node.style[k] = v; }
  arTimeout(() => { if (!node.isConnected) return; for (const k of held) node.style[k] = ''; play({ ...opts, delay: 0 }); }, delay);
  return null;
}
// show a node from a to b (ms after the reveal began); b = Infinity keeps it
function arWindow(node, a, b, lag, pop = true) {
  if (b !== Infinity && lag >= b + 160) { node.style.display = 'none'; return; }
  if (lag < a + 300) {
    node.style.opacity = '0';
    arAnim(node, pop ? [{ opacity: 0, transform: 'scale(1.35)' }, { opacity: 1, transform: 'scale(1)' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: a - lag, easing: 'cubic-bezier(.2,1.35,.4,1)', fill: 'forwards' });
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
  if (res.row === 3) return { txt: t('gh_' + e.hand), cls: (HAND_PENALTY_V[e.hand] ? 'top' : e.hand === 'none' ? 'dim' : '') };
  return null;
}

// ---- illustrated hands: first-person hands at the bottom, and opponent hands reaching from across the table ----
// Split into back layer (palms & curled fingers behind cards) and front layer (thumbs gripping outer corners)
// so card rank/suit indices and center pips stay 100% readable while cards are held, then hands release as cards toss onto the felt.
const AR_CUFFS = [
  ['#2c3554', '#111629'], ['#63283a', '#2b0f18'], ['#1f5344', '#0d261f'],
  ['#4e3166', '#221330'], ['#694722', '#2f1e0d'], ['#2b4b63', '#122230'],
];
// Each hand is drawn once into an <img> (an SVG data URL, cached by the browser) with its shadow baked in: dozens of
// inline SVGs with gradients and CSS drop-shadow filters had to be repainted on every frame of the reveal and battle.
const AR_HAND_IMG = new Map();
function arImg(draw, side, layer, cuff, shadow) {
  const key = [side, layer, ...cuff, ...shadow].join(':');
  let html = AR_HAND_IMG.get(key);
  if (html) return html;
  const svg = draw(side, layer, cuff);
  const cls = (svg.match(/class="([^"]*)"/) || [, ''])[1];
  const [dy, sd, op] = shadow;
  let doc = svg.replace(/ class="[^"]*"/, ' xmlns="http://www.w3.org/2000/svg"').replace(/ aria-hidden="true"/, '');
  doc = doc.replace('</defs>', `<filter id="ds" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="${dy}" stdDeviation="${sd}" flood-color="#000" flood-opacity="${op}"/></filter></defs>`)
    .replace(/<g( transform="[^"]*")?>/, (m) => `<g filter="url(#ds)"><g${m.slice(2, -1)}>`).replace(/<\/g>\s*<\/svg>$/, '</g></g></svg>');
  html = `<img class="${cls}" alt="" draggable="false" decoding="sync" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(doc.replace(/\s+/g, ' '))}">`;
  AR_HAND_IMG.set(key, html);
  return html;
}
const arHandSvg = (side, layer, cuff = AR_CUFFS[0]) => arImg(arHandMarkup, side, layer, cuff, [6, 5, .5]);
const arOppHandSvg = (side, layer, cuff = AR_CUFFS[1]) => arImg(arOppHandMarkup, side, layer, cuff, [2.5, 2.5, .45]);
function arHandMarkup(side, layer, cuff = AR_CUFFS[0]) {
  const flip = side === 'r' ? ' transform="translate(120 0) scale(-1 1)"' : '';
  if (layer === 'back') {
    return (`<svg class="arhg arhg-${side} arhg-back" viewBox="0 0 120 130" aria-hidden="true">
      <defs>
        <linearGradient id="ahSkinB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3c6a0"/><stop offset=".55" stop-color="#d79b6f"/><stop offset="1" stop-color="#9e623f"/></linearGradient>
        <linearGradient id="ahSkinSh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c6895e"/><stop offset="1" stop-color="#7c482c"/></linearGradient>
        <linearGradient id="ahCuff" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cuff[0]}"/><stop offset="1" stop-color="${cuff[1]}"/></linearGradient>
      </defs>
      <g${flip}>
        <path d="M58 28c14-4 28 2 34 14 5 10 2 22-8 27l-24 10z" fill="url(#ahSkinSh)" stroke="#5f341c" stroke-width="2" stroke-linejoin="round"/>
        <path d="M54 44c17-3 32 4 37 16 4 10 0 21-10 25l-27 8z" fill="url(#ahSkinB)" stroke="#6c3c22" stroke-width="2" stroke-linejoin="round"/>
        <path d="M48 63c18-2 32 5 36 16 3 9-2 19-12 22l-26 6z" fill="url(#ahSkinB)" stroke="#6c3c22" stroke-width="2" stroke-linejoin="round"/>
        <path d="M12 130l6-34c4-22 18-38 38-40l20 14c7 14 2 34-10 46l-10 14z" fill="url(#ahSkinB)" stroke="#6c3c22" stroke-width="2" stroke-linejoin="round"/>
        <path d="M2 130l8-28c12-6 36-4 48 6l-6 22z" fill="url(#ahCuff)" stroke="#d4a74b" stroke-width="2"/>
        <path d="M10 105c12-4 32-3 44 5" fill="none" stroke="#ffe5a0" stroke-width="1.6" opacity=".75"/>
      </g>
    </svg>`);
  }
  return (`<svg class="arhg arhg-${side} arhg-front" viewBox="0 0 120 130" aria-hidden="true">
    <defs>
      <linearGradient id="ahThumb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbd6b6"/><stop offset=".5" stop-color="#e3a97e"/><stop offset="1" stop-color="#b1724c"/></linearGradient>
      <linearGradient id="ahNail" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3ea"/><stop offset="1" stop-color="#e7bfa4"/></linearGradient>
    </defs>
    <g${flip}>
      <path d="M16 112c2-19 15-34 32-42 15-7 31-8 39-1 8 7 6 19-5 27-11 8-22 11-31 19l-8 15H14z" fill="url(#ahThumb)" stroke="#6c3c22" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M58 68c9-3 19-2 23 3 3 4 1 11-6 15-6 3-13 2-16-2-4-5-5-13-1-16z" fill="url(#ahNail)" opacity=".85"/>
      <path d="M35 84c6-4 14-7 21-9" fill="none" stroke="#fff3e6" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>
      <path d="M40 94c5 2 9 5 11 10" fill="none" stroke="#9e623f" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
    </g>
  </svg>`);
}
// opponent hands seen from across the table: because they hold their cards facing themselves,
// you see the backs of their hands with 4 naturally tapered fingers & nails curling over the left & right edges
// (while their thumbs stay hidden on the face-up side only they can see).
function arOppHandMarkup(side, layer, cuff = AR_CUFFS[1]) {
  const flip = side === 'r' ? ' transform="translate(100 0) scale(-1 1)"' : '';
  if (layer === 'back') {
    return (`<svg class="aroh aroh-${side} aroh-back" viewBox="0 0 100 120" aria-hidden="true">
      <defs>
        <linearGradient id="aoWrist" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eab389"/><stop offset=".6" stop-color="#c9875b"/><stop offset="1" stop-color="#8f5332"/></linearGradient>
        <linearGradient id="aoCuff" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cuff[0]}"/><stop offset="1" stop-color="${cuff[1]}"/></linearGradient>
      </defs>
      <g${flip}>
        <path d="M10 34c9-4 22-6 36-5l8 5v52l-10 4c-14 1-24-3-32-11z" fill="url(#aoWrist)" stroke="#683920" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M2 24l18 6c5 16 5 38 0 54l-18 6c-2-22-2-44 0-66z" fill="url(#aoCuff)" stroke="#d4a74b" stroke-width="1.7" stroke-linejoin="round"/>
        <path d="M18 32c4 15 4 35 0 50" fill="none" stroke="#ffe5a0" stroke-width="1.4" stroke-linecap="round" opacity=".82"/>
      </g>
    </svg>`);
  }
  return (`<svg class="aroh aroh-${side} aroh-front" viewBox="0 0 100 120" aria-hidden="true">
    <defs>
      <linearGradient id="aoHand" x1="0" y1=".1" x2="1" y2=".92"><stop offset="0" stop-color="#fde3cc"/><stop offset=".42" stop-color="#edb287"/><stop offset=".82" stop-color="#ce8b5f"/><stop offset="1" stop-color="#a8643e"/></linearGradient>
      <linearGradient id="aoSh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b4d2b" stop-opacity="0"/><stop offset="1" stop-color="#6b3519" stop-opacity=".36"/></linearGradient>
      <linearGradient id="aoNail" x1="0" y1="0" x2="1" y2=".5"><stop offset="0" stop-color="#fff8f2"/><stop offset="1" stop-color="#ebc6ac"/></linearGradient>
    </defs>
    <g${flip}>
      <path d="M44 26c12-1 25 1 30 6 3 3 2 7-1 10 6 2 9 6 8 11-1 4-4 6-7 7 5 2 6 7 4 11-2 4-5 6-9 6 2 4 0 8-5 10-7 2-15 1-21-3z" fill="rgba(14,8,4,.3)"/>
      <path d="M20 34c7-7 17-10 29-10 11 0 21 2 24 6 3 4 1 10-5 12-5 1-11 1-16 1 9 0 21 1 25 6 4 4 2 11-5 13-5 1-12 1-18 1 8 0 17 2 20 6 3 4 1 10-5 12-5 1-11 1-16 0 5 1 12 3 13 7 2 4-1 9-7 10-10 2-24 0-33-5-6-4-10-11-11-22-1-13 0-28 5-37z" fill="url(#aoHand)" stroke="#6a3a20" stroke-width="1.65" stroke-linejoin="round"/>
      <path d="M20 70c8 12 22 18 39 18 5 0 7-3 7-6-4 3-13 3-21 1 6-1 16 0 22-3-5 0-12 0-18-1-10-1-20-3-29-9z" fill="url(#aoSh)"/>
      <path d="M38 43c8 0 14 0 20 0M38 62c8 0 14 0 20 0M39 79c7 0 12 1 16 1" fill="none" stroke="#854b2b" stroke-width="1.35" stroke-linecap="round" opacity=".78"/>
      <path d="M60 28c5 0 10 2 10 5 0 3-3 6-7 6-4 0-6-2-6-5 0-3 1-6 3-6z" fill="url(#aoNail)" opacity=".92"/>
      <path d="M64 46c5 0 11 2 11 5.5 0 3.5-3 6-7.5 6-4 0-6.5-2-6.5-5.5 0-3 1-6 3-6z" fill="url(#aoNail)" opacity=".94"/>
      <path d="M60 64c5 0 10 2 10 5 0 3-3 5.5-7 5.5-4 0-6-2-6-5 0-3 1-5.5 3-5.5z" fill="url(#aoNail)" opacity=".9"/>
      <path d="M53 81c4.5 0 8.5 1.5 8.5 4.5 0 2.5-2.5 5-6 5-3.5 0-5.5-1.5-5.5-4.5 0-2.5 1-5 3-5z" fill="url(#aoNail)" opacity=".88"/>
      <path d="M26 34c9-4 19-4 28-2M26 51c10-2 22-2 32 0M28 68c9-1 19-1 26 1" fill="none" stroke="#fff6ee" stroke-width="1.6" stroke-linecap="round" opacity=".52"/>
      <path d="M47 29c1.5 2 1.5 5 0 7M50 47c1.5 2 1.5 5.5 0 7.5M47 65c1.5 2 1.5 5 0 7M43 81c1 1.5 1 4 0 5.5" fill="none" stroke="#a05e39" stroke-width="1.1" stroke-linecap="round" opacity=".42"/>
    </g>
  </svg>`);
}

// how opponents sit around the far side: 1 arc for up to 5 opponents, 2 arcs max for 6-11 (never 4 flat stacked rows)
function arLayout(n, row, W, land = false) {
  const k = ROWS[row];
  // a landscape phone has width to spare and no height: keep everyone on one arc while the seats stay readable
  const tiers = n <= 5 || land ? 1 : 2;
  const frontN = tiers === 1 ? n : Math.ceil(n / 2);
  const backN = tiers === 1 ? 0 : n - frontN;
  const maxPer = Math.max(frontN, backN, 1);
  const cap = (land ? (window.innerHeight < 360 ? [32, 32, 28, 25] : [46, 46, 38, 32]) : W > 700 ? [74, 74, 58, 48] : [56, 56, 44, 36])[row];
  const gap = land ? 4 : W < 420 ? 5 : 8;
  const sw = Math.min(182, (W - (maxPer - 1) * gap) / maxPer);
  const full = (sw - 12 - (k - 1) * 3) / k;
  const ov = (sw - 12) / (1 + 0.54 * (k - 1));
  const overlap = k > 1 && full < 26;
  const cw = Math.max(18, Math.floor(Math.min(cap, overlap ? ov : full)));
  return { tiers, frontN, backN, sw, cw, overlap };
}

// four tiny row-result pips on each seat so players can track the whole round at a glance
function arRowPips(p, curRow) {
  const rev = Object.fromEntries(revealedResults().map((r) => [r.row, r]));
  return el('div', { class: 'arpips', 'aria-hidden': 'true' }, ...[0, 1, 2, 3].map((r) => {
    const rr = rev[r];
    const cls = rr ? (rr.tie ? 'tie' : rr.losers.includes(p.id) ? 'lose' : 'safe') : (r === curRow ? 'now' : '');
    return el('i', { class: 'arpip ' + cls });
  }));
}

// the screen height left once the phone's top and bottom safe areas (notch, home indicator) are taken off:
// sizing the hand from the full height pushed it into the home-indicator strip on short landscape screens
let arSafeCache = null;
function arUsableHeight() {
  const key = window.innerWidth + 'x' + window.innerHeight;
  if (!arSafeCache || arSafeCache.key !== key) {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;visibility:hidden;pointer-events:none;height:calc(env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px))';
    document.body.append(probe); const inset = probe.getBoundingClientRect().height || 0; probe.remove();
    arSafeCache = { key, inset };
  }
  return Math.max(0, window.innerHeight - arSafeCache.inset);
}
function arFigure(p, yaw, size, mood) {
  const portrait = avatarEl(p.avatar, size, mood, p.acc, p.bd);
  if (!AVATARS.has(p.avatar)) return portrait;
  const holder = el('span', { class: 'arfigure', 'data-model': p.avatar,
    'data-acc': ACC_KEYS.includes(p.acc) ? p.acc : '', 'data-yaw': String(yaw) }, portrait);
  return holder;
}

function tableScene(active, c) {
  const { row, res, isCurrent, guessing, picks, tearNow } = c;
  const start = arStart(row), k = ROWS[row];
  const plan = res ? arPlanFor(row) : null, lag = plan ? arLag() : Infinity;
  const meI = active.findIndex((p) => p.id === st.meId), me = meI >= 0 ? active[meI] : null;
  const others = meI >= 0 ? [...active.slice(meI + 1), ...active.slice(0, meI)] : active;   // clockwise from your left
  const land = isLandscape();   // a phone on its side: the table fills the screen height (see the landscape styles)
  // Main excludes the landscape safe areas. Floating controls overlay the table.
  const available = document.getElementById('app').clientWidth || window.innerWidth;
  const W = Math.min(900, available - (c.dock ? 4 : land ? 272 : 32));
  const held = !!res && (res.losers.some((id) => atkHeld.has(id)) || (res.tie && atkHeld.has('tie:' + res.row)) || !!plan);
  const cellsOf = (p) => p.board.slice(start, start + k);
  const seatVec = {};   // throw origin vector per player for the center spotlight toss-in
  if (me) seatVec[me.id] = { dx: 0, dy: 72, rot: 0 };

  // the cards of one seat (or your hand), with toss-onto-table flip & synced joker morph animations
  const cardsOf = (p, mine, forSpotlight = false) => {
    const loseReal = !!res && !res.tie && res.losers.includes(p.id), lose = loseReal && !held && !forSpotlight;
    const cells = cellsOf(p);
    const tiers = tiersOf(row, cells.map((cell) => cell && cell.up && cell.c !== '?' ? cell.c : null));
    const at = plan ? plan.at[p.id] : undefined, flipping = !forSpotlight && at !== undefined && lag < at + AR_FLIP + 80;
    const wrap = el('div', { class: 'tcards', 'data-k': String(k) });
    cells.forEach((cell, i) => {
      const known = !!cell && cell.c !== '?', vis = known && (cell.up || mine);
      const as = vis && res ? effOf(res, p.id, i) : null;
      const biteSide = vis && res && !forSpotlight && sharkBiteSide(p.id, row, i);
      if (vis && (lose || biteSide)) { wrap.append(tornCard(cell.c, tearNow, as, 0, atkStyleOf(res), biteSide, p.id)); return; }
      if (!vis) { wrap.append(cardEl('?', { owner: p.id })); return; }
      const f = !flipping && !forSpotlight && fx[p.id + ':' + (start + i)];
      const doMorph = !!as && (forSpotlight || (plan ? at !== undefined : tearNow));
      const front = cardEl(cell.c, { owner: p.id, up: true, extra: f ? (f === 'flip' ? (mine ? 'artoss-mine' : 'artoss-opp') : 'fx-' + f) : '', as, morph: doMorph, prime: cell.up ? tiers[i] : '', onclick: !forSpotlight && mine && !cell.up && isCurrent && !res && !guessing ? () => act('flipRow', { row, up: true }) : null });
      if (doMorph && plan && at !== undefined) {
        const md = forSpotlight ? 220 : Math.max(0, at - lag + AR_FLIP + 120);
        front.style.setProperty('--md', md + 'ms');
      }
      if (mine && !cell.up && !res) front.classList.add('peek');
      if (flipping && !mine) {
        // opponent throws their card forward out of their hands onto the felt, flipping mid-air and slapping down face up
        const back = cardEl('?', { owner: p.id }), w = el('span', { class: 'arflip' + (plan.order[0] === p.id ? ' best' : '') }, back, front);
        const tilt = (i - (k - 1) / 2) * 7 + (i % 2 ? 4 : -4);
        arAnim(back, [
          { transform: 'perspective(600px) translateY(0) scale(1) rotateY(0) rotateZ(0)' },
          { transform: `perspective(600px) translateY(14px) scale(1.16) rotateY(90deg) rotateZ(${tilt}deg)` },
        ], { duration: AR_FLIP * 0.52, delay: at - lag, easing: 'ease-in', fill: 'forwards' });
        arAnim(front, [
          { transform: `perspective(600px) translateY(14px) scale(1.16) rotateY(-90deg) rotateZ(${tilt}deg)` },
          { transform: 'perspective(600px) translateY(5px) scale(.96) rotateY(0) rotateZ(0)', offset: .72 },
          { transform: 'perspective(600px) translateY(0) scale(1) rotateY(0) rotateZ(0)' },
        ], { duration: AR_FLIP * 0.62, delay: at - lag + AR_FLIP * 0.5, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' });
        wrap.append(w);
      } else if (flipping && mine) {
        // your own card flicks forward out of your hands onto the felt table
        arAnim(front, [
          { transform: 'translateY(0) scale(1)' },
          { transform: 'translateY(-30px) scale(1.09)', offset: .36 },
          { transform: 'translateY(-6px) scale(.97)', offset: .72 },
          { transform: 'translateY(0) scale(1)' },
        ], { duration: 640, delay: at - lag, easing: 'cubic-bezier(.2,.85,.3,1)' });
        wrap.append(front);
      } else wrap.append(front);
    });
    if (flipping && plan.order[0] === p.id) {   // the best card lands in a burst of gold
      const burst = el('i', { class: 'arburst' }); wrap.append(burst);
      arWindow(burst, at + AR_FLIP / 2, at + AR_FLIP + 700, lag, false);
    }
    return { wrap, lose, loseReal, at, flipping };
  };
  const statusOf = (p, lose, loseReal) => {
    const safe = !!res && !res.tie && !loseReal && !held;
    if (res) return lose ? el('span', { class: 'tstat lost' }, icon('x', 12), t('lostTag')) : safe ? el('span', { class: 'tstat safe' }, icon('tick', 12), t('safeTag')) : el('span', { class: 'tstat wait pend', 'aria-label': '…' }, el('i'), el('i'), el('i'));
    const up = arUp(p, row);
    return el('span', { class: 'tstat ' + (up ? 'open' : 'wait') }, ...(up ? [icon('tick', 12), t('openedState')] : [t('hiddenState')]));
  };
  const extrasOf = (p, dangerHost, valHost = dangerHost) => {   // the danger marker while the cards turn over, and the value once they are known
    if (plan) for (const [a, b] of arDangerSpans(plan, p.id)) { const d = el('i', { class: 'ardanger', 'aria-hidden': 'true' }, el('b', {}, '💀')); dangerHost.append(d); arWindow(d, a, b, lag); }
    const v = res && arValue(res, p.id);
    if (v) { const lbl = el('span', { class: 'arval ' + v.cls }, v.txt); valHost.append(lbl); if (plan) { const at = plan.at[p.id]; if (at !== undefined) arWindow(lbl, at + AR_FLIP, Infinity, lag); } }
  };
  const votesOf = (p) => {
    const voters = picks ? active.filter((q) => picks[q.id] === p.id) : [];
    if (!voters.length) return '';
    const verdict = res && !res.tie && !held ? (res.losers.includes(p.id) ? 'right' : 'wrong') : '';
    return el('div', { class: 'arvotes ' + verdict, title: t('pickedBy') + ' ' + voters.map((q) => q.name).join(', ') },
      ...voters.slice(0, 3).map((q) => el('span', { class: 'tvav' }, avatarEl(q.avatar, 16, '', q.acc, q.bd))), voters.length > 3 ? el('span', { class: 'tvn' }, '+' + (voters.length - 3)) : '',
      verdict ? el('span', { class: 'tvv' }, icon(verdict === 'right' ? 'check' : 'x', 10)) : '');
  };

  // ---- opponents seated in 1 or 2 curved arcs around the far side of the felt, holding their hidden cards ----
  const L = arLayout(Math.max(1, others.length), row, W, land);
  const seatsEl = el('div', { class: 'arseats' + (L.tiers === 2 ? ' two' : '') });
  const tierLists = L.tiers === 1 ? [others] : [others.slice(0, L.backN), others.slice(L.backN)];
  let seatIdx = 0;
  tierLists.filter((x) => x.length).forEach((list, ti, all) => {
    const back = ti < all.length - 1, cw = Math.max(18, Math.floor(L.cw * (back ? 0.92 : 1)));
    const tier = el('div', { class: 'artier' + (back ? ' back' : ''), style: `--cw:${cw}px` });
    list.forEach((p, i) => {
      const m = list.length, x = m > 1 ? (i - (m - 1) / 2) / ((m - 1) / 2) : 0;
      const cuff = AR_CUFFS[(++seatIdx) % AR_CUFFS.length];
      seatVec[p.id] = { dx: Math.round(x * 110), dy: back ? -78 : -54, rot: Math.round(x * 12) };
      const { wrap, lose, loseReal, at, flipping } = cardsOf(p, false);
      const safe = !!res && !res.tie && !loseReal && !held;
      const up = arUp(p, row);
      const holding = (!res && !up) || (flipping && at !== undefined && lag < at + AR_FLIP * 0.55);
      const tossed = (!res && up) || (!!res && !holding);
      const pts = roundPts(p.id);
      const lift = (1 - x * x) * (land ? 8 : back ? 12 : 24);
      const tilt = x * (land ? 3 : back ? 5 : 8);

      // wrap opponent cards in .aseat-stage with holding hands that reach forward to toss & retract when opened
      const cardStage = el('div', { class: 'aseat-stage' + (holding ? ' holding' : ' tossed'), 'data-k': String(k) });
      if (holding || flipping) {
        const ohBack = el('div', { class: 'aropp-back', 'aria-hidden': 'true' });
        ohBack.innerHTML = arOppHandSvg('l', 'back', cuff) + arOppHandSvg('r', 'back', cuff);
        const ohFront = el('div', { class: 'aropp-front', 'aria-hidden': 'true' });
        ohFront.innerHTML = arOppHandSvg('l', 'front', cuff) + arOppHandSvg('r', 'front', cuff);
        cardStage.append(ohBack, wrap, ohFront);
        if (flipping && at !== undefined) {
          // opponent hands flick forward to toss the card onto the table, then pull back out of sight
          const releaseFrames = [
            { transform: 'translateY(0) scale(1)', opacity: 1 },
            { transform: 'translateY(9px) scale(1.06)', opacity: 1, offset: .36 },
            { transform: 'translateY(-14px) scale(.86)', opacity: 0 },
          ];
          const releaseOpts = { duration: AR_FLIP * 0.9, delay: at - lag, easing: 'ease-out', fill: 'forwards' };
          arAnim(ohBack, releaseFrames, releaseOpts);
          arAnim(ohFront, releaseFrames, releaseOpts);
        }
      } else {
        cardStage.append(wrap);
      }

      const seat = el('div', { class: 'tile aseat' + (L.overlap ? ' ov' : '') + (lose ? ' lose' : '') + (safe ? ' safe' : '') + (up ? ' opened' : '') + (holding ? ' holding' : '') + (tossed ? ' tossed' : ''),
        role: 'button', tabindex: 0, title: p.name + ' · ' + t('arTapSeat'),
        onclick: () => openSeatPeek(p.id, active),
        onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSeatPeek(p.id, active); } },
        style: `--lift:${lift.toFixed(1)}px; --tilt:${tilt.toFixed(1)}deg; max-width:${Math.floor(L.sw)}px` },
        el('div', { class: 'arwho' },
          arFigure(p, -x * .38, back ? 26 : 30, lose ? 'sad' : safe ? 'happy' : ''),
          el('span', { class: 'tn' }, gmBadge(p), p.name),
          p.isHost ? el('span', { class: 'arhost', title: t('host') }, '★') : '',
          pts ? el('span', { class: 'arpts', title: t('tptsTip') }, '×' + pts) : ''),
        arRowPips(p, row),
        cardStage,
        el('div', { class: 'arfoot' }, statusOf(p, lose, loseReal), votesOf(p)));
      seat.dataset.pid = p.id;
      extrasOf(p, seat);
      if (flipping && at !== undefined) {
        arAnim(seat, [{ scale: 1 }, { scale: 1.1 }, { scale: 1 }], { duration: 540, delay: at - lag, easing: 'ease-out' });
      }
      tier.append(seat);
    });
    seatsEl.append(tier);
  });

  // ---- the center of the felt: calm table emblem before opening, then live spotlight + escalating pot ----
  const centre = el('div', { class: 'arcentre' });
  if (res) {
    const pot = el('div', { class: 'arpot' });
    if (plan) {
      const spans = [];
      plan.steps.forEach((s) => {
        if (s.pot == null) return;
        const last = spans[spans.length - 1];
        if (last && last.v === s.pot) return;
        if (last) last.b = s.t;
        spans.push({ v: s.pot, a: s.t, b: Infinity });
      });
      if (!spans.length) pot.append(el('span', { class: 'arpv q' }, '×?'));
      for (const sp of spans) {
        const isTie = sp.v === 'tie';
        const n = el('span', { class: 'arpv' + (isTie ? ' tie' : sp.v > 1 ? ' hot' : '') }, isTie ? t('tie') : '×' + sp.v);
        pot.append(n); arWindow(n, sp.a, sp.b, lag);
      }
      if (spans.length && spans[0].a > 0) { const q = el('span', { class: 'arpv q' }, '×?'); pot.append(q); arWindow(q, 0, spans[0].a, lag, false); }
    } else pot.append(el('span', { class: 'arpv' + (res.tie ? ' tie' : res.penalty > 1 ? ' hot' : '') }, res.tie ? t('tie') : '×' + res.penalty));
    centre.append(el('span', { class: 'arck' }, t('penalty')), pot);
  } else {
    const opened = active.filter((p) => arUp(p, row)).length;
    centre.append(
      el('span', { class: 'arcrest', 'aria-hidden': 'true' }, '♛'),
      el('span', { class: 'arcount' }, t('openedN', { n: opened, total: active.length })));
  }

  // center flip spotlight during reveal: tossed in from the direction of the player's seat onto the center felt
  let spotlight = '';
  if (plan && plan.order.length) {
    spotlight = el('div', { class: 'arspot-stage', 'aria-hidden': 'true' });
    plan.order.forEach((pid, idx) => {
      const p = active.find((x) => x.id === pid); if (!p) return;
      const tStart = plan.at[pid] + AR_FLIP * 0.25;
      const nextPid = plan.order[idx + 1];
      const tEnd = nextPid !== undefined ? plan.at[nextPid] + AR_FLIP * 0.18 : plan.end + 100;
      if (lag >= tEnd + 160) return;
      const step = plan.steps.find((s) => s.pid === pid);
      const inDanger = step && step.los.includes(pid);
      const isBest = idx === 0;
      const val = arValue(res, pid);
      const badge = isBest ? el('span', { class: 'arsp-tag best' }, '★ ' + t('arBestCard'))
        : inDanger ? el('span', { class: 'arsp-tag bad' }, '💀 ' + t('arInDanger'))
        : val ? el('span', { class: 'arsp-tag ' + val.cls }, val.txt) : '';
      const { wrap } = cardsOf(p, p.id === st.meId, true);
      const vec = seatVec[pid] || { dx: 0, dy: -56, rot: 0 };
      const item = el('div', { class: 'arspot' + (isBest ? ' best' : inDanger ? ' bad' : '') },
        el('div', { class: 'arsp-who' }, avatarEl(p.avatar, 24, '', p.acc, p.bd), el('b', {}, gmBadge(p), p.name), badge),
        wrap);
      spotlight.append(item);
      if (lag < tStart + 320) {
        item.style.opacity = '0';
        arAnim(item, [
          { opacity: 0, transform: `translate(${vec.dx}px, ${vec.dy}px) scale(.55) rotate(${vec.rot}deg)` },
          { opacity: 1, transform: 'translate(0, 4px) scale(1.04) rotate(0deg)', offset: .72 },
          { opacity: 1, transform: 'translate(0, 0) scale(1) rotate(0deg)' },
        ], { duration: 340, delay: tStart - lag, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' });
      }
      if (tEnd !== Infinity) arAnim(item, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.92)' }], { duration: 150, delay: tEnd - lag, fill: 'forwards' });
    });
  }
  const felt = el('div', { class: 'arfelt' + (plan ? ' live' : '') }, centre, spotlight);

  // ---- your own cards, held in your illustrated first-person hands at the bottom edge ----
  // Before opening: hands grip the cards close. Once opened / thrown onto the table: cards push forward onto the felt and hands pull back.
  let hand = '';
  if (me) {
    const cwH = land ? Math.floor(Math.min([72, 72, 62, 54][row], arUsableHeight() * (c.dock ? 0.145 : 0.19), (W * (c.dock ? .32 : .42) - (k - 1) * 10) / k))
      : Math.floor(Math.min([106, 106, 88, 76][row], (W - 52 - (k - 1) * 10) / k * 0.9));
    const { wrap, lose, loseReal, at, flipping } = cardsOf(me, true);
    const safe = !!res && !res.tie && !loseReal && !held, up = arUp(me, row), myPts = roundPts(me.id);
    const myHolding = (!res && !up) || (flipping && at !== undefined && lag < at + AR_FLIP * 0.5);
    const stageWrap = el('div', { class: 'arhand-stage' + (myHolding ? ' holding' : ' tossed'), 'data-k': String(k) });
    const handsBack = el('div', { class: 'arhands-back', 'aria-hidden': 'true' });
    handsBack.innerHTML = arHandSvg('l', 'back', AR_CUFFS[0]) + arHandSvg('r', 'back', AR_CUFFS[0]);
    const handsFront = el('div', { class: 'arhands-front', 'aria-hidden': 'true' });
    handsFront.innerHTML = arHandSvg('l', 'front', AR_CUFFS[0]) + arHandSvg('r', 'front', AR_CUFFS[0]);
    stageWrap.append(handsBack, wrap, handsFront);
    const valSlot = el('div', { class: 'arhval' });
    extrasOf(me, stageWrap, valSlot);
    // flick your hands forward to throw your card onto the table when your turn arrives during reveal
    if (flipping && at !== undefined) {
      const flick = [
        { transform: 'translateY(0) scale(1)', opacity: 1 },
        { transform: 'translateY(-16px) scale(1.04)', opacity: 1, offset: .32 },
        { transform: 'translateY(26px) scale(.92)', opacity: .28 },
      ];
      arAnim(handsBack, flick, { duration: 560, delay: at - lag, easing: 'cubic-bezier(.2,.85,.3,1)', fill: 'forwards' });
      arAnim(handsFront, flick, { duration: 560, delay: at - lag, easing: 'cubic-bezier(.2,.85,.3,1)', fill: 'forwards' });
    }
    hand = el('div', { class: 'tile arhand me' + (lose ? ' lose' : '') + (safe ? ' safe' : '') + (myHolding ? ' peeking' : ' tossed'), style: `--cw:${cwH}px` },
      stageWrap,
      valSlot.childNodes.length ? valSlot : '',
      el('div', { class: 'arhfoot' },
        arFigure(me, .4, 24, lose ? 'sad' : safe ? 'happy' : ''),
        el('span', { class: 'tn' }, gmBadge(me), t('arYou')),
        myPts ? el('span', { class: 'arpts', title: t('tptsTip') }, '×' + myPts) : '',
        arRowPips(me, row),
        !res && !up ? el('span', { class: 'aronly' }, icon('eye', 12), t('arOnlyYou')) : statusOf(me, lose, loseReal),
        votesOf(me),
        isCurrent && !res && !up ? el('button', { class: 'ghost tflip', disabled: guessing, onclick: () => act('flipRow', { row, up: true }) }, t('flipUp')) : ''));
    hand.dataset.pid = me.id;
  }

  // compact collapsible "My 4 rows" card tray so you can check what you set up for upcoming rows anytime
  let myRowsStrip = '';
  if (me && myRowsOpen) {
    const rev = Object.fromEntries(revealedResults().map((r) => [r.row, r]));
    myRowsStrip = el('div', { class: 'armyrows', role: 'region', 'aria-label': t('arMyRows') },
      el('div', { class: 'armr-head' },
        el('span', { class: 'armr-title' }, t('arMyRows')),
        el('button', { type: 'button', class: 'armr-x', 'aria-label': t('tipClose'), title: t('tipClose'), onclick: () => { myRowsOpen = false; render(); } }, icon('x', 11))),
      el('div', { class: 'armr-grid' }, ...ROWS.map((n, r) => {
        const rr = rev[r], lost = !!rr && !rr.tie && rr.losers.includes(me.id);
        const cells = me.board.slice(arStart(r), arStart(r) + n);
        return el('div', { class: 'armr armr-' + (r + 1) + (r === row ? ' now' : '') + (lost ? ' lose' : rr ? ' safe' : '') },
          el('span', { class: 'armr-n' }, 'R' + (r + 1)),
          el('div', { class: 'armr-c' }, ...cells.map((cell, ci) => {
            if (!cell || cell.c === '?') return cardEl('?', {});
            const cn = cardEl(cell.c, { up: true, as: rr ? effOf(rr, me.id, ci) : null });
            if (!cell.up) cn.classList.add('peek');
            return cn;
          })));
      })));
  }

  const tools = el('div', { class: 'artools' },
    plan ? el('button', { type: 'button', class: 'ghost arskip', onclick: arSkipReveal }, t('atkSkip')) : '',
    me ? el('button', { type: 'button', class: 'ghost armybtn' + (myRowsOpen ? ' on' : ''), 'aria-pressed': String(myRowsOpen), onclick: () => { myRowsOpen = !myRowsOpen; render(); } }, t('arMyRows')) : '',
    el('button', { type: 'button', class: 'ghost arwhole', onclick: () => openWholeTable(active) }, t('arWhole')));
  const dock = c.dock;
  const arena = dock ? el('div', { class: 'arena land docked' + (others.length ? '' : ' solo') }, dock.bar, myRowsStrip, seatsEl,
    el('div', { class: 'ardock' }, dock.control || '', tools), felt, hand)
    : el('div', { class: 'arena' + (others.length ? '' : ' solo') + (land ? ' land' : '') }, tools, myRowsStrip, seatsEl, felt, hand);
  if (L.tiers > 1) arena.classList.add('double-row');
  const feltDesign = myFinish('table');
  if (feltDesign) arena.dataset.ccTable = feltDesign;
  return mountFigures(arena);
}

// Reattach the same canvases before the next animation frame can dispose
// the detached table. A fresh dynamic import can resolve after that frame.
let figureModule;
function mountFigures(container) {
  queueMicrotask(() => {
    if (container.isConnected && window.WebGL2RenderingContext) {
      figureModule ??= import('/avatars3d/battle.js').catch(() => { figureModule = null; });
      figureModule.then(m => m?.mount(container)).catch(() => {});
    }
  });
  return container;
}

// ---- inspect a single opponent seat (all 4 rows, respecting privacy and active reveal masking) ----
function arCellVisible(p, r, cell, mine) {
  if (!cell || cell.c === '?') return false;
  if (mine) return true;
  if (!cell.up) return false;
  const plan = arPlanFor(r);
  if (plan && plan.at[p.id] !== undefined && arLag() < plan.at[p.id] + AR_FLIP / 2) return false;
  return true;
}
function openSeatPeek(pid, active) {
  document.querySelector('.arseat-ov')?.remove();
  const p = active.find((x) => x.id === pid); if (!p) return;
  const back = document.activeElement;
  const rs = Object.fromEntries(revealedResults().map((r) => [r.row, r]));
  const mine = p.id === st.meId;
  const pts = roundPts(p.id);
  const close = () => { o.remove(); if (back && back.isConnected && back.focus) back.focus(); };
  const rows = ROWS.map((n, r) => {
    const rr = rs[r], lost = !!rr && !rr.tie && rr.losers.includes(p.id);
    const cells = p.board.slice(arStart(r), arStart(r) + n);
    return el('div', { class: 'arwr' + (lost ? ' lose' : rr ? ' safe' : '') },
      el('span', { class: 'arwn' }, String(r + 1)),
      el('div', { class: 'arwc' }, ...cells.map((cell, ci) => {
        if (!arCellVisible(p, r, cell, mine)) return cardEl('?', { owner: p.id });
        const cn = cardEl(cell.c, { owner: p.id, up: true, as: rr ? effOf(rr, p.id, ci) : null });
        if (!cell.up) cn.classList.add('peek');
        return cn;
      })),
      lost ? el('span', { class: 'arwp' }, '×' + rr.penalty) : rr ? el('span', { class: 'arwp ok' }, icon('tick', 11)) : el('span', { class: 'arwp' }));
  });
  const shut = el('button', { type: 'button', class: 'ghost arwclose', onclick: close }, t('tipClose'));
  const box = el('div', { class: 'arwbox arpeekbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': p.name },
    el('div', { class: 'arwhead' },
      el('div', { class: 'arwh',...crownTap(p) }, avatarEl(p.avatar, 30, '', p.acc, p.bd), el('b', {}, p.name), el('span', { class: 'arwt' + (pts ? ' bad' : '') }, pts ? '×' + pts : '0')),
      shut),
    el('div', { class: 'arwb' + (mine ? ' me' : '') }, ...rows));
  const o = el('div', { class: 'arov arseat-ov', onclick: (e) => { if (e.target === o) close(); } }, box);
  o.close = close;
  document.body.append(o);
  shut.focus();
}

// ---- everyone's whole board, rows 1-4: live-synced, opened rows face up, unflipped & future rows face down ----
function buildWholeTableBoards(active) {
  const rs = Object.fromEntries(revealedResults().map((r) => [r.row, r]));
  const ordered = [...active].sort((a, b) => (b.id === st.meId) - (a.id === st.meId));
  return ordered.map((p) => {
    const mine = p.id === st.meId;
    const pen = roundPts(p.id);
    const rows = ROWS.map((n, r) => {
      const res = rs[r], lost = !!res && !res.tie && res.losers.includes(p.id);
      const cells = p.board.slice(arStart(r), arStart(r) + n);
      return el('div', { class: 'arwr' + (lost ? ' lose' : res ? ' safe' : '') }, el('span', { class: 'arwn' }, String(r + 1)),
        el('div', { class: 'arwc' }, ...cells.map((cell, ci) => {
          if (!arCellVisible(p, r, cell, mine)) return cardEl('?', { owner: p.id });
          const cn = cardEl(cell.c, { owner: p.id, up: true, as: res ? effOf(res, p.id, ci) : null });
          if (!cell.up) cn.classList.add('peek');
          return cn;
        })),
        lost ? el('span', { class: 'arwp' }, '×' + res.penalty) : res ? el('span', { class: 'arwp ok' }, icon('tick', 11)) : el('span', { class: 'arwp' }));
    });
    return el('div', { class: 'arwb' + (mine ? ' me' : '') },
      el('div', { class: 'arwh',...crownTap(p) }, avatarEl(p.avatar, 22, '', p.acc, p.bd), el('span', { class: 'tn' }, gmBadge(p), p.name + (mine ? t('you') : '')), el('span', { class: 'arwt' + (pen ? ' bad' : '') }, pen ? '×' + pen : '0')),
      ...rows);
  });
}
function openWholeTable(active) {
  document.querySelector('.arov:not(.arseat-ov)')?.remove();
  const back = document.activeElement;
  const close = () => { o.remove(); if (back && back.isConnected && back.focus) back.focus(); };
  const shut = el('button', { type: 'button', class: 'ghost arwclose', onclick: close }, t('tipClose'));
  const grid = el('div', { class: 'arwgrid' }, ...buildWholeTableBoards(active));
  const box = el('div', { class: 'arwbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('arWhole') },
    el('div', { class: 'arwhead' }, el('b', {}, t('arWhole')), shut),
    el('p', { class: 'arwhint' }, t('arWholeHint')),
    grid);
  const o = el('div', { class: 'arov arwhole-ov', onclick: (e) => { if (e.target === o) close(); } }, box);
  o.close = close;   // the shared dialog handling (accessibility.js) traps Tab and closes on Escape through this
  document.body.append(o);
  shut.focus();
}
function syncWholeTable() {
  const o = document.querySelector('.arwhole-ov');
  if (!o || !st) return;
  const grid = o.querySelector('.arwgrid');
  if (grid) grid.replaceChildren(...buildWholeTableBoards(activePlayers()));
}

// ---- round-end "cards on the table" panorama inside finalPanel ----
function tablePanorama(active, results, legend) {
  const winners = new Set(st.winners || []);
  const ordered = [...active].sort((a, b) => (b.id === st.meId) - (a.id === st.meId));
  const seats = ordered.map((p) => {
    const mine = p.id === st.meId, isWin = winners.has(p.id);
    let pen = (st.latePen && st.latePen[p.id]) || 0;
    const rows = ROWS.map((n, r) => {
      const res = results[r], entry = res && res.entries.find((e) => e.id === p.id);
      const lose = !!res && !res.tie && res.losers.includes(p.id);
      if (lose) pen += res.penalty;
      const cls = !res || res.tie ? 'tie' : lose ? 'lose' : 'safe';
      return el('div', { class: 'arwr ' + cls },
        el('span', { class: 'arwn' }, String(r + 1)),
        el('div', { class: 'arwc' }, ...(entry ? (() => { const tr = tiersOf(r, entry.cards); return entry.cards.map((c, ci) => cardEl(c, { owner: p.id, up: true, as: entry.as ? entry.as[ci] : null, prime: lose ? '' : tr[ci] })); })() : [])),
        lose ? el('span', { class: 'arwp' }, '×' + res.penalty) : res && !res.tie ? el('span', { class: 'arwp ok' }, icon('tick', 11)) : el('span', { class: 'arwp' }));
    });
    return el('div', { class: 'arwb arpano-seat' + (mine ? ' me' : '') + (isWin ? ' win' : '') },
      el('div', { class: 'arwh' },
        isWin ? el('span', { class: 'arpano-crown', title: t('hallWin') }, '♛') : '',
        avatarEl(p.avatar, 24, isWin ? 'happy' : '', p.acc, p.bd),
        el('span', { class: 'tn' }, gmBadge(p), p.name + (mine ? t('you') : '')),
        el('span', { class: 'arwt' + (pen ? ' bad' : '') }, pen ? '×' + pen : '0')),
      ...rows);
  });
  return el('div', { class: 'arpano' },
    el('div', { class: 'sthead' }, el('div', {}, el('div', { class: 'kicker' }, t('allDone'))), legend),
    el('div', { class: 'arwgrid arpano-grid' }, ...seats));
}

// ---- table battle reactions: caller +Crowns / -1 pops ----
function arCallPops(res) {
  if (reduceFx() || !tableMode() || res.tie) return;
  const wp = res.wp || (st && st.predWp) || 3, pen = (st && st.predPen) || 1;
  const popOn = (pid, txt, cls, delay) => {
    const seat = document.querySelector(`.stage.armode .tile[data-pid="${pid}"]`);
    if (!seat) return;
    const r = seat.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return;
    const node = el('div', { class: 'arcallpop ' + cls, 'aria-hidden': 'true' }, txt);
    node.style.left = (r.left + r.width / 2) + 'px';
    node.style.top = (r.top + Math.min(24, r.height * 0.22)) + 'px';
    document.body.append(node);
    arAnim(node, [
      { transform: 'translate(-50%, 6px) scale(.6)', opacity: 0 },
      { transform: 'translate(-50%, -14px) scale(1.1)', opacity: 1, offset: .22 },
      { transform: 'translate(-50%, -26px) scale(1)', opacity: 1, offset: .72 },
      { transform: 'translate(-50%, -44px) scale(.95)', opacity: 0 },
    ], { duration: 1550, delay, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => node.remove(), 1650 + delay);
  };
  (res.hitIds || []).forEach((id, i) => popOn(id, `+${wp} C`, 'hit', i * 90));
  const missIds = res.picks ? Object.entries(res.picks).filter(([, tgt]) => tgt && tgt !== '-' && !res.losers.includes(tgt)).map(([id]) => id) : [];
  missIds.forEach((id, i) => popOn(id, `−${pen}`, 'miss', 120 + i * 70));
}

// ---- you lost: themed first-person impact anchored to your cards in your hands ----
function firstPersonHit(style = 'fist', targetTile = null, tier = 1) {
  SND.sample('self_hit', 'impact');   // the hit is on you: glass-crack punch (synthesised impact until the file has loaded)
  if (reduceFx()) return;
  const hand = targetTile || document.querySelector('.stage.armode .arhand');
  if (hand) {
    hand.classList.remove('hand-recoil');
    void hand.offsetWidth;
    hand.classList.add('hand-recoil');
    setTimeout(() => hand.classList.remove('hand-recoil'), 900);
  }
  const W = window.innerWidth, H = window.innerHeight;
  const cardBox = hand && hand.querySelector('.tcards');
  const rect = cardBox ? cardBox.getBoundingClientRect() : null;
  const cx = rect && rect.width ? rect.left + rect.width / 2 : W / 2;
  const cy = rect && rect.height ? Math.max(H * 0.35, Math.min(H * 0.9, rect.top + rect.height * 0.5)) : H * 0.78;
  const rnd = arSeeded(String(Date.now()) + ':' + style);

  let theme = 'shatter', svg = '';
  if (style === 'ice') {
    theme = 'ice';
    let paths = '';
    for (let i = 0; i < 12; i++) {
      let a = (i / 12) * Math.PI * 2 + rnd() * 0.25, x = cx, y = cy, d = `M${x.toFixed(0)},${y.toFixed(0)}`;
      const len = Math.max(W, H) * (0.35 + rnd() * 0.48);
      for (let s = 0; s < 5; s++) { a += (rnd() - 0.5) * 0.45; x += Math.cos(a) * len / 5; y += Math.sin(a) * len / 5; d += ` L${x.toFixed(0)},${y.toFixed(0)}`; }
      paths += `<path d="${d}"/>`;
    }
    svg = `<g class="fpc">${paths}</g><circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="30" class="fpdot"/>`;
  } else if (style === 'ninja' || style === 'eagle' || style === 'katana' || style === 'wolf' || style === 'cards' || style === 'swords') {
    theme = style === 'wolf' ? 'wolf' : (style === 'cards' || style === 'swords') ? 'gold' : 'slash';
    const offsets = tier >= 3 ? [-96, -48, 0, 48, 96] : tier === 2 ? [-82, -28, 28, 82] : [-68, 0, 68];
    const slashes = offsets.map((off, i) => {
      const x0 = cx - W * 0.42 + off * 0.5, y0 = cy - H * 0.34 + off;
      const x1 = cx + W * 0.42 + off * 0.5, y1 = cy + H * 0.26 + off;
      return `<path class="fpslash" style="animation-delay:${i * 65}ms" d="M${x0.toFixed(0)},${y0.toFixed(0)} Q${(cx + off * 0.6).toFixed(0)},${(cy + off * 0.4 - 24).toFixed(0)} ${x1.toFixed(0)},${y1.toFixed(0)}"/>`;
    }).join('');
    svg = `<g class="fpc">${slashes}</g>`;
  } else if (style === 'thunder') {
    theme = 'thunder';
    let bolts = '';
    for (let i = 0; i < 6 + (tier - 1) * 2; i++) {
      let a = -Math.PI * 0.85 + (i / (5 + (tier - 1) * 2)) * Math.PI * 1.4, x = cx, y = cy, d = `M${x.toFixed(0)},${y.toFixed(0)}`;
      const len = Math.max(W, H) * 0.55;
      for (let s = 0; s < 7; s++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * len / 7; y += Math.sin(a) * len / 7; d += ` L${x.toFixed(0)},${y.toFixed(0)}`; }
      bolts += `<path d="${d}"/>`;
    }
    svg = `<g class="fpc">${bolts}</g><circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="24" class="fpdot"/>`;
  } else if (style === 'ufo' || style === 'blackhole' || style === 'kraken') {
    theme = style === 'ufo' ? 'ufo' : style === 'kraken' ? 'kraken' : 'warp';
    svg = `<g class="fpc"><circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="54"/><circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="128"/><circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="220"/></g>`;
  } else if (style === 'shark') {
    theme = 'shark';
    const r = Math.min(W, H) * 0.24;
    svg = `<g class="fpc"><path d="M${(cx - r).toFixed(0)},${(cy - r * 0.55).toFixed(0)} Q${cx.toFixed(0)},${(cy - r * 1.1).toFixed(0)} ${(cx + r).toFixed(0)},${(cy - r * 0.55).toFixed(0)}"/><path d="M${(cx - r * 0.9).toFixed(0)},${(cy + r * 0.5).toFixed(0)} Q${cx.toFixed(0)},${(cy + r * 1.05).toFixed(0)} ${(cx + r * 0.9).toFixed(0)},${(cy + r * 0.5).toFixed(0)}"/></g>`;
  } else {
    theme = style === 'kitsune' ? 'foxfire' : (style === 'dragon' || style === 'comet' || style === 'meteors' || style === 'cannon') ? 'fire' : 'shatter';
    let paths = '';
    for (let i = 0; i < 9 + (tier - 1) * 3; i++) {
      let a = (i / (9 + (tier - 1) * 3)) * Math.PI * 2 + rnd() * 0.5, x = cx, y = cy, d = `M${x.toFixed(0)},${y.toFixed(0)}`;
      const len = Math.max(W, H) * (0.35 + rnd() * 0.5);
      for (let s = 0; s < 6; s++) { a += (rnd() - 0.5) * 0.6; x += Math.cos(a) * len / 6; y += Math.sin(a) * len / 6; d += ` L${x.toFixed(0)},${y.toFixed(0)}`; }
      paths += `<path d="${d}"/>`;
    }
    svg = `<g class="fpc">${paths}</g><circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${18 + (tier - 1) * 6}" class="fpdot"/>`;
  }
  const o = el('div', { class: 'fphit fp-' + theme + (tier >= 2 ? ' fp-t' + tier : ''), 'aria-hidden': 'true', style: `--fx:${(cx / W * 100).toFixed(1)}%;--fy:${(cy / H * 100).toFixed(1)}%` });
  o.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${svg}</svg>`;
  document.body.append(o);
  buzz(tier >= 3 ? [100, 40, 140, 40, 260] : tier === 2 ? [80, 40, 200] : [60, 40, 160]);
  setTimeout(() => o.remove(), 1700);
}
