require('./all-games-fixture');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { call } = require('./helpers');
const R = require('../lib/joker-bomb-rules');
const api = require('../api/joker-bomb');

// The room's clock, moved by hand.
const real = Date.now;
let now = Math.floor(real() / 1000) * 1000;
Date.now = () => now;
const id = () => crypto.randomUUID();
const post = async (seat, body) => {
  const r = await call(api, { requestId: id(), code: seat.code, pid: seat.pid, tok: seat.tok, ...body });
  return r;
};
const state = async (seat) => (await call(api, null, { code: seat.code, pid: seat.pid }, { 'x-tok': seat.tok })).j;

function rules() {
  // Fair tag check: a touch the holder saw up to 300 ms ago still counts, a far one never does.
  const m = R.create({ names: ['A', 'B', 'C', 'D'], bots: [false, false, false, false], seed: 5, start: 0 });
  R.advance(m, R.C.READY);
  assert.equal(m.phase, 'live');
  const j = m.jokers[0], h = j.holder, o = (h + 1) % 4;
  m.players.forEach((p, i) => { p.x = -6 + i * 4; p.z = -6; p.movedAt = m.simAt; p.trail = []; });
  let t = m.simAt;
  const at = (seat, x, z) => R.report(m, seat, { x, z, vx: 0, vz: 0 }, t);
  m.players[h].x = 0; m.players[h].z = 0;
  // The target runs through reach, then away, before the holder's claim arrives.
  m.players[o].x = 0.3; m.players[o].z = -2; m.players[o].movedAt = t;
  t += 100; at(o, 0.3, -1.4);
  t += 100; at(o, 0.3, -1.0);
  t += 100; at(o, 0.3, 0.2);
  t += 100; at(o, 3.0, 0.2);
  t += 100; at(o, 5.0, 0.2);
  R.advance(m, t);
  assert.equal(j.holder, h, 'running into each other never passes it');
  assert.ok(R.claimTag(m, h, o, t), 'a press seen within 300 ms counts');
  assert.equal(j.holder, o);
  assert.ok(!R.claimTag(m, o, h, t + 500), 'no tag straight back');
  // Standing together never swaps it back, even after the 2.5 s: the passer must move away first.
  m.players[h].x = m.players[o].x + 0.5; m.players[h].z = m.players[o].z; m.players[h].movedAt = t + 3000;
  m.players[o].movedAt = t + 3000; m.players[o].trail = [[t + 3000, m.players[o].x, m.players[o].z]];
  assert.ok(!R.claimTag(m, o, h, t + 3000), 'no swap back while still together');
  // Pass reaches 2.2 m and its slack, and never goes straight back. Only bots pass by getting close.
  {
    const q = R.create({ names: ['A', 'B', 'C', 'D'], bots: Array(4).fill(false), seed: 3, start: 0 }), at0 = R.C.READY + R.C.STEP;
    R.advance(q, at0);
    const jj = q.jokers[0], stand = (gap) => {
      Object.assign(jj, { holder: 0, from: -1, apart: true, passedAt: at0 - 1000, explodeAt: at0 + 9000 });
      q.players.forEach((p, i) => Object.assign(p, { x: i === 1 ? gap : i ? -9 : 0, z: -4, hop: null, trail: [] }));
    };
    for (const bot of [false, true]) {
      const b = R.create({ names: ['A', 'B', 'C', 'D'], bots: [bot, false, false, false], seed: 3, start: 0 });
      R.advance(b, at0);
      Object.assign(b.jokers[0], { holder: 0, from: -1, passedAt: at0 - 1000, explodeAt: at0 + 9000 });
      b.players.forEach((p, i) => Object.assign(p, { x: i < 2 ? i * 0.6 : -9, z: i < 2 ? -4 : i, hop: null, trail: [] }));
      R.advance(b, at0 + 500);
      assert.equal(b.jokers[0].holder === 0, !bot, bot ? 'a bot passes when it gets close' : 'a person standing against someone keeps it');
    }
    stand(2.4); assert.ok(R.claimTag(q, 0, 1, at0, at0) && jj.holder === 1, 'a press reaches 2.4 m');
    assert.ok(!R.claimTag(q, 1, 0, at0 + 1000, at0 + 1000), 'no press straight back');
    stand(2.6); assert.ok(!R.claimTag(q, 0, 1, at0, at0), 'too far for a press');
  }
  // A peel flies for as long as a pie, and trips nobody until it lands.
  {
    const q = R.create({ names: ['A', 'B', 'C', 'D'], bots: Array(4).fill(false), seed: 3, start: 0 });
    let at0 = R.C.READY + R.C.STEP; R.advance(q, at0);
    const out = q.players.findIndex((_, i) => q.jokers[0].holder !== i), i = q.players.findIndex((_, k) => k !== out && q.jokers[0].holder !== k), p = q.players[i];
    Object.assign(q.players[out], { alive: false, throwReady: at0 });
    assert.ok(R.throwAt(q, out, 'peel', p.x, p.z, at0));
    assert.deepEqual([R.publicView(q, at0).peels[0].land, R.publicView(q, at0).peels[0].by], [R.C.PIE_FLIGHT, out]);
    R.advance(q, at0 + R.C.PIE_FLIGHT - R.C.STEP); assert.ok(p.slipUntil <= at0, 'not while it is in the air');
    R.advance(q, at0 + R.C.PIE_FLIGHT); assert.ok(p.slipUntil > at0, 'once it lands');
  }
  // A claim far from anything the target did in the last 300 ms fails.
  const third = [0, 1, 2, 3].find((i) => i !== h && i !== o);
  assert.ok(!R.claimTag(m, o, third, t + 600), 'out of reach');
  // Reports cannot outrun the speed limit.
  t += 100;
  m.players[third].movedAt = t - 100;
  const before = { x: m.players[third].x, z: m.players[third].z };
  at(third, before.x + 20, before.z);
  const moved = Math.hypot(m.players[third].x - before.x, m.players[third].z - before.z);
  assert.ok(moved <= R.C.REPORT_SPEED * 0.1 + R.C.REPORT_SLACK + 1e-9, 'speed checked');
  // A claim after the fuse and its grace never passes the Joker.
  t = m.jokers[0].explodeAt + R.C.GRACE + 1;
  assert.ok(!R.claimTag(m, o, third, t), 'too late');
  const view = R.publicView(m, m.jokers[0].startAt + 1000);
  assert.ok(!('explodeAt' in view.jokers[0]) && [0.2, 0.6, 0.9].includes(view.jokers[0].heat), 'fuse time stays hidden');
  const k = m.jokers[0], burned = (share) => R.publicView(m, Math.ceil(k.startAt + (k.explodeAt - k.startAt) * share)).jokers[0].heat;
  assert.deepEqual([0, 0.44, 0.45, 0.79, 0.8, 1].map(burned), [0.2, 0.2, 0.6, 0.6, 0.9, 0.9], 'only three moods ever leave the room');
  // A jump that ends between two steps shows where it lands, never the trampoline it left.
  {
    const q = R.create({ names: Array(5).fill('A'), bots: Array(5).fill(false), seed: 3, start: 0 });
    R.advance(q, R.C.READY);
    const pad = R.arenaNamed('circus', 5).pads[0], at0 = q.simAt + 20, p = q.players[0];
    Object.assign(p, { x: pad.x, z: pad.z, movedAt: at0, padReady: 0 });
    q.jokers.forEach((j) => { j.explodeAt = at0 + 60000; });
    R.report(q, 0, { x: pad.x, z: pad.z, vx: 0, vz: 0 }, at0);
    for (const late of [-1, 0, 10, 60]) {
      const t = at0 + R.C.FLIGHT + late; R.advance(q, t);
      const v = R.publicView(q, t).players[0];
      assert.ok(late < 0 ? v.hop : !v.hop && v.x === pad.tx && v.z === pad.tz, 'lands at ' + late + ' ms: ' + v.x + ',' + v.z);
    }
  }
  // Curtains hide a runner but never stop one; the carousel's pole still does.
  const tent = R.create({ names: ['A', 'B', 'C'], bots: [false, false, false], seed: 5, start: 0, arena: 'circus' });
  R.advance(tent, R.C.READY);
  const c = R.arenaNamed('circus', 3).curtains[2], p = tent.players[0];
  p.x = c.x; p.z = c.z - 1; p.movedAt = tent.simAt;
  for (let i = 1, now = tent.simAt; i <= 10; i++) {
    now += 100; R.report(tent, 0, { x: c.x, z: c.z - 1 + i * 0.2, vx: 0, vz: 2 }, now);
    assert.ok(Math.abs(p.x - c.x) < 1e-9 && Math.abs(p.z - (c.z - 1 + i * 0.2)) < 1e-9, 'slips through a curtain');
  }
  p.x = 0; p.z = -1; R.report(tent, 0, { x: 0, z: -0.1, vx: 0, vz: 0 }, p.movedAt + 200);
  assert.ok(p.z < -0.5, 'stopped by the pole');
}

// Dodges, missed presses, points from the stands and the closing ring.
function extras() {
  const live = (arena = 'circus', n = 4) => {
    const m = R.create({ names: Array.from({ length: n }, (_, i) => 'P' + i), bots: Array(n).fill(false), seed: 3, start: 0, arena });
    const t = R.C.READY + R.C.STEP; R.advance(m, t);
    Object.assign(m.jokers[0], { holder: 0, from: -1, apart: true, passedAt: t - 1000, explodeAt: t + 9000 });
    m.players.forEach((p, i) => Object.assign(p, { x: i === 1 ? 1.5 : i ? -7 + i : 0, z: -4, hop: null, trail: [], movedAt: t }));
    return { m, t, j: m.jokers[0], last: (kind) => m.events.filter((e) => e.kind === kind).at(-1) };
  };
  {
    const { m, t, j, last } = live();
    assert.ok(!R.dodge(m, 0, 1, 0, t), 'not with the Joker');
    assert.ok(R.dodge(m, 1, 0, 2, t) && !R.dodge(m, 1, 0, 1, t + 2999), 'one dodge every three seconds');
    assert.ok(!R.claimTag(m, 0, 1, t + 100, t) && j.holder === 0, 'nobody can pass to a dodging runner');
    assert.ok(last('miss').a === 0 && last('miss').b === 1 && m.players[0].missUntil === t + 800, 'the holder stumbles, and we hear who dodged');
    assert.ok(!R.claimTag(m, 0, 1, t + 700, t + 700), 'no pass while stumbling');
    assert.ok(R.claimTag(m, 0, 1, t + 850, t + 850), 'then they can be caught again');
  }
  {
    // Standing in reach before the dodge does not count after it, however slow the holder's phone is.
    const { m, t, j } = live();
    m.players[1].trail = [[t - 100, 1.5, -4]];
    R.dodge(m, 1, 1, 0, t); m.players[1].x = 4.5;
    assert.ok(!R.claimTag(m, 0, 1, t + 500, t - 100) && j.holder === 0, 'nobody is caught where they stood before the dodge');
  }
  {
    const { m, t } = live(), p = m.players[1];
    const go = (at, x) => { R.report(m, 1, { x, z: -4, vx: 0, vz: 0 }, at); return p.x; };
    assert.ok(go(t + 100, 4.5) < 3, 'a runner cannot jump 3 m');
    p.x = 1.5; p.movedAt = t + 100; R.dodge(m, 1, 1, 0, t + 100);
    assert.ok(Math.abs(go(t + 200, 4.5) - 4.5) < 1e-9, 'but a dodge can');
    assert.ok(go(t + 300, 9) < 7.5, 'once');
  }
  {
    const { m, t, last } = live();
    assert.ok(!R.miss(m, 1, t) && R.miss(m, 0, t) && last('miss').b === -1, 'only a holder can miss');
    assert.ok(R.publicView(m, t).players[0].miss === 700 && R.publicView(m, t).duel === -1);
    m.jokers[0].passedAt = t + 1000; assert.ok(!R.miss(m, 0, t + 1100), 'not while still catching it');
  }
  for (const [late, points] of [[2900, 1], [3100, 0]]) {
    const { m, t, j, last } = live();
    Object.assign(m.players[3], { alive: false, throwReady: t, points: 0 });
    assert.ok(R.throwAt(m, 3, 'pie', 1.5, -4, t));
    R.advance(m, t + R.C.PIE_FLIGHT);
    j.passedAt = t; assert.ok(R.claimTag(m, 0, 1, t + R.C.PIE_FLIGHT + late, undefined));
    assert.equal(m.players[3].points, points, `a pie ${late} ms before the pass earns ${points}`);
    assert.equal(!!last('assist'), points === 1);
  }
  for (const [arena, to] of [['circus', 0.55]]) {
    const { m, t, j, last } = live(arena, 5);
    m.players[3].alive = m.players[4].alive = false; m.players.forEach((p) => { p.movedAt = t + 1e6; });
    j.explodeAt = t - R.C.GRACE; R.advance(m, t + R.C.STEP);
    assert.ok(last('duel') && m.edge === 13, 'two players left');
    m.jokers[0].explodeAt = t + 60000;
    const from = m.duelAt; m.players[1].x = 12.5; m.players[1].z = 0;
    R.advance(m, from + 1500); assert.equal(m.edge, 13, 'the wall waits first');
    R.advance(m, from + 5500); assert.ok(Math.abs(m.edge - 13 * (1 + to) / 2) < 1e-9, 'half way');
    R.advance(m, from + 20000); assert.ok(Math.abs(m.edge - 13 * to) < 1e-9 && Math.hypot(m.players[1].x, m.players[1].z) <= m.edge - R.C.BODY + 1e-9, 'it pushes runners in');
    if (arena === 'circus') { const p = m.players[2]; Object.assign(p, { x: 9.4, z: 0, padReady: 0, movedAt: from + 19900 }); R.report(m, 2, { x: 9.4, z: 0 }, from + 20000); assert.ok(!p.hop, 'trampolines outside it are shut'); }
    m.jokers[0].explodeAt = from + 20000; R.advance(m, from + 20000 + R.C.GRACE + R.C.ROUND_END + 200);
    assert.ok(m.round === 2 && m.edge === 13 && m.duelAt === 0, 'and opens again for the next round');
  }
}

// A match is 1, 3 or 5 rounds, and ends once nobody can be caught.
function lengths() {
  const names = ['A', 'B', 'C', 'D'], bots = Array(4).fill(true), ends = new Set();
  assert.equal(R.publicView(R.create({ names, bots, seed: 1, start: 0 }), 0).rounds, 3, 'three rounds unless asked');
  for (const rounds of [0, 2, 4, 7, '3']) assert.throws(() => R.create({ names, bots, seed: 1, start: 0, rounds }));
  for (const rounds of R.LENGTHS) for (let seed = 1; seed <= 16; seed++) {
    const m = R.create({ names, bots, seed, start: 0, rounds }), need = (rounds + 1) / 2;
    for (let t = 0; m.phase !== 'finished' && t < 2e6;) R.advance(m, t += R.C.STEP);
    const most = Math.max(...m.players.map((p) => p.wins));
    assert.ok(m.phase === 'finished' && m.round <= rounds && (most === need || m.round === rounds), rounds + ' rounds, ended after ' + m.round + ' with ' + most);
    ends.add(rounds + ':' + m.round);
  }
  assert.ok(ends.has('1:1') && ends.has('3:2') && ends.has('3:3'), 'some matches end early: ' + [...ends]);
}

// One surprise a round from the second on, never the same one twice in a match.
function surprises() {
  const seen = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const m = R.create({ names: Array(4).fill('P'), bots: Array(4).fill(true), seed, start: 0, rounds: 5 }), had = [];
    for (let t = 0; m.phase !== 'finished' && t < 2e6;) { t += R.C.STEP; const was = m.round; R.advance(m, t); if (m.round !== was) { had.push(m.twist); assert.equal(m.deadline - t, R.C.READY + R.C.TWIST_READ, 'time to read the card'); } if (m.round === 1) assert.equal(m.twist, '', 'the first round is plain'); }
    assert.equal(new Set(had).size, had.length, 'no surprise comes twice: ' + had); assert.equal(had.length, m.round - 1);
    had.forEach((k) => { assert.ok(R.TWISTS.includes(k)); seen.add(k); });
  }
  assert.equal(seen.size, R.TWISTS.length, 'every surprise turns up');
  const live = (twist, n = 6) => {
    const m = R.create({ names: Array(n).fill('P'), bots: Array(n).fill(false), seed: 9, start: 0 }), t = R.C.READY + R.C.STEP;
    m.twist = twist; R.advance(m, t); m.players.forEach((p) => { p.movedAt = t; p.x = p.z = 0; p.trail = []; }); return { m, t };
  };
  assert.ok(!R.TWISTS.includes('extra'));
  for (const j of live('quick').m.jokers) assert.ok(j.explodeAt - j.startAt >= 6000 && j.explodeAt - j.startAt <= 9000, 'a quick fuse');
  for (const [twist, far, ms] of [['', 7.4, 1000], ['turbo', 9.05, 1000], ['tracks', 7.1, 500], ['ice', 10.37, 1000]]) {
    const { m, t } = live(twist); R.report(m, 1, { x: 0, z: -12, vx: 0, vz: -9 }, t + ms);
    assert.ok(Math.abs(Math.hypot(m.players[1].x, m.players[1].z) - far) < 1e-9, 'how far a phone may report: ' + m.players[1].z);
    assert.ok(Math.abs(m.players[1].vz + ({ turbo: 6.875, ice: 7.975 }[twist] || 5.5)) < 1e-9);
  }
  {
    const { m, t } = live('ice'), p = m.players[1]; p.remote = false; p.z = -6; p.ix = 1;
    R.advance(m, t + 50); assert.ok(p.vx > 0 && p.vx < 1, 'slow to start');
    R.advance(m, t + 1000); const x = p.x; p.ix = 0; R.advance(m, t + 2500); assert.ok(p.x - x > 2.3 && p.x - x < 4.5, 'and slides on: ' + (p.x - x));
    p.x = 12.4; p.z = 0; p.vx = 5; p.vz = 0; R.advance(m, t + 2550); assert.ok(p.vx < -2 && p.x <= 12.56, 'and bounces off the wall: ' + p.vx);
  }
  {
    const { m, t } = live('rain'), p = m.players[1]; p.remote = false; p.z = -6; p.hitBy = 4; p.hitAt = t;
    R.advance(m, t + 2000); assert.ok(m.pies.length >= 8 && m.pies.every((q) => q.by === -1 && Math.hypot(q.x, q.z) <= 12.56), 'pies from the roof');
    const drop = (at) => { m.rainAt = at + 9999; m.pies = [{ x: p.x, z: p.z, at: t, land: at, by: -1 }]; R.advance(m, at); };
    p.missUntil = p.piedUntil = 0; p.safeUntil = t + 2100; drop(t + 2050); assert.ok(!p.missUntil && !p.piedUntil, 'a dodge rolls clear of a pie');
    p.safeUntil = 0; drop(t + 2100); assert.ok(p.piedUntil > t && p.missUntil === t + 2800 && p.hitBy === 4, 'a pie trips a runner and takes nobody\'s point');
    drop(t + 2900); assert.equal(p.missUntil, t + 2800, 'nobody is tripped again at once'); drop(t + 3800); assert.equal(p.missUntil, t + 4500);
    assert.equal(R.publicView(m, t + 3800).twist, 'rain');
    m.events = [{ seq: 1, t, kind: 'pass', a: 0, b: 1, x: 0, z: 0 }]; for (let k = 0; k < 30; k++) m.events.push({ seq: k + 2, t: t + k * 100, kind: 'splat', a: -1, b: -1, x: 0, z: 0 });
    assert.equal(R.publicView(m, t + 3000).events[0].kind, 'pass', 'splats never push out a pass');
  }
  {
    const { m, t } = live('tracks'), p = m.players[1], from = m.deadline; p.remote = false; p.x = -5; p.z = 7;
    R.advance(m, t + 1000); assert.ok(Math.abs(p.x - 1) < 0.01 && p.z === 7, 'a track carries whoever stands on it 6 m a second: ' + p.x);
    assert.deepEqual(R.carried(m, 0, 0, t), [0, 0], 'only there');
    let on = 0;
    for (let x = -12.5; x <= 12.5; x += 0.25) for (let z = -12.5; z <= 12.5; z += 0.25) { const [a, b] = R.carried(m, x, z, t); assert.ok(!a || !b, 'no two tracks cross: ' + x + ', ' + z); if (a || b) on++; }
    assert.ok(on > 1500, 'tracks cover part of the ring: ' + on);
    p.x = 9.5; p.z = 0; R.advance(m, t + 1100); assert.ok(!p.hop && !m.events.some((e) => e.kind === 'jump'), 'no trampolines on a track round');
    assert.deepEqual([0, 1, 2, 3].map((k) => R.trackWay(m, k, from)), [1, 1, 1, 1]);
    assert.deepEqual([0, 1, 2, 3].map((k) => R.trackWay(m, k, from + 4100)), [1, 1, -1, -1], 'they turn round one after another');
  }
}

// Three or four players share a smaller ring, and a full stand throws slowly.
function sizes() {
  const match = (n, arena) => R.create({ names: Array.from({ length: n }, (_, i) => 'P' + i), bots: Array(n).fill(false), seed: 5, start: 0, arena });
  const far = (m, seat) => { const p = m.players[seat]; p.x = 0; p.z = 0; p.movedAt = -5000; R.report(m, seat, { x: 0, z: 2, vx: 0, vz: 0 }, 0); for (let t = 100; t <= 3000; t += 100) R.report(m, seat, { x: 0, z: 40, vx: 0, vz: 0 }, t); return Math.hypot(p.x, p.z); };
  for (const arena of R.ARENAS) {
    for (const [n, edge, start] of [[3, 9.3, 6], [4, 9.3, 6], [5, 12.55, 8], [10, 12.55, 8]]) {
      const m = match(n, arena);
      for (const p of m.players) assert.ok(Math.abs(Math.hypot(p.x, p.z) - start) < 1e-9, `${n} players start ${start} m out`);
      assert.ok(Math.abs(far(m, 0) - edge) < 1e-9, `${n} players are held inside ${edge} m`);
    }
  }
  const small = R.arenaNamed('circus', 4);
  for (const p of small.pads) assert.ok(Math.hypot(p.x, p.z) + R.C.PAD_RADIUS < small.ring - R.C.BODY && Math.hypot(p.x - p.tx, p.z - p.tz) > small.ring, 'trampolines still cross the small ring');
  const m = match(10, 'circus'), waits = [];
  R.advance(m, R.C.READY);
  for (let i = 0; i < 8; i++) {
    m.players[i].alive = false; m.players[i].throwReady = 0;
    assert.ok(R.throwAt(m, i, 'pie', 0, 30, m.simAt), 'out players throw');
    assert.ok(Math.abs(m.pies.at(-1).z - 12.55) < 1e-9, 'throws land inside the ring');
    waits.push(m.players[i].throwReady - m.simAt);
  }
  assert.deepEqual(waits, [3500, 4250, 5000, 5750, 6500, 7250, 8000, 8750], 'each extra player out makes the stands wait longer');
}

async function room() {
  const host = (await call(api, { action: 'create', name: 'Jeremy', requestId: id() })).j;
  const me = { code: host.code, pid: host.meId, tok: host.tok };
  const guest = (await call(api, { action: 'join', name: 'Ana', code: host.code, requestId: id() })).j;
  const you = { code: host.code, pid: guest.meId, tok: guest.tok };
  for (let i = 0; i < 4; i++) assert.equal((await post(me, { action: 'addBot', match: 0 })).s, 200);
  assert.equal((await post(me, { action: 'settings', match: 0, arena: 'circus' })).s, 200);
  assert.equal((await state(me)).settings.rounds, 3, 'three rounds to begin with');
  assert.equal((await post(you, { action: 'settings', match: 0, rounds: 5 })).s, 403, 'only the host picks the rounds');
  for (const rounds of [0, 2, '5', null]) assert.equal((await post(me, { action: 'settings', match: 0, rounds })).s, 400);
  assert.equal((await post(me, { action: 'settings', match: 0, rounds: 5 })).s, 200);
  assert.deepEqual((await state(me)).settings, { arena: 'circus', rounds: 5 }, 'and the arena stays');
  assert.equal((await post(you, { action: 'start', match: 0 })).s, 403, 'only the host starts');
  assert.equal((await post(me, { action: 'start', match: 0 })).s, 200);
  let s = await state(me);
  assert.equal(s.phase, 'playing'); assert.equal(s.bomb.arena, 'circus'); assert.equal(s.bomb.rounds, 5); assert.equal(s.bomb.winAt, 3); assert.equal(s.bomb.players.length, 6);
  // Both phones report every 100 ms while the bots play, until the match ends.
  const seats = [me, you].map((p) => ({ ...p, seat: s.bomb.ids.indexOf(p.pid) }));
  let reports = 0, refused = 0, passes = 0, pressed = 0, bumped = 0, dodged = 0, stumbled = 0, rounds = new Set();
  for (let k = 0; k < 6000 && s.phase === 'playing'; k++) {
    now += 100;
    for (const p of seats) {
      const me2 = s.bomb.players[p.seat];
      const ang = k / 20 + p.seat;
      const body = { action: 'move', match: s.match, x: me2.x + Math.cos(ang) * 0.4, z: me2.z + Math.sin(ang) * 0.4, vx: Math.cos(ang) * 4, vz: Math.sin(ang) * 4 };
      const holder = s.bomb.jokers.find((j) => j.holder === p.seat);
      if (holder) {
        const gap = (o) => Math.hypot(o.x - me2.x, o.z - me2.z);
        // Chase the nearest runner who can take it, and press Pass in reach. Every third time, only bump.
        const near = s.bomb.players.map((o, i) => i).filter((i) => i !== p.seat && i !== holder.from && s.bomb.players[i].alive && !s.bomb.jokers.some((j) => j.holder === i)).sort((a, b) => gap(s.bomb.players[a]) - gap(s.bomb.players[b]))[0];
        if (near !== undefined) {
          const o = s.bomb.players[near], d = gap(o) || 1;
          Object.assign(body, { x: me2.x + (o.x - me2.x) / d * 0.5, z: me2.z + (o.z - me2.z) / d * 0.5, vx: (o.x - me2.x) / d * 5, vz: (o.z - me2.z) / d * 5 });
          if (d < 2.2) { body.tag = s.bomb.ids[near]; if (k % 3) body.press = true; }
        }
      }
      // Dodge a holder who comes close, and now and then press Pass with nobody there.
      const near = s.bomb.jokers.some((j) => j.holder !== p.seat && Math.hypot(s.bomb.players[j.holder].x - me2.x, s.bomb.players[j.holder].z - me2.z) < 2.5);
      if (me2.alive && !holder && near && me2.dodge === 0) body.dodge = true;
      if (holder && !body.tag && k % 11 === 0) body.miss = true;
      if (!me2.alive && me2.cool === 0) Object.assign(body, { toss: 'pie', tx: 0, tz: 0 });
      const r = await post(p, body);
      if (r.s !== 200) refused++;
      else {
        s = r.j; reports++;
        const gave = body.tag && s.bomb.jokers.some((j) => j.holder === s.bomb.ids.indexOf(body.tag) && j.from === p.seat);
        if (body.dodge && s.bomb.players[p.seat].safe > 0) dodged++;
        if (body.miss && s.bomb.players[p.seat].miss > 0) stumbled++;
        if (gave && body.press) pressed++;
        if (body.tag && !body.press) { bumped++; assert.ok(!gave, 'bumping without a press never passes it'); }
      }
    }
    rounds.add(s.bomb.round);
    passes = Math.max(passes, s.bomb.events.filter((e) => e.kind === 'pass').length);
  }
  assert.equal(refused, 0, 'a moving phone never sees an error');
  assert.equal(s.phase, 'finished', 'the match ends');
  assert.ok(pressed > 0 && bumped > 0, 'the Pass button passes it in a room, and nothing else does');
  assert.ok(dodged > 0 && stumbled > 0, 'phones dodge and stumble');
  assert.ok(s.bomb.standings.length === 6 && rounds.size >= 3, 'standings after at least three rounds');
  assert.ok(s.bomb.events.some((e) => e.kind === 'finished'));
  // Late reports after the end are ignored without an error, and the host can play again.
  assert.equal((await post(you, { action: 'move', match: s.match, x: 0, z: 0 })).s, 200);
  assert.equal((await post(me, { action: 'start', match: s.match })).s, 200);
  s = await state(me);
  assert.equal(s.bomb.phase, 'ready'); assert.equal(s.bomb.round, 1);
  // Someone who leaves keeps running as a bot.
  assert.equal((await post(you, { action: 'leave' })).s, 200);
  now += 200; s = await state(me);
  assert.ok(s.players.find((p) => p.id === you.pid).departed);
  console.log(`Joker Bomb room passed: ${reports} reports from two phones, ${rounds.size} rounds, ${pressed} Pass presses, ${dodged} dodges, fair tags, missed presses, points from the stands, a closing ring, surprise rounds, speed checks, hidden fuses and a rematch`);
}

// A slow phone draws older replies, so its presses are checked against the moment it was looking at.
function slowPhones() {
  const set = () => {
    const m = R.create({ names: ['A', 'B', 'C', 'D'], bots: [false, false, false, false], seed: 5, start: 0 });
    R.advance(m, R.C.READY);
    const h = m.jokers[0].holder, o = (h + 1) % 4, t0 = m.simAt;
    m.players.forEach((p, i) => { p.x = -6 + i * 4; p.z = -6; p.trail = []; p.movedAt = t0; });
    Object.assign(m.players[h], { x: 0, z: 0 });
    // The target stands beside the holder until 50 ms after t0, then runs off.
    Object.assign(m.players[o], { x: 1, z: 0 });
    R.advance(m, t0 + 50);
    Object.assign(m.jokers[0], { holder: h, from: -1, passedAt: 0 });
    m.players[o].x = 6;
    return { m, h, o, t0 };
  };
  const claim = (late, seen) => { const { m, h, o, t0 } = set(); R.advance(m, t0 + late); return R.claimTag(m, h, o, t0 + late, seen === undefined ? undefined : t0 + seen); };
  assert.ok(claim(300), 'a quick phone keeps the 300 ms window');
  assert.ok(!claim(600), 'older presses need the moment the phone saw');
  assert.ok(claim(600, 50), 'a slow phone is checked against what it saw');
  assert.ok(claim(600, 75), 'the spot still standing at that moment counts');
  assert.ok(!claim(600, 300), 'but not spots the target had already left');
  assert.ok(!claim(1000, 50), 'never further back than 800 ms');
  assert.ok(!claim(600, 5000) && !claim(600, NaN) && !claim(600, -Infinity), 'odd times fall back to 300 ms');
}

rules();
extras();
lengths();surprises();
sizes();
slowPhones();
room().then(() => { Date.now = real; }).catch((e) => { console.error(e); process.exit(1); });
