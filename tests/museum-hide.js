require('./all-games-fixture');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { call } = require('./helpers');
const R = require('../lib/museum-hide-rules');
const api = require('../api/museum-hide');

// The room's clock, moved by hand.
const real = Date.now;
let now = Math.floor(real() / 1000) * 1000;
Date.now = () => now;
const id = () => crypto.randomUUID();
const post = (seat, body) => call(api, { requestId: id(), code: seat.code, pid: seat.pid, tok: seat.tok, ...body });
const state = async (seat) => (await call(api, null, { code: seat.code, pid: seat.pid }, { 'x-tok': seat.tok })).j;

function fresh(seed = 5) {
  const m = R.create({ names: ['A', 'B', 'C', 'D'], bots: [false, false, false, false], seed, start: 0 });
  return { m, thieves: m.players.filter((p) => p.role === 'thief'), guards: m.players.filter((p) => p.role === 'guard') };
}
// What a guard's phone is told, and what it never is.
function secrets() {
  const { m, thieves, guards } = fresh();
  const [t1, t2] = thieves, [g] = guards, guard = g.seat;
  const near = m.props.find((o) => R.areaOf(R.museumNamed('plain'), o.x, o.z) === 0);
  t1.x = near.x + (near.x < -10 ? 1 : -1); t1.z = near.z;
  assert.ok(R.disguise(m, t1.seat, 1000));
  let view = R.publicView(m, 1000, guard);
  assert.equal(view.props.length, 0, 'guards see no exhibits while thieves hide');
  assert.ok(thieves.every((p) => view.players[p.seat].hidden && view.players[p.seat].x === undefined));
  m.players.forEach((p) => { p.movedAt = R.C.HIDE; });
  R.advance(m, R.C.HIDE);
  const t = m.simAt;
  // Guards in the hallway facing away: both thieves are out of sight, and the two look alike.
  guards.forEach((p) => { p.x = 12; p.z = 7.5; p.fx = 1; p.fz = 0; });
  t2.x = -12; t2.z = 7;
  view = R.publicView(m, t, guard);
  assert.deepEqual(Object.keys(view.players[t1.seat]).sort(), Object.keys(view.players[t2.seat]).sort(), 'disguised and out of sight look the same');
  assert.ok(view.players[t1.seat].hidden && view.players[t2.seat].hidden);
  assert.equal(view.props.length, m.props.length, 'the disguised thief is one more exhibit');
  assert.ok(view.props.every((o) => !('seat' in o)), 'no exhibit says who it is');
  assert.ok(view.props.every((o, i, a) => i === 0 || a[i - 1].id < o.id), 'the order gives nothing away');
  assert.ok(view.events.every((e) => !['hide', 'drop', 'stock'].includes(e.kind)), 'no news of anyone hiding');
  assert.ok(!JSON.stringify(view).includes('rng'));
  const own = R.publicView(m, t, t2.seat);
  assert.equal(own.props.find((o) => o.seat === t1.seat).id, t1.prop, 'thieves know their friends');
  // The torch shows a thief in the open to the whole guard team.
  g.x = -9; g.fx = -1;
  assert.ok(R.publicView(m, t, guards[1].seat).players[t2.seat].x !== undefined, 'seen in a torch');
  // A stranger to the match gets the guard's view.
  assert.ok(R.publicView(m, t, -1).props.every((o) => !('seat' in o)));
}
function fairness() {
  const { m, thieves, guards } = fresh(9);
  const [p, other] = thieves, [g] = guards;
  m.players.forEach((q) => { q.movedAt = R.C.HIDE; });
  R.advance(m, R.C.HIDE);
  let t = m.simAt;
  const put = (q, x, z) => { q.x = x; q.z = z; q.movedAt = t; q.trail = [[t, x, z]]; };
  m.props = [];
  put(other, 12, -3); put(guards[1], 12, 8); put(g, -12, 7); put(p, -10.8, 7);
  // The thief gets out of reach before the catch arrives.
  for (let k = 0; k < 4; k++) { t += 50; R.report(m, p.seat, { x: p.x + 0.35, z: 7 }, t); }
  assert.ok(Math.hypot(p.x - g.x, p.z - g.z) > 2);
  assert.ok(R.claimCatch(m, g.seat, p.seat, t), 'a catch seen within 300 ms counts');
  assert.equal(p.role, 'guard');
  assert.ok(!R.claimCatch(m, g.seat, other.seat, t), 'never from across the museum');
  // A phone cannot outrun the speed limit or walk through a wall.
  put(other, 12, 3);
  t += 100; R.report(m, other.seat, { x: 12, z: -20 }, t);
  assert.ok(3 - other.z <= R.C.REPORT_SPEED * 0.1 + R.C.REPORT_SLACK + 1e-9, 'speed checked');
  put(other, 12.5, 4); t += 400; R.report(m, other.seat, { x: 12.5, z: 7 }, t);
  assert.ok(other.z < 5, 'walls are solid');
  put(other, 10, 4); t += 500; R.report(m, other.seat, { x: 11.5, z: 6.2 }, t);
  assert.ok(other.z > 6, 'the door is open, even between two reports');
  // A touch that lands just after the thief steps out still counts.
  m.props = [{ id: 7, kind: 1, x: 14, z: 0, yaw: 0, seat: -1 }]; put(other, 12.9, 0);
  assert.ok(R.disguise(m, other.seat, t));
  const fake = other.prop; put(guards[1], 11.4, 0);
  assert.ok(R.reveal(m, other.seat, t + 50));
  assert.ok(R.touch(m, guards[1].seat, fake, t + 300), 'late touch on a thief who just stepped out');
  assert.equal(other.role, 'guard');
  assert.ok(!R.touch(m, guards[1].seat, 7, t + 400), 'one touch at a time');
}
async function room() {
  const host = (await call(api, { action: 'create', name: 'Jeremy', requestId: id() })).j;
  const me = { code: host.code, pid: host.meId, tok: host.tok };
  const guest = (await call(api, { action: 'join', name: 'Ana', code: host.code, requestId: id() })).j;
  const you = { code: host.code, pid: guest.meId, tok: guest.tok };
  assert.equal((await post(me, { action: 'start', match: 0 })).s, 409, 'two players are not enough');
  for (let i = 0; i < 3; i++) assert.equal((await post(me, { action: 'addBot', match: 0 })).s, 200);
  assert.equal((await state(me)).settings.museum, 'museum', 'rooms start in the real museum');
  assert.equal((await post(me, { action: 'settings', match: 0, museum: 'attic' })).s, 400);
  assert.equal((await post(me, { action: 'settings', match: 0, museum: 'museum' })).s, 200);
  assert.equal((await post(you, { action: 'start', match: 0 })).s, 403, 'only the host starts');
  assert.equal((await post(me, { action: 'start', match: 0 })).s, 200);
  let s = await state(me);
  assert.equal(s.phase, 'playing'); assert.equal(s.hunt.museum, 'museum');
  assert.equal(s.hunt.players.length, 6, 'a bot joins to make the teams even');
  assert.equal(s.hunt.players.filter((p) => p.team === 0).length, 3);
  const seats = [me, you].map((p) => ({ ...p, seat: s.hunt.ids.indexOf(p.pid) }));
  assert.notEqual(s.hunt.players[seats[0].seat].team, s.hunt.players[seats[1].seat].team, 'two people land on opposite teams');
  const views = [s, await state(you)];
  let reports = 0, refused = 0, leaks = 0; const halves = new Set(), kinds = new Set();
  for (let k = 0; k < 6000 && views[0].phase === 'playing'; k++) {
    now += 100;
    for (let i = 0; i < 2; i++) {
      const p = seats[i], h = views[i].hunt, own = h.players[p.seat], ang = k / 25 + i;
      const body = { action: 'move', match: 1, x: own.x + Math.cos(ang) * 0.4, z: own.z + Math.sin(ang) * 0.4, vx: Math.cos(ang) * 4, vz: Math.sin(ang) * 4, fx: Math.cos(ang), fz: Math.sin(ang) };
      if (own.role === 'thief' && k % 30 === 0) body.act = own.prop ? 'drop' : 'hide';
      if (own.role === 'guard' && h.phase === 'live') {
        const o = h.props.find((q) => Math.hypot(q.x - own.x, q.z - own.z) < 1.6);
        if (o && k % 50 === 0) body.touch = o.id;
      }
      const r = await post(p, body);
      if (r.s !== 200) refused++; else { views[i] = r.j; reports++; }
      const now2 = views[i].hunt;
      if (now2.players[p.seat].role === 'guard' && now2.phase !== 'halfEnd' && now2.phase !== 'finished' && (now2.props.some((o) => 'seat' in o) || now2.players.some((q) => 'prop' in q))) leaks++;
      halves.add(now2.half); for (const e of now2.events) kinds.add(e.kind);
    }
  }
  assert.equal(refused, 0, 'a moving phone never sees an error');
  assert.equal(leaks, 0, 'no reply to a guard names a hidden thief');
  assert.equal(views[0].phase, 'finished');
  assert.ok(halves.has(1) && halves.has(2) && kinds.has('steal') && kinds.has('catch') && kinds.has('finished'), [...kinds].join());
  assert.equal(views[0].hunt.standings.length, 6);
  assert.equal((await post(you, { action: 'move', match: 1, x: 0, z: 0 })).s, 200, 'late reports are ignored');
  assert.equal((await post(me, { action: 'start', match: 1 })).s, 200);
  s = await state(me);
  assert.equal(s.hunt.phase, 'hide'); assert.equal(s.hunt.half, 1); assert.deepEqual(s.hunt.score, [0, 0]);
  // Someone who leaves plays on as a bot.
  assert.equal((await post(you, { action: 'leave' })).s, 200);
  now += 200; s = await state(me);
  assert.ok(s.players.find((p) => p.id === you.pid).departed);
  console.log(`Museum Hide and Seek room passed: ${reports} reports from two phones, both halves, even teams, no leaks to guards, fair catches, speed and wall checks, and a rematch`);
}
secrets(); fairness();
room().then(() => { Date.now = real; }).catch((e) => { console.error(e); process.exit(1); });
