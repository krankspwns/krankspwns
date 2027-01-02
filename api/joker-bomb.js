// Joker Bomb rooms: the new Last Laugh, a 3D tag game for 3 to 10 players.
// The rules live in lib/joker-bomb-rules.js; this file only seats people.
const crypto = require("node:crypto");
const { createRoomApi, need } = require("../lib/room-api");
const R = require("../lib/joker-bomb-rules");

const seatOf = (room, id) => (room.bomb?.ids || []).indexOf(id);
// Someone who leaves mid-match keeps running as a bot, so the round goes on.
function sync(room) {
  const m = room.bomb;
  if (!m) return;
  room.players.forEach((p) => {
    const seat = seatOf(room, p.id);
    if (seat >= 0 && p.departed && !m.players[seat].bot) { m.players[seat].bot = true; m.players[seat].remote = false; }
  });
}
const api = createRoomApi({
  ns: "joker-bomb",
  min: 3,
  max: 10,
  init(room) {
    room.settings = { arena: "casino", rounds: R.C.ROUNDS };
  },
  settings(room, body) {
    if (body.arena !== undefined) {
      need(R.ARENAS.includes(body.arena), 400, "Choose one of the arenas.");
      room.settings = { ...room.settings, arena: body.arena };
    }
    if (body.rounds !== undefined) {
      need(R.LENGTHS.includes(body.rounds), 400, "Choose 1, 3 or 5 rounds.");
      room.settings = { ...room.settings, rounds: body.rounds };
    }
  },
  start(room) {
    const now = Date.now();
    room.match = (room.match || 0) + 1;
    room.phase = "playing";
    room.bomb = R.create({
      names: room.players.map((p) => p.name), bots: room.players.map((p) => !!p.bot),
      seed: crypto.randomInt(2 ** 31), start: now - (now % R.C.STEP), arena: room.settings.arena, rounds: room.settings.rounds ?? R.C.ROUNDS,
    });
    room.bomb.ids = room.players.map((p) => p.id);
  },
  tick(room) {
    if (room.phase !== "playing" || !room.bomb) return false;
    sync(room);
    R.advance(room.bomb, Date.now());
    if (room.bomb.phase === "finished") room.phase = "finished";
    return true;
  },
  results: (room) => {
    const order = R.standings(room.bomb);
    return order.map((seat, place) => ({ id: room.bomb.ids[seat], place: place + 1 }));
  },
  actions: {
    // One request carries a runner's position, a press of Pass and anything
    // thrown from the stands. It never fails for being late: a stale report is
    // simply ignored, so a slow phone never shows an error mid-chase.
    move(room, p, body) {
      const m = room.bomb, seat = seatOf(room, p.id), now = Date.now();
      if (room.phase !== "playing" || !m || seat < 0) return;
      if (typeof body.pick === "string") R.pick(m, seat, body.pick, now);
      if (body.dodge === true) R.dodge(m, seat, Number(body.vx) || 0, Number(body.vz) || 0, now);
      R.report(m, seat, body, now);
      // Before a press of Pass, so a long arm reaches at once.
      if (body.power === true) R.usePower(m, seat, now);
      // Only a press passes the Joker. Running into someone never does.
      if (typeof body.tag === "string" && body.press === true) {
        const target = seatOf(room, body.tag);
        if (target >= 0) R.claimTag(m, seat, target, now, body.seen);
      } else if (body.miss === true) R.miss(m, seat, now);
      if ((body.toss === "pie" || body.toss === "peel") && Number.isFinite(body.tx) && Number.isFinite(body.tz))
        R.throwAt(m, seat, body.toss, body.tx, body.tz, now);
    },
  },
  // Each phone hears of its own secret card and nobody else's.
  view(room, me) {
    if (!room.bomb) return { bomb: null };
    return { bomb: { ids: room.bomb.ids, ...R.publicView(room.bomb, Date.now(), seatOf(room, me.id)) } };
  },
});
module.exports = api.handler;
module.exports._rules = R;
