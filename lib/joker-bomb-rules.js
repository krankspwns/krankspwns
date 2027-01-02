// Joker Bomb, the new Last Laugh: a ticking Joker is passed on by touch in a
// 3D arena, and whoever holds it when it goes off is out. Last player
// standing wins the round, best of five.
//
// prototypes/last-laugh/Native/BombRules.cs is the Unity practice copy. Both
// step the world in 50 ms slices with the same mulberry32 numbers and literal
// constants (no trigonometry), so a bot-only match plays out identically.
// prototypes/last-laugh/bomb-parity.cjs checks that.
//
// Fair tagging on slow connections:
// - Each phone moves its own runner at once and reports where it is. The room
//   checks speed, the ring and the posts, and moves anyone who falls silent
//   no further.
// - A holder's phone reports the touch it saw. The room accepts it if the
//   target was within reach at any point in the last 300 ms, or since the
//   moment that phone was looking at when its connection is slower (800 ms at
//   most). A touch is not lost to lag, but nobody can be tagged from far away.
// - A fuse counts only 250 ms after it ends, so a touch sent just in time still
//   passes the Joker.
const C = {
  STEP: 50, RUN: 5.0, HOLDER_RUN: 5.5, BOT_PACE: 0.9, PIE_SLOW: 0.55, SLIP_RUN: 6.0,
  BODY: 0.45, TAG: 1.25, REACH: 2.2, TAG_SLACK: 0.35, SPAWN_RING: 8, APART: 0.3,
  REWIND: 300, MAX_REWIND: 800, NO_TAG_BACK: 2500, CATCH_FREEZE: 400,
  FUSE_MIN: 8000, FUSE_MAX: 13000, GRACE: 250,
  READY: 3000, ROUND_END: 4000, ROUNDS: 3,
  FLIGHT: 1100, PAD_COOL: 800, PAD_RADIUS: 1.0,
  PIE_FLIGHT: 700, PIED: 1500, PEEL_LIFE: 9000, SLIP: 900, THROW_COOL: 3500, THROW_MORE: 750, MAX_PEELS: 6,
  PIE_RADIUS: 1.4, PEEL_RADIUS: 0.7,
  // Three or four players get a ring three quarters the size, so the chase stays close.
  SMALL_SEATS: 4, SMALL_SCALE: 0.75,
  SPIN_COS: 0.9995500337489875, SPIN_SIN: 0.02999550020249566,
  // A dodge: a quick roll that Pass cannot catch. BOT_DODGE is a bot's chance each step with a holder close.
  DODGE: 300, DODGE_RUN: 10, DODGE_SAFE: 450, DODGE_COOL: 3000, BOT_DODGE: 0.06, BOT_SCARE: 3,
  // Pressing Pass with nobody in reach: a stumble. A hit from the stands this soon before a pass earns a point.
  MISS: 700, MISS_SLOW: 0.4, ASSIST: 3000,
  // With two players left the wall waits, then closes in to this share of the ring.
  CLOSE_WAIT: 1500, CLOSE_TIME: 8000, CLOSE_CIRCUS: 0.55, CLOSE_RING: 0.7,
  // Surprises, one a round from the second on. A quick fuse, a faster pace, how much speed ice keeps each
  // step, how far bots see in the dark (squared), and how often and how long pies fall from the roof.
  TWIST_READ: 2000, QUICK_MIN: 6000, QUICK_MAX: 9000, TURBO: 1.25, ICE_RUN: 1.45, ICE_KEEP: 0.92, ICE_BOUNCE: 0.5, DARK_SIGHT: 16, RAIN_GAP: 100, RAIN_SMALL: 200, RAIN_FALL: 1200,
  // A runner a roof pie has tripped gets this long on their feet before the next one can.
  RAIN_REST: 1000,
  // Speed tracks: how fast they carry you, where they lie, and how often each turns round, one after another.
  TRACK: 6, TRACK_OUT: 7, TRACK_MID: 1.9, TRACK_LONG: 7.3, TRACK_HALF: 1.1, TRACK_TURN: 8000, TRACK_STAGGER: 2000,
  // A phone may report up to this speed, plus a little slack for jitter.
  REPORT_SPEED: 6.6, REPORT_SLACK: 0.8, STALE: 2000,
};
const COS = [1, 0.80901699437494745, 0.30901699437494745, -0.30901699437494745, -0.80901699437494745, -1, -0.80901699437494745, -0.30901699437494745, 0.30901699437494745, 0.80901699437494745];
const SIN = [0, 0.58778525229247314, 0.95105651629515353, 0.95105651629515353, 0.58778525229247314, 0, -0.58778525229247314, -0.95105651629515353, -0.95105651629515353, -0.58778525229247314];
const spawn = (slot, count, ring = C.SPAWN_RING) => { const k = Math.floor(slot * 10 / count); return [COS[k] * ring, SIN[k] * ring]; };
const TWISTS = ['dark', 'quick', 'turbo', 'ice', 'rain', 'tracks'];
const jokersFor = (alive) => Math.max(0, Math.min(alive >= 6 ? 2 : 1, alive - 1));

function next(m) {
  let a = (m.rng = (m.rng + 0x6D2B79F5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (m, n) => Math.floor(next(m) * n);

function plain() {
  return { id: 'ring', name: 'Test ring', ring: 13, spawn: C.SPAWN_RING, carousel: false, carouselRadius: 3.2, pads: [], curtains: [],
    posts: [[4.6, 4.6, 0.9], [-4.6, 4.6, 0.9], [-4.6, -4.6, 0.9], [4.6, -4.6, 0.9]].map(([x, z, r]) => ({ x, z, r })) };
}
function circus() {
  const a = { id: 'circus', name: 'Circus', ring: 13, spawn: C.SPAWN_RING, carousel: true, carouselRadius: 3.2,
    pads: [[9.5, 0, -7, 0], [-9.5, 0, 7, 0], [0, 9.5, 0, -7], [0, -9.5, 0, 7]].map(([x, z, tx, tz]) => ({ x, z, tx, tz })),
    curtains: [[4.330127018922193, 2.5, -0.5, 0.86602540378443865], [-4.330127018922193, 2.5, -0.5, -0.86602540378443865], [0, -5, 1, 0]].map(([x, z, dx, dz]) => ({ x, z, dx, dz })) };
  // Runners slip straight through the curtains, which only hide them from view.
  a.posts = [{ x: 0, z: 0, r: 0.35 }];
  return a;
}
// Everything moves in with the wall. Pillars, pads and curtains keep their own size.
function arenaNamed(id, seats) {
  const a = id === 'circus' ? circus() : plain(), k = C.SMALL_SCALE;
  if (seats > C.SMALL_SEATS) return a;
  a.ring *= k; a.spawn *= k; a.carouselRadius *= k;
  for (const o of [...a.posts, ...a.pads, ...a.curtains]) { o.x *= k; o.z *= k; }
  for (const p of a.pads) { p.tx *= k; p.tz *= k; }
  return a;
}
// Where the wall is now: a.edge moves in once two players are left.
const arenaOf = (m) => { const a = arenaNamed(m.arena, m.players.length); a.edge = m.edge > 0 ? m.edge : a.ring; return a; };

// How many rounds a match may have. Most wins takes it, so it ends once more than half are won.
const LENGTHS = [1, 3, 5];
const winAt = (m) => (m.rounds + 1) / 2;
// A match is plain data so the room can store it between requests.
function create({ names, bots, seed, start, arena = 'ring', rounds = C.ROUNDS }) {
  if (names.length < 3 || names.length > 10) throw Error('Joker Bomb seats 3 to 10 players.');
  if (!LENGTHS.includes(rounds)) throw Error('A match is 1, 3 or 5 rounds.');
  const m = { arena, rounds, rng: seed | 0, phase: 'ready', round: 1, seq: 0, deadline: 0, simAt: start, winner: -1,
    jokers: [], peels: [], pies: [], events: [],
    players: names.map((name, i) => ({ seat: i, name, bot: !!bots[i], remote: !bots[i], alive: true, x: 0, z: 0, vx: 0, vz: 0, ix: 0, iz: 0,
      wins: 0, points: 0, piedUntil: 0, slipUntil: 0, padReady: 0, throwReady: 0, wanderUntil: 0, movedAt: start,
      slipX: 0, slipZ: 0, wx: 0, wz: 0, hop: null, trail: [],
      dodgeUntil: 0, safeUntil: 0, dodgeReady: 0, dodgeX: 0, dodgeZ: 0, spare: 0, missUntil: 0, hitBy: -1, hitAt: 0, hitPeel: false, assists: 0 })) };
  beginRound(m, start);
  return m;
}
const alive = (m) => m.players.filter((p) => p.alive).length;
const jokerOf = (m, seat) => m.jokers.findIndex((j) => j.holder === seat);
const airborne = (p, t) => !!p.hop && t < p.hop.end;
// The player who passed it on must move away before it can come back.
const blocks = (j, seat, t) => seat === j.from && (t < j.passedAt + C.NO_TAG_BACK || j.apart === false);
function note(m, t, kind, a = -1, b = -1, x = 0, z = 0) {
  m.events.push({ seq: ++m.seq, t, kind, a, b, x, z });
  if (m.events.length > 60) m.events.shift();
}
function beginRound(m, t) {
  const arena = arenaOf(m);
  // The first round is plain. Each one after it has a surprise this match has not had yet.
  m.twist = ''; if (m.round === 1) m.twists = [];
  else { const left = TWISTS.filter((k) => !(m.twists || []).includes(k)); m.twist = left[int(m, left.length)]; m.twists = [...(m.twists || []), m.twist]; }
  m.phase = 'ready'; m.deadline = t + C.READY + (m.twist ? C.TWIST_READ : 0); m.rainAt = m.deadline + 1000;
  m.jokers = []; m.peels = []; m.pies = []; m.duelAt = 0; m.edge = arena.ring;
  m.players.forEach((p, i) => {
    [p.x, p.z] = spawn(i, m.players.length, arena.spawn);
    p.alive = true; p.vx = p.vz = 0; p.hop = null; p.piedUntil = p.slipUntil = 0; p.padReady = 0; p.wanderUntil = 0;
    p.throwReady = t; p.trail = []; p.movedAt = t;
    p.dodgeUntil = p.safeUntil = p.dodgeReady = p.missUntil = 0; p.spare = 0; p.hitBy = -1;
  });
  note(m, t, 'round', m.round);
}
function arm(m, t) {
  const free = [];
  m.players.forEach((p, i) => { if (p.alive && jokerOf(m, i) < 0) free.push(i); });
  while (m.jokers.length < jokersFor(alive(m)) && free.length > 0) {
    const pick = free[int(m, free.length)]; free.splice(free.indexOf(pick), 1);
    const min = m.twist === 'quick' ? C.QUICK_MIN : C.FUSE_MIN, max = m.twist === 'quick' ? C.QUICK_MAX : C.FUSE_MAX;
    const fuse = min + int(m, max - min + 1);
    m.jokers.push({ holder: pick, from: -1, startAt: t, explodeAt: t + fuse, passedAt: t - C.CATCH_FREEZE });
    note(m, t, 'joker', pick);
  }
}
// How much faster than usual everyone runs this round.
const haste = (m) => (m.twist === 'turbo' ? C.TURBO : m.twist === 'ice' ? C.ICE_RUN : 1);
function pace(m, p, seat, t) {
  let v = jokerOf(m, seat) >= 0 ? C.HOLDER_RUN : C.RUN;
  v *= haste(m);
  if (p.bot) v *= C.BOT_PACE;
  if (t < p.piedUntil) v *= C.PIE_SLOW;
  if (t < p.missUntil) v *= C.MISS_SLOW;
  return v;
}
// Run at this pace. On ice the old speed fades into the new one.
function stride(m, p, dx, dz, v) {
  if (m.twist !== 'ice') { p.vx = dx * v; p.vz = dz * v; return; }
  const l = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
  if (l > v) { p.vx = p.vx / l * v; p.vz = p.vz / l * v; }
  p.vx = p.vx * C.ICE_KEEP + dx * v * (1 - C.ICE_KEEP); p.vz = p.vz * C.ICE_KEEP + dz * v * (1 - C.ICE_KEEP);
}
// On ice you bounce off the wall.
function graze(arena, p) {
  const r = Math.sqrt(p.x * p.x + p.z * p.z);
  if (r < arena.edge - C.BODY - 1e-6) return;
  const out = (p.vx * p.x + p.vz * p.z) / r;
  if (out > 0) { p.vx -= p.x / r * out * (1 + C.ICE_BOUNCE); p.vz -= p.z / r * out * (1 + C.ICE_BOUNCE); }
}
// Four speed tracks round the middle, each ending short of the next, so none cross: a side for each and the way it first runs.
const TRACKS = [[0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0], [-1, 0, 0, 1]];
// Which way track k runs now, 1 or -1.
const trackWay = (m, k, t) => (Math.floor((t - m.deadline + k * C.TRACK_STAGGER) / C.TRACK_TURN) % 2 === 0 ? 1 : -1);
// How fast the tracks carry someone who stands here.
function carried(m, x, z, t) {
  const k = m.players.length > C.SMALL_SEATS ? 1 : C.SMALL_SCALE;
  let bx = 0, bz = 0;
  TRACKS.forEach(([ox, oz, dx, dz], i) => {
    const rx = x - ox * C.TRACK_OUT * k, rz = z - oz * C.TRACK_OUT * k;
    if (Math.abs(rx * dx + rz * dz - C.TRACK_MID * k) > C.TRACK_LONG * k || Math.abs(rx * dz - rz * dx) > C.TRACK_HALF * k) return;
    const v = C.TRACK * trackWay(m, i, t); bx += dx * v; bz += dz * v;
  });
  return [bx, bz];
}
// A runner without the Joker rolls aside. Nobody can pass to them until it is over.
function dodge(m, seat, dx, dz, t) {
  const p = m.players[seat];
  if (m.phase !== 'live' || !p.alive || jokerOf(m, seat) >= 0 || airborne(p, t) || t < p.slipUntil || t < (p.dodgeReady || 0)) return false;
  let l = Math.sqrt(dx * dx + dz * dz);
  if (!(l > 1e-6)) { dx = 1; dz = 0; l = 1; }
  p.dodgeX = dx / l; p.dodgeZ = dz / l;
  p.dodgeUntil = t + C.DODGE; p.safeUntil = t + C.DODGE_SAFE; p.dodgeReady = t + C.DODGE_COOL; p.spare = C.DODGE_RUN * C.DODGE / 1000;
  note(m, t, 'dodge', seat, -1, p.x, p.z);
  return true;
}
// Pass was pressed with nobody to take it: the holder stumbles. Names whoever dodged it, if anyone did.
function miss(m, seat, t) {
  const p = m.players[seat], j = m.jokers[jokerOf(m, seat)];
  if (m.phase !== 'live' || !j || !p.alive || airborne(p, t) || t < j.passedAt + C.CATCH_FREEZE || t < (p.missUntil || 0)) return false;
  let by = -1, near = (C.REACH + C.TAG_SLACK) * (C.REACH + C.TAG_SLACK);
  m.players.forEach((o, i) => {
    if (i === seat || !o.alive || !(t < o.safeUntil)) return;
    const dx = o.x - p.x, dz = o.z - p.z, d = dx * dx + dz * dz;
    if (d < near) { near = d; by = i; }
  });
  p.missUntil = t + C.MISS; note(m, t, 'miss', seat, by);
  return true;
}
// The wall stands still for a moment, then closes in on the last two.
function closing(m, arena, t) {
  if (!m.duelAt) return arena.ring;
  const u = Math.max(0, Math.min(1, (t - m.duelAt - C.CLOSE_WAIT) / C.CLOSE_TIME)), to = arena.id === 'circus' ? C.CLOSE_CIRCUS : C.CLOSE_RING;
  return arena.ring * (1 - (1 - to) * u);
}
// Each extra player in the stands makes everyone there wait longer between throws.
const throwWait = (m) => C.THROW_COOL + C.THROW_MORE * Math.max(0, m.players.length - alive(m) - 1);
function throwAt(m, seat, kind, x, z, t) {
  const p = m.players[seat];
  if (m.phase !== 'live' || p.alive || t < p.throwReady || !(kind === 'pie' || kind === 'peel')) return false;
  const r = Math.sqrt(x * x + z * z), edge = arenaOf(m).edge - C.BODY;
  if (r > edge) { x = x / r * edge; z = z / r * edge; }
  p.throwReady = t + throwWait(m);
  if (kind === 'pie') { m.pies.push({ x, z, at: t, land: t + C.PIE_FLIGHT, by: seat }); note(m, t, 'pie', seat, -1, x, z); }
  else {
    if (m.peels.length >= C.MAX_PEELS) m.peels.shift();
    m.peels.push({ x, z, land: t + C.PIE_FLIGHT, until: t + C.PIE_FLIGHT + C.PEEL_LIFE, by: seat }); note(m, t, 'peel', seat, -1, x, z);
  }
  return true;
}
function advance(m, now) {
  let guard = 0;
  while (m.simAt + C.STEP <= now && guard++ < 2400) tick(m, (m.simAt += C.STEP));
  if (m.simAt + C.STEP <= now) m.simAt = now - (now % C.STEP);
}
function tick(m, t) {
  if (m.phase === 'finished') return;
  const arena = arenaOf(m);
  if (m.phase === 'roundEnd') {
    if (t >= m.deadline) {
      if (m.round >= m.rounds || m.players.some((p) => p.wins >= winAt(m))) finish(m, t);
      else { m.round++; beginRound(m, t); }
    }
    return;
  }
  if (m.phase === 'ready') {
    move(m, arena, t, false);
    if (t >= m.deadline) { m.phase = 'live'; arm(m, t); note(m, t, 'go'); }
    return;
  }
  m.edge = arena.edge = closing(m, arena, t);
  move(m, arena, t, true);
  hazards(m, t);
  passes(m, t);
  explosions(m, t);
  if (m.phase === 'live') stands(m, t);
  if (m.phase === 'live' && m.twist === 'rain') rain(m, t);
}
function trail(p, t) {
  p.trail.push([t, p.x, p.z]);
  while (p.trail.length > 0 && p.trail[0][0] < t - C.MAX_REWIND - C.STEP) p.trail.shift();
}
function move(m, arena, t, live) {
  m.players.forEach((p, i) => {
    if (!p.alive) return;
    if (p.hop) {
      if (t >= p.hop.end) { p.x = p.hop.tx; p.z = p.hop.tz; p.padReady = t + C.PAD_COOL; p.hop = null; note(m, t, 'land', i, -1, p.x, p.z); }
      else return;
    }
    if (p.remote) {
      // A phone that has gone quiet keeps its runner where it last was.
      if (t - p.movedAt > C.STALE) p.vx = p.vz = 0;
      if (m.duelAt) clamp(arena, p);
      trail(p, t); return;
    }
    let dx = p.ix, dz = p.iz;
    if (p.bot && live) [dx, dz] = aim(m, arena, i, t);
    else if (p.bot) dx = dz = 0;
    if (t < p.slipUntil) { dx = p.slipX; dz = p.slipZ; p.vx = dx * C.SLIP_RUN; p.vz = dz * C.SLIP_RUN; }
    else if (t < p.dodgeUntil) { p.vx = p.dodgeX * C.DODGE_RUN; p.vz = p.dodgeZ * C.DODGE_RUN; }
    else stride(m, p, dx, dz, pace(m, p, i, t));
    p.x += p.vx * C.STEP / 1000; p.z += p.vz * C.STEP / 1000;
    if (live && m.twist === 'tracks') { const [bx, bz] = carried(m, p.x, p.z, t); p.x += bx * C.STEP / 1000; p.z += bz * C.STEP / 1000; }
    settle(arena, p);
    if (m.twist === 'ice') graze(arena, p);
    if (live) bounce(m, arena, p, i, t);
    trail(p, t);
  });
}
function settle(arena, p) {
  if (arena.carousel && p.x * p.x + p.z * p.z < arena.carouselRadius * arena.carouselRadius) {
    const x = p.x * C.SPIN_COS - p.z * C.SPIN_SIN, z = p.x * C.SPIN_SIN + p.z * C.SPIN_COS;
    p.x = x; p.z = z;
  }
  clamp(arena, p);
}
function clamp(arena, p) {
  for (const o of arena.posts) {
    let ox = p.x - o.x, oz = p.z - o.z, d = Math.sqrt(ox * ox + oz * oz);
    const min = o.r + C.BODY;
    if (d < min) {
      if (d < 1e-9) { ox = 1; oz = 0; d = 1; }
      p.x = o.x + ox / d * min; p.z = o.z + oz / d * min;
    }
  }
  const r = Math.sqrt(p.x * p.x + p.z * p.z), edge = arena.edge - C.BODY;
  if (r > edge) { p.x = p.x / r * edge; p.z = p.z / r * edge; }
}
function bounce(m, arena, p, seat, t) {
  // The speed tracks take the trampolines' place.
  if (p.hop || t < p.padReady || m.twist === 'tracks') return false;
  for (const pad of arena.pads) {
    // The closing wall covers a trampoline as it reaches it.
    if (Math.sqrt(pad.x * pad.x + pad.z * pad.z) + C.PAD_RADIUS > arena.edge) continue;
    const dx = p.x - pad.x, dz = p.z - pad.z;
    if (dx * dx + dz * dz < C.PAD_RADIUS * C.PAD_RADIUS) {
      p.hop = { fx: p.x, fz: p.z, tx: pad.tx, tz: pad.tz, start: t, end: t + C.FLIGHT };
      note(m, t, 'jump', seat, -1, pad.x, pad.z);
      return true;
    }
  }
  return false;
}
function aim(m, arena, seat, t) {
  const me = m.players[seat], mine = jokerOf(m, seat);
  let dx = 0, dz = 0;
  if (mine >= 0) {
    const j = m.jokers[mine];
    let best = -1, near = 1e9;
    m.players.forEach((o, i) => {
      if (i === seat || !o.alive || jokerOf(m, i) >= 0 || airborne(o, t)) return;
      if (blocks(j, i, t)) return;
      const ox = o.x - me.x, oz = o.z - me.z, d = ox * ox + oz * oz;
      if (d < near) { near = d; best = i; }
    });
    if (best >= 0) { const o = m.players[best]; dx = o.x + o.vx * 0.3 - me.x; dz = o.z + o.vz * 0.3 - me.z; }
  } else {
    const sight = m.twist === 'dark' ? C.DARK_SIGHT : 81;
    let scare = C.BOT_SCARE * C.BOT_SCARE, scared = false;
    m.players.forEach((o, i) => {
      if (jokerOf(m, i) < 0 || !o.alive) return;
      const ox = me.x - o.x, oz = me.z - o.z, d = ox * ox + oz * oz;
      if (d < sight && d > 1e-6) { dx += ox / d * 4; dz += oz / d * 4; }
      if (d < scare && !blocks(m.jokers[jokerOf(m, i)], seat, t)) { scare = d; scared = true; }
    });
    if (t >= me.wanderUntil) {
      let rx = next(m) * 2 - 1, rz = next(m) * 2 - 1, l = Math.sqrt(rx * rx + rz * rz);
      if (l < 0.1) { rx = 1; rz = 0; l = 1; }
      me.wx = rx / l; me.wz = rz / l; me.wanderUntil = t + 800 + int(m, 900);
    }
    dx += me.wx * 0.35; dz += me.wz * 0.35;
    const r = Math.sqrt(me.x * me.x + me.z * me.z), soft = arena.edge - 2.5;
    if (r > soft) { dx -= me.x / r * (r - soft) * 0.6; dz -= me.z / r * (r - soft) * 0.6; }
    if (scared && t >= me.dodgeReady && next(m) < C.BOT_DODGE) dodge(m, seat, dx, dz, t);
  }
  let len = Math.sqrt(dx * dx + dz * dz);
  if (len < 1e-6) return [0, 0];
  if (m.twist !== 'ice') return [dx / len, dz / len];
  // On ice, steer against the slide as well.
  dx = dx / len * C.RUN * C.ICE_RUN - me.vx * 0.7; dz = dz / len * C.RUN * C.ICE_RUN - me.vz * 0.7; len = Math.sqrt(dx * dx + dz * dz);
  return len < 1e-6 ? [0, 0] : [dx / len, dz / len];
}
function hazards(m, t) {
  for (let k = 0; k < m.pies.length; k++) {
    const pie = m.pies[k];
    if (pie.land > t) continue;
    m.pies.splice(k--, 1);
    note(m, t, 'splat', pie.by, -1, pie.x, pie.z);
    m.players.forEach((p, i) => {
      // A roof pie trips whoever it hits, but a dodge rolls clear of it.
      if (!p.alive || airborne(p, t) || (pie.by < 0 && t < p.safeUntil)) return;
      const dx = p.x - pie.x, dz = p.z - pie.z;
      if (dx * dx + dz * dz < C.PIE_RADIUS * C.PIE_RADIUS) { p.piedUntil = t + C.PIED; if (pie.by >= 0) hit(p, pie.by, t, false); else if (t >= p.missUntil + C.RAIN_REST) p.missUntil = t + C.MISS; note(m, t, 'pied', i, pie.by); }
    });
  }
  m.peels = m.peels.filter((p) => p.until > t);
  m.players.forEach((p, i) => {
    if (!p.alive || airborne(p, t) || t < p.slipUntil) return;
    for (let k = 0; k < m.peels.length; k++) {
      if (m.peels[k].land > t) continue;
      const dx = p.x - m.peels[k].x, dz = p.z - m.peels[k].z;
      if (dx * dx + dz * dz >= C.PEEL_RADIUS * C.PEEL_RADIUS) continue;
      let vx = p.vx, vz = p.vz, l = Math.sqrt(vx * vx + vz * vz);
      if (l < 1e-6) { vx = dx; vz = dz; l = Math.sqrt(vx * vx + vz * vz); }
      if (l < 1e-6) { vx = 1; vz = 0; l = 1; }
      p.slipX = vx / l; p.slipZ = vz / l; p.slipUntil = t + C.SLIP;
      hit(p, m.peels[k].by, t, true); note(m, t, 'slip', i, m.peels[k].by); m.peels.splice(k, 1);
      break;
    }
  });
}
function hit(p, by, t, peel) { p.hitBy = by; p.hitAt = t; p.hitPeel = peel; }
function passes(m, t) {
  for (const j of m.jokers) {
    if (j.apart === false && j.from >= 0) {
      const a = m.players[j.holder], b = m.players[j.from], ax = a.x - b.x, az = a.z - b.z, far = C.REACH + C.APART;
      if (!b.alive || ax * ax + az * az > far * far) j.apart = true;
    }
  }
  for (const j of m.jokers) {
    if (t >= j.explodeAt || t < j.passedAt + C.CATCH_FREEZE) continue;
    const h = m.players[j.holder];
    // People press Pass. Only bots pass by getting close.
    if (!h.bot || airborne(h, t) || t < h.missUntil) continue;
    let best = -1, near = C.TAG * C.TAG, dodged = false;
    m.players.forEach((o, i) => {
      if (i === j.holder || !o.alive || jokerOf(m, i) >= 0 || airborne(o, t)) return;
      if (blocks(j, i, t)) return;
      const dx = o.x - h.x, dz = o.z - h.z, d = dx * dx + dz * dz;
      if (t < o.safeUntil) { if (d < C.TAG * C.TAG) dodged = true; }
      else if (d < near) { near = d; best = i; }
    });
    if (best >= 0) pass(m, j, best, t);
    else if (dodged) miss(m, j.holder, t);
  }
}
function pass(m, j, to, t) {
  note(m, t, 'pass', j.holder, to);
  j.from = j.holder; j.holder = to; j.passedAt = t; j.apart = false;
  // A pie or peel that got them caught earns its thrower a point.
  const p = m.players[to], by = p.hitBy;
  if (by >= 0 && t - p.hitAt <= C.ASSIST && !m.players[by].alive) {
    m.players[by].points++; m.players[by].assists = (m.players[by].assists || 0) + 1; note(m, t, 'assist', by, to, p.hitPeel ? 1 : 0);
  }
  p.hitBy = -1;
}
function explosions(m, t) {
  for (let k = 0; k < m.jokers.length; k++) {
    const j = m.jokers[k];
    if (t < j.explodeAt + C.GRACE) continue;
    const p = m.players[j.holder];
    m.jokers.splice(k--, 1);
    const outs = m.players.filter((q) => !q.alive).length;
    p.alive = false; p.hop = null; p.vx = p.vz = 0; p.points += outs; p.throwReady = t + 1500;
    note(m, t, 'boom', j.holder, -1, p.x, p.z);
  }
  if (alive(m) <= 1) {
    m.phase = 'roundEnd'; m.deadline = t + C.ROUND_END; m.jokers = [];
    m.winner = m.players.findIndex((p) => p.alive);
    if (m.winner >= 0) { m.players[m.winner].wins++; m.players[m.winner].points += m.players.length - 1; }
    note(m, t, 'win', m.winner);
  } else {
    if (!m.duelAt && alive(m) === 2) { m.duelAt = t; note(m, t, 'duel'); }
    arm(m, t);
  }
}
function stands(m, t) {
  const live = []; m.players.forEach((p, i) => { if (p.alive) live.push(i); });
  m.players.forEach((p, i) => {
    if (p.alive || !p.bot || t < p.throwReady || live.length === 0) return;
    const target = m.players[live[int(m, live.length)]];
    if (next(m) < 0.65) throwAt(m, i, 'pie', target.x + target.vx * 0.7, target.z + target.vz * 0.7, t);
    else throwAt(m, i, 'peel', target.x + target.vx * 0.7, target.z + target.vz * 0.7, t);
    p.throwReady += int(m, 2500);
  });
}
// Pies from the roof: half of them where someone is heading, the rest anywhere.
function rain(m, t) {
  if (t < m.rainAt) return;
  m.rainAt = t + (m.players.length > C.SMALL_SEATS ? C.RAIN_GAP : C.RAIN_SMALL);
  const live = []; m.players.forEach((p, i) => { if (p.alive) live.push(i); });
  let x = 0, z = 0, far = m.edge;
  if (next(m) < 0.5) { const p = m.players[live[int(m, live.length)]]; x = p.x + p.vx * 0.6; z = p.z + p.vz * 0.6; far = 2; }
  x += (next(m) * 2 - 1) * far; z += (next(m) * 2 - 1) * far;
  const r = Math.sqrt(x * x + z * z), edge = m.edge - C.BODY;
  if (r > edge) { x = x / r * edge; z = z / r * edge; }
  m.pies.push({ x, z, at: t, land: t + C.RAIN_FALL, by: -1 });
}
function finish(m, t) { m.phase = 'finished'; note(m, t, 'finished', standings(m)[0]); }
const standings = (m) => m.players.map((_, i) => i).sort((a, b) =>
  m.players[b].wins - m.players[a].wins || m.players[b].points - m.players[a].points || a - b);

// A phone's report of its own runner. Returns whether the position was kept.
function report(m, seat, b, t) {
  const p = m.players[seat], arena = arenaOf(m), fast = haste(m);
  if (!p.alive || airborne(p, t) || m.phase === 'roundEnd' || m.phase === 'finished') return false;
  if (![b.x, b.z].every(Number.isFinite)) return false;
  const dt = Math.min(1500, Math.max(0, t - p.movedAt));
  // A dodge lets this report, or the next few, go further.
  const plain = (C.REPORT_SPEED * fast + (m.twist === 'tracks' ? C.TRACK : 0)) * dt / 1000 + C.REPORT_SLACK, spare = t < p.safeUntil + 1000 ? p.spare : 0, reach = plain + spare;
  let dx = b.x - p.x, dz = b.z - p.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > reach) { dx = dx / d * reach; dz = dz / d * reach; }
  p.spare = Math.max(0, spare - Math.max(0, Math.min(d, reach) - plain));
  p.x += dx; p.z += dz; clamp(arena, p);
  const vx = Number.isFinite(b.vx) ? b.vx : 0, vz = Number.isFinite(b.vz) ? b.vz : 0, v = Math.sqrt(vx * vx + vz * vz);
  const cap = t < p.slipUntil ? C.SLIP_RUN : C.HOLDER_RUN * fast;
  p.vx = v > cap ? vx / v * cap : vx; p.vz = v > cap ? vz / v * cap : vz;
  p.movedAt = t;
  trail(p, t);
  if (m.phase === 'live') bounce(m, arena, p, seat, t);
  return true;
}
// A holder pressed Pass. Accept it if the target was within reach of
// the holder at any point in the last REWIND ms, before the fuse ran out.
// seenAt is the room time of the reply that phone was drawing. A slow phone
// draws an older one, so the room looks back that far, up to MAX_REWIND.
function claimTag(m, seat, targetSeat, t, seenAt) {
  if (m.phase !== 'live') return false;
  const k = jokerOf(m, seat), j = m.jokers[k];
  if (!j || t >= j.explodeAt + C.GRACE || t < j.passedAt + C.CATCH_FREEZE || t < m.players[seat].missUntil) return false;
  const h = m.players[seat], o = m.players[targetSeat];
  if (!o || targetSeat === seat || !o.alive || jokerOf(m, targetSeat) >= 0 || airborne(o, t) || airborne(h, t)) return false;
  if (blocks(j, targetSeat, t)) return false;
  // A dodge beats the press, and nobody is caught where they stood before it.
  const safe = o.safeUntil || 0;
  if (t < safe) { miss(m, seat, t); return false; }
  const reach = (C.REACH + C.TAG_SLACK) ** 2;
  const back = Number.isFinite(seenAt) ? Math.min(C.MAX_REWIND, Math.max(C.REWIND, t - seenAt)) : C.REWIND;
  // Start from the spot that still stood when the window opened: it is the one on that phone's screen.
  const opened = o.trail.reduce((last, [at]) => (at < t - back && at > last ? at : last), -Infinity);
  const seen = o.trail.filter(([at]) => (at >= t - back || at === opened) && at >= safe && at <= j.explodeAt).concat(t <= j.explodeAt ? [[t, o.x, o.z]] : []);
  if (!seen.some(([, x, z]) => (x - h.x) ** 2 + (z - h.z) ** 2 < reach)) { miss(m, seat, t); return false; }
  pass(m, j, targetSeat, Math.min(t, j.explodeAt));
  j.passedAt = t;
  return true;
}
// What every seat may see. A fuse shows only as a mood (calm, angry, about to
// blow), so nobody can work out the second it ends. Native/BombLook.cs reads it.
const mood = (burned) => (burned >= 0.8 ? 0.9 : burned >= 0.45 ? 0.6 : 0.2);
function publicView(m, t) {
  const r2 = (v) => Math.round(v * 100) / 100;
  return {
    arena: m.arena, twist: m.twist || '', phase: m.phase, round: m.round, rounds: m.rounds, winAt: winAt(m), deadline: m.deadline, winner: m.winner,
    players: m.players.map((p) => ({ x: r2(p.x), z: r2(p.z), vx: r2(p.vx), vz: r2(p.vz), alive: p.alive, wins: p.wins, points: p.points,
      pied: Math.max(0, p.piedUntil - t), slip: Math.max(0, p.slipUntil - t), sx: r2(p.slipX), sz: r2(p.slipZ),
      hop: p.hop && t < p.hop.end ? { tx: p.hop.tx, tz: p.hop.tz, fx: r2(p.hop.fx), fz: r2(p.hop.fz), left: p.hop.end - t, of: C.FLIGHT } : null,
      cool: Math.max(0, p.throwReady - t), safe: Math.max(0, p.safeUntil - t), dodge: Math.max(0, p.dodgeReady - t), miss: Math.max(0, p.missUntil - t), assists: p.assists || 0 })),
    duel: m.duelAt ? t - m.duelAt : -1,
    jokers: m.jokers.map((j) => ({ holder: j.holder, from: j.from, heat: mood((t - j.startAt) / Math.max(1, j.explodeAt - j.startAt)),
      freeze: Math.max(0, j.passedAt + C.CATCH_FREEZE - t), back: Math.max(0, j.passedAt + C.NO_TAG_BACK - t), apart: j.apart !== false })),
    peels: m.peels.map((p) => ({ x: r2(p.x), z: r2(p.z), left: p.until - t, land: Math.max(0, p.land - t), by: p.by })),
    pies: m.pies.map((p) => ({ x: r2(p.x), z: r2(p.z), land: p.land - t, by: p.by })),
    // In a downpour old splats would push out the passes a slow phone has not heard of yet.
    events: m.events.filter((e) => e.kind !== 'splat' || e.a >= 0 || t - e.t < 800).slice(-24).map((e) => ({ ...e, x: r2(e.x), z: r2(e.z) })),
    standings: m.phase === 'finished' ? standings(m) : null,
  };
}
module.exports = { C, TWISTS, LENGTHS, carried, trackWay, create, advance, report, claimTag, dodge, miss, throwAt, publicView, standings, arenaNamed, spawn, jokersFor, throwWait };
