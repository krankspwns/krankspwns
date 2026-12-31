// Loopback checks for web-rooms.cjs with the unchanged api/ handlers.
// Run with: env -i "$(command -v node)" prototypes/shared-unity/web-rooms-test.cjs
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const path = require('node:path');

function host(args = []) {
  const child = spawn(process.execPath, [path.join(__dirname, 'web-rooms.cjs'), ...args], { env: { BOT_FAST: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  return new Promise((resolve, reject) => {
    let text = '';
    child.stdout.on('data', (d) => {
      text += d; const m = /WEB_ROOMS (\S+)/.exec(text);
      if (m) resolve({ url: m[1], stop: () => child.kill() });
    });
    child.on('exit', (code) => reject(Error('host exited ' + code)));
  });
}
async function post(base, game, body) {
  const r = await fetch(base + '/api/' + game, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId: randomUUID(), ...body }) });
  return { status: r.status, data: await r.json() };
}
async function state(base, game, seat) {
  const r = await fetch(base + '/api/' + game + '?code=' + seat.code + '&pid=' + seat.pid, { headers: { 'x-tok': seat.tok } });
  return { status: r.status, data: await r.json() };
}
const seatOf = (d) => ({ code: d.code, pid: d.meId, tok: d.tok });
const ok = (r) => { assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data; };

async function closedByDefault() {
  const h = await host();
  try {
    for (const game of ['hot-joker', 'bridge']) {
      const r = await post(h.url, game, { action: 'create', name: 'Ann' });
      assert.equal(r.status, 403, game + ' must stay owner-only without the fixture');
    }
    const crown = await post(h.url, 'game', { action: 'create', name: 'Ann' });
    assert.notEqual(crown.status, 403, 'Crown Clash rooms remain public');
    const missing = await fetch(h.url + '/api/vault');
    assert.equal(missing.status, 404, 'Only the four migrated rooms are mounted');
  } finally { h.stop(); }
}

async function lastLaugh(base) {
  const a = ok(await post(base, 'hot-joker', { action: 'create', name: 'Ann' }));
  const sa = seatOf(a);
  const b = ok(await post(base, 'hot-joker', { action: 'join', name: 'Bo', code: a.code }));
  const sb = seatOf(b);
  let s = ok(await post(base, 'hot-joker', { action: 'addBot', ...sa, match: a.match }));
  assert.equal(s.players.length, 3);
  const bobTry = await post(base, 'hot-joker', { action: 'settings', ...sb, match: s.match, turnSeconds: 20 });
  assert.equal(bobTry.status, 403, 'Only the host changes settings');
  s = ok(await post(base, 'hot-joker', { action: 'settings', ...sa, match: s.match, turnSeconds: 20 }));
  s = ok(await post(base, 'hot-joker', { action: 'start', ...sa, match: s.match }));
  assert.equal(s.phase, 'playing');
  const seats = { [sa.pid]: sa, [sb.pid]: sb };
  let replayed = false, rejoined = false;
  for (let guard = 0; guard < 400 && s.phase === 'playing'; guard++) {
    const view = ok(await state(base, 'hot-joker', sa));
    const viewB = ok(await state(base, 'hot-joker', sb));
    // Each seat sees only its own hand until it is out.
    for (const v of [view, viewB]) {
      if (!v.reveal) assert.ok(!JSON.stringify(v).includes('"hands"'), 'No other hand is exposed');
      if (v.reveal) assert.equal(v.me.hand.length, 0, 'Only a finished player can watch');
    }
    s = view;
    if (s.phase !== 'playing') break;
    const taker = seats[s.taker];
    if (!taker) { await new Promise((r) => setTimeout(r, 20)); continue; }
    const body = { action: 'take', ...taker, match: s.match, turn: s.turn, index: 0, requestId: randomUUID() };
    const first = ok(await post(base, 'hot-joker', body));
    if (!replayed) {
      // A lost reply is retried with the same request id. It must not draw twice.
      const again = ok(await post(base, 'hot-joker', body));
      assert.equal(again.turn, first.turn, 'Replay of the same request is idempotent');
      replayed = true;
    }
    if (!rejoined && taker === sb) {
      // Bo loses the stored token and comes back with the rejoin code.
      const back = ok(await post(base, 'hot-joker', { action: 'join', name: 'Bo', code: a.code, recoveryCode: first.recoveryCode }));
      assert.equal(back.meId, sb.pid);
      const old = await state(base, 'hot-joker', sb);
      assert.equal(old.status, 401, 'The replaced token no longer works');
      Object.assign(sb, seatOf(back));
      rejoined = true;
    }
  }
  assert.equal(s.phase, 'finished', 'Game reached the end');
  assert.ok(s.loser, 'Someone held the Joker');
  assert.ok(replayed && rejoined);
  return s;
}

async function bridge(base) {
  const a = ok(await post(base, 'bridge', { action: 'create', name: 'Ann' }));
  const sa = seatOf(a);
  let s = a;
  for (let i = 0; i < 3; i++) s = ok(await post(base, 'bridge', { action: 'addBot', ...sa, match: s.match }));
  s = ok(await post(base, 'bridge', { action: 'settings', ...sa, match: s.match, deals: 2 }));
  s = ok(await post(base, 'bridge', { action: 'start', ...sa, match: s.match }));
  let plays = 0, calls = 0;
  for (let guard = 0; guard < 2000 && s.phase !== 'finished'; guard++) {
    s = ok(await state(base, 'bridge', sa));
    const d = s.deal;
    assert.ok(!('hands' in (d || {})), 'Only the private hand is sent');
    if (s.phase === 'reveal' && !(d?.collectUntil > s.now)) { s = ok(await post(base, 'bridge', { action: 'next', ...sa, match: s.match, board: s.board, dealStep: s.dealStep })); continue; }
    const step = { ...sa, match: s.match, board: s.board, dealStep: s.dealStep };
    if (d?.legalCalls) { s = ok(await post(base, 'bridge', { action: 'call', ...step, call: calls % 2 === 0 && d.legalCalls.bids.length ? d.legalCalls.bids[0] : 'P' })); calls++; continue; }
    if (d?.callable) { s = ok(await post(base, 'bridge', { action: 'callCard', ...step, card: 'SA' })); continue; }
    if (d?.legal?.length) { s = ok(await post(base, 'bridge', { action: 'play', ...step, card: d.legal[0] })); plays++; continue; }
    await new Promise((r) => setTimeout(r, 60));
  }
  assert.equal(s.phase, 'finished', 'Two deals completed');
  assert.ok(calls > 0 && plays > 0);
  return { calls, plays, scores: s.scores };
}

(async () => {
  await closedByDefault();
  console.log('Private titles stay owner-only without the local fixture');
  const h = await host(['--owner-fixture']);
  try {
    const ll = await lastLaugh(h.url);
    console.log('Last Laugh room finished after ' + ll.turn + ' draws with replay and rejoin checks');
    const br = await bridge(h.url);
    console.log('Hidden Alliance room finished two deals with ' + br.calls + ' calls and ' + br.plays + ' plays');
  } finally { h.stop(); }
})().catch((e) => { console.error(e); process.exit(1); });
