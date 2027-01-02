// Museum Hide and Seek, the new Grand Con: thieves turn into exhibits and
// steal treasure while guards search the dark museum with torches. Touching a
// real exhibit sets off the alarm and freezes the guard. A caught thief joins
// the guards. Teams swap after three minutes, and most treasure stolen wins.
//
// prototypes/grand-con/Native/HuntRules.cs is the Unity practice copy. Both
// step the world in 50 ms slices with the same mulberry32 numbers and only
// + - * / and square roots, so a bot-only match plays out identically.
// prototypes/grand-con/hunt-parity.cjs checks that.
//
// What a phone is told (publicView):
// - A guard's phone never learns where an unseen thief is, and a disguised
//   thief reaches it only as one more exhibit with an ordinary-looking id.
// - Each phone moves its own player at once and reports where it is. The room
//   checks speed, walls and exhibits.
// - A guard's catch or check counts if it was true within the last 300 to
//   400 ms, so a touch is not lost to lag.
const C = {
  STEP: 50, HIDE: 12000, HALF: 180000, HALF_END: 7000,
  THIEF_RUN: 4.9, GUARD_RUN: 4.5, CREEP: 1.0, BOT_PACE: 0.92,
  BODY: 0.4, PROP: 0.45, PLINTH: 0.55, DOOR: 1.3, WALL: 0.15,
  COPY: 3.0, DOOR_CLEAR: 1.9, DISGUISE_COOL: 2500,
  TOUCH: 1.7, TOUCH_SLACK: 0.5, TOUCH_COOL: 900, FREEZE: 4000, FREEZE_MORE: 2000, FREEZE_MAX: 10000, GONE: 400,
  CATCH: 1.05, CATCH_SLACK: 0.45, REWIND: 300, TURN: 4000,
  GRAB: 1.5, GRAB_MS: 2000, RESTOCK: 4000, SHY: 4.0, SHY_MS: 10000,
  TORCH: 8.0, TORCH_COS: 0.88, NEAR: 2.2,
  LASER: 3000, LASER_GAP: 1500, LIT: 3000,
  REPORT_SPEED: 5.6, REPORT_SLACK: 0.7, STALE: 2000,
};
const KINDS = ['statue', 'vase', 'painting', 'armour', 'globe'];
const sqrt = Math.sqrt;

function next(m) {
  let a = (m.rng = (m.rng + 0x6D2B79F5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (m, n) => Math.floor(next(m) * n);

// --- The two museums -------------------------------------------------------
// Areas are rectangles between wall centre lines; a door joins areas a and b
// and a is always the one on the lower-coordinate side.
function build(d) {
  const walls = [], W = C.WALL;
  // across: a wall along x at height z. down: a wall along z at x.
  const pieces = (from, to, gaps, add) => {
    let at = from;
    for (const g of gaps) { add(at, g - C.DOOR); at = g + C.DOOR; }
    add(at, to);
  };
  for (const [z, from, to, ...gaps] of d.across) pieces(from, to, gaps, (p, q) => walls.push({ x0: p - W, z0: z - W, x1: q + W, z1: z + W }));
  for (const [x, from, to, ...gaps] of d.down) pieces(from, to, gaps, (p, q) => walls.push({ x0: x - W, z0: p - W, x1: x + W, z1: q + W }));
  const areas = d.areas.map(([name, x0, z0, x1, z1]) => ({ name, x0, z0, x1, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2 }));
  const doors = d.doors.map(([x, z, v, a, b, laser]) => ({ x, z, v: !!v, a, b, laser: !!laser }));
  // First door on the shortest way from every area to every other.
  const nextDoor = areas.map((_, from) => {
    const via = areas.map(() => -1), seen = areas.map((__, i) => i === from), queue = [from];
    while (queue.length) {
      const at = queue.shift();
      doors.forEach((o, k) => {
        const to = o.a === at ? o.b : o.b === at ? o.a : -1;
        if (to < 0 || seen[to]) return;
        seen[to] = true; via[to] = at === from ? k : via[at]; queue.push(to);
      });
    }
    return via;
  });
  return { id: d.id, name: d.name, kinds: d.kinds, fill: d.fill, rooms: d.rooms, hall: d.hall, areas, doors, walls, nextDoor };
}
// Three plain rooms and a hallway: the test the proposal asks for first.
const PLAIN = build({
  id: 'plain', name: 'Test rooms', kinds: 3, fill: 7, rooms: 3, hall: 3,
  areas: [['West room', -15, -5, -5, 5], ['Middle room', -5, -5, 5, 5], ['East room', 5, -5, 15, 5], ['Hallway', -15, 5, 15, 9]],
  across: [[-5, -15, 15], [5, -15, 15, -10, 0, 10], [9, -15, 15]],
  down: [[-15, -5, 9], [-5, -5, 5, 0], [5, -5, 5, 0], [15, -5, 9]],
  doors: [[-5, 0, 1, 0, 1], [5, 0, 1, 1, 2], [-10, 5, 0, 0, 3], [0, 5, 0, 1, 3], [10, 5, 0, 2, 3]],
});
// The museum at night: six rooms off a grand hall, with lasers that switch on
// and off across the doors between neighbouring rooms.
const FULL = build({
  id: 'museum', name: 'Museum at night', kinds: 5, fill: 7, rooms: 6, hall: 6,
  areas: [['Statue Court', -19.5, 2.5, -6.5, 12.5], ['Crown Room', -6.5, 2.5, 6.5, 12.5], ['Painting Gallery', 6.5, 2.5, 19.5, 12.5],
    ['Armoury', -19.5, -12.5, -6.5, -2.5], ['Map Room', -6.5, -12.5, 6.5, -2.5], ['Vase Room', 6.5, -12.5, 19.5, -2.5],
    ['Grand Hall', -19.5, -2.5, 19.5, 2.5]],
  across: [[-12.5, -19.5, 19.5], [-2.5, -19.5, 19.5, -13, 0, 13], [2.5, -19.5, 19.5, -13, 0, 13], [12.5, -19.5, 19.5]],
  down: [[-19.5, -12.5, 12.5], [-6.5, -12.5, -2.5, -7.5], [-6.5, 2.5, 12.5, 7.5], [6.5, -12.5, -2.5, -7.5], [6.5, 2.5, 12.5, 7.5], [19.5, -12.5, 12.5]],
  doors: [[-13, 2.5, 0, 6, 0], [0, 2.5, 0, 6, 1], [13, 2.5, 0, 6, 2], [-13, -2.5, 0, 3, 6], [0, -2.5, 0, 4, 6], [13, -2.5, 0, 5, 6],
    [-6.5, 7.5, 1, 0, 1, 1], [6.5, 7.5, 1, 1, 2, 1], [-6.5, -7.5, 1, 3, 4, 1], [6.5, -7.5, 1, 4, 5, 1]],
});
const museumNamed = (id) => (id === 'museum' ? FULL : PLAIN);

function areaOf(mu, x, z) {
  for (let i = 0; i < mu.areas.length; i++) { const a = mu.areas[i]; if (x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1) return i; }
  return mu.hall;
}
// Does a straight line between two points miss every wall?
function clear(mu, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  for (const w of mu.walls) {
    let lo = 0, hi = 1, miss = false;
    if (dx > -1e-9 && dx < 1e-9) { if (ax < w.x0 || ax > w.x1) miss = true; }
    else {
      const p = (w.x0 - ax) / dx, q = (w.x1 - ax) / dx;
      if (Math.min(p, q) > lo) lo = Math.min(p, q);
      if (Math.max(p, q) < hi) hi = Math.max(p, q);
    }
    if (dz > -1e-9 && dz < 1e-9) { if (az < w.z0 || az > w.z1) miss = true; }
    else {
      const p = (w.z0 - az) / dz, q = (w.z1 - az) / dz;
      if (Math.min(p, q) > lo) lo = Math.min(p, q);
      if (Math.max(p, q) < hi) hi = Math.max(p, q);
    }
    if (!miss && lo <= hi) return false;
  }
  return true;
}
function hitWalls(mu, p) {
  for (const w of mu.walls) {
    const cx = p.x < w.x0 ? w.x0 : p.x > w.x1 ? w.x1 : p.x, cz = p.z < w.z0 ? w.z0 : p.z > w.z1 ? w.z1 : p.z;
    const ox = p.x - cx, oz = p.z - cz, d = sqrt(ox * ox + oz * oz);
    if (d >= C.BODY) continue;
    if (d > 1e-9) { p.x = cx + ox / d * C.BODY; p.z = cz + oz / d * C.BODY; continue; }
    // Inside the wall itself: leave by the nearest face.
    const l = p.x - w.x0, r = w.x1 - p.x, b = p.z - w.z0, f = w.z1 - p.z;
    if (l <= r && l <= b && l <= f) p.x = w.x0 - C.BODY;
    else if (r <= b && r <= f) p.x = w.x1 + C.BODY;
    else if (b <= f) p.z = w.z0 - C.BODY;
    else p.z = w.z1 + C.BODY;
  }
}
function hitRound(p, x, z, r) {
  let ox = p.x - x, oz = p.z - z, d = sqrt(ox * ox + oz * oz);
  const min = r + C.BODY;
  if (d >= min) return;
  if (d < 1e-9) { ox = 1; oz = 0; d = 1; }
  p.x = x + ox / d * min; p.z = z + oz / d * min;
}
// Walls, plinths and exhibits push a player out. A disguised thief is as
// solid as the real thing, so bumping into it gives nothing away.
function settle(m, mu, p, seat) {
  hitWalls(mu, p);
  for (let i = 0; i < mu.rooms; i++) hitRound(p, mu.areas[i].x, mu.areas[i].z, C.PLINTH);
  for (const o of m.props) if (o.seat !== seat) hitRound(p, o.x, o.z, C.PROP);
  hitWalls(mu, p);
}
function nearDoor(mu, x, z, range) {
  for (const d of mu.doors) { const ox = x - d.x, oz = z - d.z; if (ox * ox + oz * oz < range * range) return true; }
  return false;
}
// Exhibits face the middle of their room, in eighths of a turn from +z.
function facing(mu, x, z) {
  const a = mu.areas[areaOf(mu, x, z)], dx = a.x - x, dz = a.z - z;
  const ax = dx < 0 ? -dx : dx, az = dz < 0 ? -dz : dz;
  if (ax < az * 0.4142) return dz >= 0 ? 0 : 4;
  if (az < ax * 0.4142) return dx >= 0 ? 2 : 6;
  return dz >= 0 ? (dx >= 0 ? 1 : 7) : (dx >= 0 ? 3 : 5);
}

// --- A match is plain data, so the room can store it between requests -------
function create({ names, bots, seed, start, museum = 'plain' }) {
  if (names.length < 4 || names.length > 12 || names.length % 2) throw Error('Museum Hide and Seek needs two even teams, 4 to 12 players.');
  const m = { museum, rng: seed | 0, phase: 'hide', half: 1, seq: 0, deadline: 0, began: 0, simAt: start, winner: -1,
    score: [0, 0], lost: [0, 0], props: [], loot: [], restock: [], gone: [], events: [], lootId: 0,
    players: names.map((name, i) => ({ seat: i, name, bot: !!bots[i], remote: !bots[i], team: 0, role: 'guard', turned: false,
      x: 0, z: 0, vx: 0, vz: 0, ix: 0, iz: 0, fx: 0, fz: 1, prop: 0, propReady: 0, touchReady: 0, frozenUntil: 0, caughtUntil: 0, litUntil: 0,
      grab: 0, stolen: 0, catches: 0, wrong: 0, alarms: 0, movedAt: start, trail: [],
      goal: 0, px: 0, pz: 0, calmAt: 0, spookedUntil: 0, fleeUntil: 0, check: 0, cx: 0, cz: 0, clueUntil: 0, stuck: 0, sideUntil: 0, sx: 0, sz: 0 })) };
  // Deal people first and bots second, so both teams get their share of each.
  const order = [];
  for (const bot of [false, true]) {
    const some = m.players.filter((p) => p.bot === bot).map((p) => p.seat);
    while (some.length) order.push(some.splice(int(m, some.length), 1)[0]);
  }
  order.forEach((seat, k) => { m.players[seat].team = k % 2; });
  beginHalf(m, start);
  return m;
}
const dist = (ax, az, bx, bz) => sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));
function note(m, t, kind, a = -1, b = -1, x = 0, z = 0) {
  m.events.push({ seq: ++m.seq, t, kind, a, b, x, z });
  if (m.events.length > 60) m.events.shift();
}
function propId(m) {
  for (;;) { const id = 1000 + int(m, 900000); if (!m.props.some((o) => o.id === id) && !m.gone.some((o) => o.id === id)) return id; }
}
// Twelve places to stand an exhibit in each room, clear of the doors and the plinth.
const SPOTS = [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36], [-0.2, -0.37], [0.2, -0.37], [-0.2, 0.37], [0.2, 0.37], [-0.38, -0.19], [-0.38, 0.19], [0.38, -0.19], [0.38, 0.19]];
function beginHalf(m, t) {
  const mu = museumNamed(m.museum);
  m.phase = 'hide'; m.deadline = t + C.HIDE; m.began = m.deadline;
  m.props = []; m.loot = []; m.restock = []; m.gone = [];
  for (let r = 0; r < mu.rooms; r++) {
    const a = mu.areas[r], free = SPOTS.map((_, i) => i);
    for (let k = 0; k < mu.fill; k++) {
      const spot = SPOTS[free.splice(int(m, free.length), 1)[0]];
      const x = a.x + spot[0] * (a.x1 - a.x0) + next(m) * 0.5 - 0.25, z = a.z + spot[1] * (a.z1 - a.z0) + next(m) * 0.5 - 0.25;
      m.props.push({ id: propId(m), kind: int(m, mu.kinds), x, z, yaw: facing(mu, x, z), seat: -1 });
    }
  }
  const thieves = m.half === 1 ? 0 : 1;
  let g = 0, h = 0;
  const count = m.players.length / 2, hall = mu.areas[mu.hall];
  m.players.forEach((p) => {
    p.role = p.team === thieves ? 'thief' : 'guard'; p.turned = false;
    p.vx = p.vz = p.ix = p.iz = 0; p.prop = 0; p.propReady = p.touchReady = p.frozenUntil = p.caughtUntil = p.litUntil = 0;
    p.grab = 0; p.alarms = 0; p.movedAt = t; p.trail = []; p.goal = 0; p.check = 0; p.clueUntil = 0; p.calmAt = 0; p.spookedUntil = 0; p.fleeUntil = 0; p.stuck = 0; p.sideUntil = 0;
    if (p.role === 'guard') {
      p.x = hall.x + ((g + 0.5) / count - 0.5) * 12; p.z = hall.z; p.fx = 0; p.fz = -1; g++;
      p.px = p.x; p.pz = p.z;
    } else {
      const a = mu.areas[h % mu.rooms];
      p.x = a.x + (h < mu.rooms ? -1.8 : 1.8); p.z = a.z; p.fx = 0; p.fz = 1; h++;
      const room = mu.areas[int(m, mu.rooms)]; p.px = room.x; p.pz = room.z;
    }
  });
  const want = lootCount(mu, count);
  for (let k = 0; k < want; k++) stock(m, mu, -1, t);
  note(m, t, 'half', m.half);
}
const lootCount = (mu, thieves) => Math.min(mu.rooms - 1, Math.max(2, thieves));
// Put a treasure in a room that has none, and never straight back in the last one.
function stock(m, mu, not, t) {
  const free = [];
  for (let r = 0; r < mu.rooms; r++) if (r !== not && !m.loot.some((o) => o.room === r)) free.push(r);
  if (!free.length) return -1;
  const room = free[int(m, free.length)];
  m.loot.push({ id: ++m.lootId, room, kind: int(m, 8), watched: 0 });
  note(m, t, 'stock', room);
  return room;
}

// --- Seeing ----------------------------------------------------------------
// A guard sees what is close, and what the torch reaches with no wall between.
function sees(mu, g, x, z) {
  const dx = x - g.x, dz = z - g.z, d = sqrt(dx * dx + dz * dz);
  if (d > C.TORCH) return false;
  if (d > C.NEAR && (dx * g.fx + dz * g.fz) / d < C.TORCH_COS) return false;
  return clear(mu, g.x, g.z, x, z);
}
function seen(m, mu, p, t) {
  if (t < p.litUntil) return true;
  return m.players.some((g) => g.role === 'guard' && t >= g.caughtUntil && sees(mu, g, p.x, p.z));
}
// Lasers take turns: three seconds on, three seconds off.
const laserOn = (m, k, t) => m.phase === 'live' && (t - m.began + k * C.LASER_GAP) % (C.LASER * 2) < C.LASER;

// --- What a player can do ----------------------------------------------------
// The exhibit a thief would copy from here, or null with nothing close enough.
function copyOf(m, mu, seat) {
  const p = m.players[seat];
  let best = null, near = C.COPY;
  for (const o of m.props) {
    if (o.seat >= 0) continue;
    const d = dist(p.x, p.z, o.x, o.z);
    if (d < near && clear(mu, p.x, p.z, o.x, o.z)) { near = d; best = o; }
  }
  return best;
}
function disguise(m, seat, t) {
  const mu = museumNamed(m.museum), p = m.players[seat];
  if (p.role !== 'thief' || p.prop || t < p.propReady || !(m.phase === 'live' || m.phase === 'hide')) return false;
  if (nearDoor(mu, p.x, p.z, C.DOOR_CLEAR)) return false;
  const like = copyOf(m, mu, seat);
  if (!like) return false;
  const id = propId(m);
  m.props.push({ id, kind: like.kind, x: p.x, z: p.z, yaw: facing(mu, p.x, p.z), seat });
  p.prop = id; p.grab = 0; p.vx = p.vz = 0;
  note(m, t, 'hide', seat, like.kind, p.x, p.z);
  return true;
}
function reveal(m, seat, t) {
  const p = m.players[seat];
  if (!p.prop) return false;
  m.gone.push({ id: p.prop, seat, until: t + C.GONE });
  m.props = m.props.filter((o) => o.seat !== seat);
  p.prop = 0; p.propReady = t + C.DISGUISE_COOL;
  note(m, t, 'drop', seat, -1, p.x, p.z);
  return true;
}
function catchThief(m, guard, seat, t) {
  const p = m.players[seat];
  if (p.role !== 'thief') return false;
  if (p.prop) { m.props = m.props.filter((o) => o.seat !== seat); p.prop = 0; }
  p.role = 'guard'; p.turned = true; p.caughtUntil = t + C.TURN; p.touchReady = p.caughtUntil; p.grab = 0; p.vx = p.vz = 0;
  p.px = p.x; p.pz = p.z; p.check = 0; p.clueUntil = 0;
  m.players[guard].catches++; m.lost[p.team]++;
  note(m, t, 'catch', guard, seat, p.x, p.z);
  return true;
}
// A guard touches an exhibit: a thief is caught, the real thing rings the alarm.
function touch(m, seat, id, t) {
  const g = m.players[seat];
  if (m.phase !== 'live' || g.role !== 'guard' || t < g.frozenUntil || t < g.caughtUntil || t < g.touchReady) return false;
  const reach = C.TOUCH + (g.remote ? C.TOUCH_SLACK : 0);
  const o = m.props.find((q) => q.id === id);
  if (!o) {
    // The thief moved off as this touch was on its way.
    const late = m.gone.find((q) => q.id === id && t <= q.until);
    if (!late || m.players[late.seat].role !== 'thief' || dist(g.x, g.z, m.players[late.seat].x, m.players[late.seat].z) > reach + 1.2) return false;
    g.touchReady = t + C.TOUCH_COOL;
    return catchThief(m, seat, late.seat, t);
  }
  if (dist(g.x, g.z, o.x, o.z) > reach) return false;
  g.touchReady = t + C.TOUCH_COOL;
  if (o.seat >= 0) return catchThief(m, seat, o.seat, t);
  // Every false alarm this half lasts two seconds longer, so trying everything never pays.
  g.frozenUntil = t + Math.min(C.FREEZE_MAX, C.FREEZE + C.FREEZE_MORE * g.alarms); g.touchReady = g.frozenUntil; g.wrong++; g.alarms++; g.vx = g.vz = 0;
  note(m, t, 'wrong', seat, id, o.x, o.z);
  return true;
}

// --- The clock ---------------------------------------------------------------
function advance(m, now) {
  let guard = 0;
  while (m.simAt + C.STEP <= now && guard++ < 2400) tick(m, (m.simAt += C.STEP));
  if (m.simAt + C.STEP <= now) m.simAt = now - (now % C.STEP);
}
function tick(m, t) {
  if (m.phase === 'finished') return;
  const mu = museumNamed(m.museum);
  if (m.phase === 'halfEnd') {
    if (t >= m.deadline) { if (m.half >= 2) finish(m, t); else { m.half = 2; beginHalf(m, t); } }
    return;
  }
  m.gone = m.gone.filter((o) => o.until >= t);
  move(m, mu, t);
  if (m.phase === 'hide') {
    if (t >= m.deadline) { m.phase = 'live'; m.deadline = t + C.HALF; m.began = t; note(m, t, 'go'); }
    return;
  }
  lasers(m, mu, t);
  catches(m, mu, t);
  grabs(m, mu, t);
  watched(m, mu, t);
  if (t >= m.deadline || !m.players.some((p) => p.role === 'thief')) {
    m.phase = 'halfEnd'; m.deadline = t + C.HALF_END;
    note(m, t, 'end', m.players.some((p) => p.role === 'thief') ? 0 : 1);
  }
}
function trail(p, t) {
  p.trail.push([t, p.x, p.z]);
  while (p.trail.length > 0 && p.trail[0][0] < t - C.REWIND - C.STEP) p.trail.shift();
}
function pace(p) {
  const v = p.role === 'guard' ? C.GUARD_RUN : p.prop ? C.CREEP : C.THIEF_RUN;
  return p.bot ? v * C.BOT_PACE : v;
}
const held = (m, p, t) => t < p.frozenUntil || t < p.caughtUntil || (m.phase === 'hide' && p.role === 'guard');
function move(m, mu, t) {
  m.players.forEach((p, i) => {
    if (p.remote) {
      // A phone that has gone quiet keeps its player where it last was.
      if (t - p.movedAt > C.STALE) p.vx = p.vz = 0;
    } else {
      let dx = p.ix, dz = p.iz;
      if (held(m, p, t)) { dx = dz = 0; }
      else if (p.bot) [dx, dz] = p.role === 'guard' ? guardBot(m, mu, i, t) : thiefBot(m, mu, i, t);
      const v = pace(p), ox = p.x, oz = p.z;
      p.vx = dx * v; p.vz = dz * v;
      p.x += p.vx * C.STEP / 1000; p.z += p.vz * C.STEP / 1000;
      settle(m, mu, p, i);
      if (p.bot) unstick(m, p, ox, oz, t);
    }
    carry(m, mu, p, i, t);
    trail(p, t);
  });
}
// A creeping exhibit moves with its thief, and falls apart in a doorway.
function carry(m, mu, p, seat, t) {
  if (!p.prop) return;
  if (nearDoor(mu, p.x, p.z, C.DOOR + 0.2)) { reveal(m, seat, t); return; }
  const o = m.props.find((q) => q.seat === seat);
  o.x = p.x; o.z = p.z;
}
function lasers(m, mu, t) {
  mu.doors.forEach((d, k) => {
    if (!d.laser || !laserOn(m, k, t)) return;
    m.players.forEach((p, i) => {
      if (p.role !== 'thief' || t < p.litUntil) return;
      const across = d.v ? p.x - d.x : p.z - d.z, along = d.v ? p.z - d.z : p.x - d.x;
      if (across > -0.4 && across < 0.4 && along > -C.DOOR && along < C.DOOR) { p.litUntil = t + C.LIT; note(m, t, 'laser', i, k, d.x, d.z); }
    });
  });
}
// Running into a thief who is not disguised catches them.
function catches(m, mu, t) {
  m.players.forEach((g, k) => {
    if (g.role !== 'guard' || t < g.frozenUntil || t < g.caughtUntil) return;
    m.players.forEach((p, i) => {
      if (p.role !== 'thief' || p.prop) return;
      const d = dist(g.x, g.z, p.x, p.z);
      if (d < C.CATCH && clear(mu, g.x, g.z, p.x, p.z)) catchThief(m, k, i, t);
    });
  });
}
// Stand by a treasure for two seconds, out of disguise, to take it.
function grabs(m, mu, t) {
  m.players.forEach((p, i) => {
    if (p.role !== 'thief' || p.prop) { p.grab = 0; return; }
    const k = m.loot.findIndex((o) => dist(p.x, p.z, mu.areas[o.room].x, mu.areas[o.room].z) < C.GRAB);
    if (k < 0) { p.grab = 0; return; }
    p.grab += C.STEP;
    if (p.grab < C.GRAB_MS) return;
    const o = m.loot.splice(k, 1)[0];
    p.grab = 0; p.stolen++; m.score[p.team]++;
    m.restock.push({ at: t + C.RESTOCK, not: o.room });
    note(m, t, 'steal', i, o.room, mu.areas[o.room].x, mu.areas[o.room].z);
    for (const g of m.players) {
      if (g.role !== 'guard' || !g.bot || next(m) >= 0.6) continue;
      g.cx = mu.areas[o.room].x; g.cz = mu.areas[o.room].z; g.clueUntil = t + 7000; g.check = 0;
    }
  });
  for (let k = 0; k < m.restock.length; k++) {
    if (m.restock[k].at > t) continue;
    const r = m.restock.splice(k--, 1)[0];
    stock(m, mu, r.not, t);
  }
}
// A treasure guarded for ten seconds is carried off to another room, so
// standing beside one is never the best plan.
function watched(m, mu, t) {
  for (let k = 0; k < m.loot.length; k++) {
    const o = m.loot[k], a = mu.areas[o.room];
    const near = m.players.some((g) => g.role === 'guard' && areaOf(mu, g.x, g.z) === o.room && dist(g.x, g.z, a.x, a.z) < C.SHY);
    o.watched = near ? o.watched + C.STEP : 0;
    if (o.watched < C.SHY_MS) continue;
    const from = o.room;
    m.loot.splice(k--, 1);
    const to = stock(m, mu, from, t);
    note(m, t, 'moved', from, to, a.x, a.z);
  }
}
function finish(m, t) {
  m.phase = 'finished';
  m.winner = m.score[0] !== m.score[1] ? (m.score[0] > m.score[1] ? 0 : 1) : m.lost[0] !== m.lost[1] ? (m.lost[0] < m.lost[1] ? 0 : 1) : -1;
  note(m, t, 'finished', m.winner);
}
// Star of the night: two points a treasure, one a catch. Ties go to fewer wrong touches, then seat order.
const starPoints = (p) => p.stolen * 2 + p.catches;
const standings = (m) => m.players.map((_, i) => i).sort((a, b) =>
  starPoints(m.players[b]) - starPoints(m.players[a]) || m.players[a].wrong - m.players[b].wrong || a - b);

// --- Bots --------------------------------------------------------------------
const unit = (dx, dz) => { const l = sqrt(dx * dx + dz * dz); return l < 1e-6 ? [0, 0] : [dx / l, dz / l]; };
// The way to a point, through the next door if it is in another area.
function toward(mu, p, tx, tz) {
  const a = areaOf(mu, p.x, p.z), b = areaOf(mu, tx, tz);
  if (a === b) return [tx - p.x, tz - p.z];
  const d = mu.doors[mu.nextDoor[a][b]], s = d.a === a ? 1 : -1;
  const along = d.v ? p.z - d.z : p.x - d.x;
  const step = along > -0.7 && along < 0.7 ? s * 1.2 : -s * 0.9;
  return d.v ? [d.x + step - p.x, d.z - p.z] : [d.x - p.x, d.z + step - p.z];
}
function wayLength(mu, x, z, tx, tz) {
  let sum = 0;
  for (let hop = 0; hop < 8; hop++) {
    const a = areaOf(mu, x, z), b = areaOf(mu, tx, tz);
    if (a === b) break;
    const d = mu.doors[mu.nextDoor[a][b]], s = d.a === a ? 0.2 : -0.2;
    const nx = d.v ? d.x + s : d.x, nz = d.v ? d.z : d.z + s;
    sum += dist(x, z, nx, nz); x = nx; z = nz;
  }
  return sum + dist(x, z, tx, tz);
}
// Walk towards a point, leaning around exhibits and plinths in the way.
function steer(m, mu, p, seat, tx, tz, t) {
  if (t < p.sideUntil) return [p.sx, p.sz];
  let [dx, dz] = unit(...toward(mu, p, tx, tz));
  if (dx === 0 && dz === 0) return [0, 0];
  let px = 0, pz = 0, worst = 1.7;
  const dodge = (x, z) => {
    if (dist(x, z, tx, tz) < 0.3) return;
    const ox = x - p.x, oz = z - p.z, ahead = ox * dx + oz * dz;
    if (ahead <= 0 || ahead >= worst) return;
    const side = ox * dz - oz * dx;
    if (side <= -1.0 || side >= 1.0) return;
    worst = ahead;
    const push = (1.7 - ahead) * 1.1 + 0.25;
    if (side >= 0) { px = -dz * push; pz = dx * push; } else { px = dz * push; pz = -dx * push; }
  };
  for (let i = 0; i < mu.rooms; i++) dodge(mu.areas[i].x, mu.areas[i].z);
  for (const o of m.props) if (o.seat !== seat) dodge(o.x, o.z);
  [dx, dz] = unit(dx + px, dz + pz);
  return [dx, dz];
}
function unstick(m, p, ox, oz, t) {
  const tried = p.vx * p.vx + p.vz * p.vz > 1;
  const got = dist(ox, oz, p.x, p.z);
  if (tried && got < 0.05) p.stuck++; else if (p.stuck > 0) p.stuck--;
  if (p.stuck < 8) return;
  p.stuck = 0;
  const side = next(m) < 0.5 ? 1 : -1, l = sqrt(p.vx * p.vx + p.vz * p.vz);
  p.sx = -p.vz / l * side; p.sz = p.vx / l * side; p.sideUntil = t + 450;
}
function face(p, d) { if (d[0] !== 0 || d[1] !== 0) { p.fx = d[0]; p.fz = d[1]; } return d; }
function thiefBot(m, mu, seat, t) {
  const me = m.players[seat];
  // The nearest guard who is close or looking this way.
  let g = null, dg = 9;
  for (const o of m.players) {
    if (o.role !== 'guard' || t < o.frozenUntil - 1500 || t < o.caughtUntil) continue;
    const d = dist(me.x, me.z, o.x, o.z);
    if (d >= dg || !clear(mu, me.x, me.z, o.x, o.z)) continue;
    if (d > 4 && (o.fx * (me.x - o.x) + o.fz * (me.z - o.z)) / d < 0.3) continue;
    dg = d; g = o;
  }
  if (m.phase === 'hide') g = null;
  if (me.prop) {
    if (g && me.calmAt < t + 1500) me.calmAt = t + 1500;
    if (t < me.calmAt || m.phase === 'hide') return [0, 0];
    // The map shows thieves every torch, so wait for this room to empty.
    const a = areaOf(mu, me.x, me.z);
    if (m.players.some((o) => o.role === 'guard' && t >= o.frozenUntil && areaOf(mu, o.x, o.z) === a)) { me.calmAt = t + 800; return [0, 0]; }
    reveal(m, seat, t);
  }
  const settleIn = () => { if (!disguise(m, seat, t)) return false; me.calmAt = (m.phase === 'hide' ? m.deadline : t) + 1500 + int(m, 4000); return true; };
  if (g) {
    if (me.grab > 0 && (C.GRAB_MS - me.grab) / 1000 * C.GUARD_RUN < dg - 1.3) return [0, 0];
    if (dg > 3 && settleIn()) return [0, 0];
    me.spookedUntil = t + 4000; me.goal = 0;
    // Pick a door this player reaches well before the guard, and stick with it.
    const a = areaOf(mu, me.x, me.z);
    if (t >= me.fleeUntil || dist(me.x, me.z, me.px, me.pz) < 1.0) {
      let best = null, lead = -1.5;
      for (const d of mu.doors) {
        if (d.a !== a && d.b !== a) continue;
        const to = d.a === a ? d.b : d.a;
        let l = dist(g.x, g.z, d.x, d.z) - dist(me.x, me.z, d.x, d.z);
        for (const o of m.players) if (o.role === 'guard' && areaOf(mu, o.x, o.z) === to) l -= 3;
        if (l > lead) { lead = l; best = d; }
      }
      if (best) {
        // Aim for the far side of the next area, off to one side of its plinth.
        const to = mu.areas[best.a === a ? best.b : best.a];
        if (best.v) { me.px = to.x + (to.x - best.x) * 0.55; me.pz = to.z + (me.z < to.z ? -2 : 2); }
        else { me.px = to.x + (to.x - best.x) * 0.3 + (me.x < to.x ? -2 : 2); me.pz = to.z + (to.z - best.z) * 0.55; }
        me.fleeUntil = t + 3000;
      }
    }
    if (t < me.fleeUntil) return face(me, steer(m, mu, me, seat, me.px, me.pz, t));
    return face(me, unit(me.x - g.x, me.z - g.z));
  }
  // Out of sight: keep going until the door is well behind.
  if (t < me.fleeUntil && m.phase === 'live' && dist(me.x, me.z, me.px, me.pz) >= 1.0 && nearDoor(mu, me.x, me.z, 2.2)) return face(me, steer(m, mu, me, seat, me.px, me.pz, t));
  const hiding = m.phase === 'hide', late = hiding && m.deadline - t < 2500;
  if (t < me.spookedUntil || late || (hiding && areaOf(mu, me.x, me.z) === areaOf(mu, me.px, me.pz))) {
    const a = areaOf(mu, me.x, me.z);
    let like = null, near = 1e9;
    for (const o of m.props) {
      if (o.seat >= 0 || areaOf(mu, o.x, o.z) !== a) continue;
      const d = dist(me.x, me.z, o.x, o.z);
      if (d < near) { near = d; like = o; }
    }
    if (like) {
      if (near < 1.5 && settleIn()) return [0, 0];
      if (near < 1.0) { me.spookedUntil = 0; return [0, 0]; }
      return face(me, steer(m, mu, me, seat, like.x, like.z, t));
    }
  }
  if (hiding) return face(me, steer(m, mu, me, seat, me.px, me.pz + 1.4, t));
  let want = m.loot.find((o) => o.id === me.goal);
  if (!want) {
    if (!m.loot.length) { me.spookedUntil = t + 1000; return [0, 0]; }
    // Short walks beat long ones, and rooms with a guard in them can wait.
    let near = 1e9;
    for (const o of m.loot) {
      const a = mu.areas[o.room];
      let d = wayLength(mu, me.x, me.z, a.x, a.z) + next(m) * 8;
      for (const g2 of m.players) if (g2.role === 'guard' && areaOf(mu, g2.x, g2.z) === o.room) d += 12;
      if (d < near) { near = d; want = o; }
    }
    me.goal = want.id;
  }
  const a = mu.areas[want.room];
  if (dist(me.x, me.z, a.x, a.z) < 1.25) return [0, 0];
  return face(me, steer(m, mu, me, seat, a.x, a.z, t));
}
function guardBot(m, mu, seat, t) {
  const me = m.players[seat];
  // Chase the nearest thief this torch shows, or one a laser has lit up.
  let prey = null, near = 1e9;
  for (const p of m.players) {
    if (p.role !== 'thief' || p.prop) continue;
    const d = dist(me.x, me.z, p.x, p.z);
    if (d < near && ((t < p.litUntil && d < 15) || sees(mu, me, p.x, p.z))) { near = d; prey = p; }
  }
  if (prey) {
    me.cx = prey.x; me.cz = prey.z; me.clueUntil = t + 5000; me.check = 0;
    return face(me, steer(m, mu, me, seat, prey.x + prey.vx * 0.2, prey.z + prey.vz * 0.2, t));
  }
  // An exhibit that creeps in the torchlight is no exhibit.
  for (const o of m.props) {
    if (o.seat < 0) continue;
    const p = m.players[o.seat];
    if (p.vx * p.vx + p.vz * p.vz > 0.1 && sees(mu, me, o.x, o.z)) me.check = o.id;
  }
  if (me.check) {
    const o = m.props.find((q) => q.id === me.check);
    if (!o) me.check = 0;
    else if (dist(me.x, me.z, o.x, o.z) < C.TOUCH - 0.15) { const id = me.check; if (touch(m, seat, id, t)) me.check = 0; return face(me, unit(o.x - me.x, o.z - me.z)).map(() => 0); }
    else return face(me, steer(m, mu, me, seat, o.x, o.z, t));
  }
  if (t < me.clueUntil) {
    // Go where the thief was last seen, then try whatever stands closest to it.
    if (dist(me.x, me.z, me.cx, me.cz) > 2.2) return face(me, steer(m, mu, me, seat, me.cx, me.cz, t));
    me.clueUntil = 0;
    // Nobody is sure which one it was: the closest three are all suspects.
    const a = areaOf(mu, me.cx, me.cz);
    let pick = -1, d0 = 0;
    const tries = int(m, 5);
    for (let k = 0; k <= tries && k < 3; k++) {
      let best = -1, d1 = 5;
      for (const o of m.props) {
        if (areaOf(mu, o.x, o.z) !== a) continue;
        const d = dist(me.cx, me.cz, o.x, o.z);
        if (d > d0 && d < d1) { d1 = d; best = o.id; }
      }
      if (best < 0) break;
      pick = best; d0 = d1;
    }
    if (pick >= 0 && tries < 3) { me.check = pick; return [0, 0]; }
  }
  if (dist(me.x, me.z, me.px, me.pz) < 1.2) {
    // Patrol reached: sometimes check something here, then pick another room.
    if (next(m) < 0.15) {
      const a = areaOf(mu, me.x, me.z), here = m.props.filter((o) => areaOf(mu, o.x, o.z) === a);
      if (here.length) me.check = here[int(m, here.length)].id;
    }
    const a = mu.areas[int(m, mu.areas.length)];
    me.px = a.x + (next(m) - 0.5) * (a.x1 - a.x0) * 0.5; me.pz = a.z + (next(m) < 0.5 ? -1 : 1) * 1.6;
  }
  return face(me, steer(m, mu, me, seat, me.px, me.pz, t));
}

// --- Phones ------------------------------------------------------------------
// A phone's report of its own player. Returns whether the position was kept.
function report(m, seat, b, t) {
  const p = m.players[seat], mu = museumNamed(m.museum);
  if (!(m.phase === 'live' || m.phase === 'hide')) return false;
  if (Number.isFinite(b.fx) && Number.isFinite(b.fz)) { const [fx, fz] = unit(b.fx, b.fz); if (fx !== 0 || fz !== 0) { p.fx = fx; p.fz = fz; } }
  if (![b.x, b.z].every(Number.isFinite)) return false;
  const dt = Math.min(1500, Math.max(0, t - p.movedAt));
  p.movedAt = t;
  if (held(m, p, t)) { p.vx = p.vz = 0; return false; }
  const reach = (p.prop ? C.CREEP * 1.3 : C.REPORT_SPEED) * dt / 1000 + (p.prop ? 0.25 : C.REPORT_SLACK);
  let dx = b.x - p.x, dz = b.z - p.z;
  const d = sqrt(dx * dx + dz * dz);
  if (!clear(mu, p.x, p.z, b.x, b.z)) {
    // Round a corner: fine through the door between the two areas, otherwise slide along the wall.
    const k = areaOf(mu, p.x, p.z), n = areaOf(mu, b.x, b.z);
    const door = k === n ? null : mu.doors.find((o) => (o.a === k && o.b === n) || (o.a === n && o.b === k));
    if (!p.prop && door && dist(p.x, p.z, door.x, door.z) + dist(door.x, door.z, b.x, b.z) <= reach) { p.x = b.x; p.z = b.z; dx = dz = 0; }
  }
  if (d > reach) { dx = dx / d * reach; dz = dz / d * reach; }
  const slices = Math.max(1, Math.ceil(sqrt(dx * dx + dz * dz) / 0.25));
  for (let s = 0; s < slices; s++) { p.x += dx / slices; p.z += dz / slices; hitWalls(mu, p); }
  settle(m, mu, p, seat);
  const vx = Number.isFinite(b.vx) ? b.vx : 0, vz = Number.isFinite(b.vz) ? b.vz : 0, v = sqrt(vx * vx + vz * vz), cap = pace(p);
  p.vx = v > cap ? vx / v * cap : vx; p.vz = v > cap ? vz / v * cap : vz;
  carry(m, mu, p, seat, t);
  trail(p, t);
  return true;
}
// A guard's phone saw itself run into a thief. Accept it if they were that
// close at any point in the last REWIND ms, and the thief had not hidden first.
function claimCatch(m, seat, target, t) {
  const mu = museumNamed(m.museum), g = m.players[seat], p = m.players[target];
  if (m.phase !== 'live' || !p || g.role !== 'guard' || p.role !== 'thief' || p.prop || t < g.frozenUntil || t < g.caughtUntil) return false;
  const reach = (C.CATCH + C.CATCH_SLACK) ** 2;
  const places = p.trail.filter(([at]) => at >= t - C.REWIND).concat([[t, p.x, p.z]]);
  if (!places.some(([, x, z]) => (x - g.x) ** 2 + (z - g.z) ** 2 < reach && clear(mu, g.x, g.z, x, z))) return false;
  return catchThief(m, seat, target, t);
}
// What one seat may see. Thieves see everything. Guards see the exhibits (a
// disguised thief is just one of them) and only the thieves their side's
// torches, or a laser, show. Nothing at all until the hiding time is over.
function publicView(m, t, seat = -1) {
  const r2 = (v) => Math.round(v * 100) / 100, mu = museumNamed(m.museum);
  const over = m.phase === 'halfEnd' || m.phase === 'finished';
  const all = over || m.players[seat]?.role === 'thief';
  const quiet = new Set(['hide', 'drop', 'stock']);
  return {
    museum: m.museum, phase: m.phase, half: m.half, deadline: m.deadline, began: m.began, winner: m.winner, score: m.score, lost: m.lost,
    players: m.players.map((p, i) => {
      const o = { team: p.team, role: p.role, turned: p.turned, stolen: p.stolen, catches: p.catches, wrong: p.wrong };
      if (!all && p.role === 'thief' && (p.prop || m.phase === 'hide' || !seen(m, mu, p, t))) return { ...o, hidden: true };
      Object.assign(o, { x: r2(p.x), z: r2(p.z), vx: r2(p.vx), vz: r2(p.vz), fx: r2(p.fx), fz: r2(p.fz),
        frozen: Math.max(0, p.frozenUntil - t), caught: Math.max(0, p.caughtUntil - t), lit: Math.max(0, p.litUntil - t), grab: p.grab });
      if (all) o.prop = p.prop;
      if (i === seat) { o.propReady = Math.max(0, p.propReady - t); o.touchReady = Math.max(0, p.touchReady - t); }
      return o;
    }),
    props: !all && m.phase === 'hide' ? [] : m.props.slice().sort((a, b) => a.id - b.id).map((o) => ({ id: o.id, kind: o.kind, x: r2(o.x), z: r2(o.z), yaw: o.yaw, ...(all && o.seat >= 0 ? { seat: o.seat } : {}) })),
    loot: !all && m.phase === 'hide' ? [] : m.loot.map((o) => ({ id: o.id, room: o.room, kind: o.kind })),
    events: m.events.slice(-30).filter((e) => all || !quiet.has(e.kind)).map((e) => ({ ...e, x: r2(e.x), z: r2(e.z) })),
    standings: m.phase === 'finished' ? standings(m) : null,
  };
}
module.exports = { C, KINDS, create, advance, report, touch, claimCatch, disguise, reveal, publicView, standings, starPoints, museumNamed, areaOf, clear, sees, seen, laserOn, settle, copyOf };
