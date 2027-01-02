// Museum Hide and Seek rooms: the new Grand Con, for 4 to 12 players.
// The rules live in lib/museum-hide-rules.js; this file only seats people.
const crypto = require("node:crypto");
const { createRoomApi, need } = require("../lib/room-api");
const R = require("../lib/museum-hide-rules");

const seatOf = (room, id) => (room.hunt?.ids || []).indexOf(id);
const WATCH = ["Dusty", "Lantern", "Echo", "Velvet"];
// Someone who leaves mid-match plays on as a bot, so the teams stay even.
function sync(room) {
  const m = room.hunt;
  if (!m) return;
  room.players.forEach((p) => {
    const seat = seatOf(room, p.id);
    if (seat >= 0 && p.departed && !m.players[seat].bot) { m.players[seat].bot = true; m.players[seat].remote = false; }
  });
}
const api = createRoomApi({
  ns: "museum-hide",
  min: 3,
  max: 12,
  init(room) {
    room.settings = { museum: "museum" };
  },
  settings(room, body) {
    if (body.museum !== undefined) {
      need(["plain", "museum"].includes(body.museum), 400, "Choose the test rooms or the museum at night.");
      room.settings = { ...room.settings, museum: body.museum };
    }
  },
  start(room) {
    need(room.players.length >= 3, 409, "You need at least three players.");
    // Two even teams: a bot takes the last place when the count is odd.
    if (room.players.length % 2) {
      const taken = new Set(room.players.map((p) => p.name));
      const name = WATCH.map((n) => n + " [Bot]").find((n) => !taken.has(n)) || "Night watch [Bot]";
      room.players.push({ id: crypto.randomUUID(), name, tokenHash: crypto.randomBytes(32).toString("hex"), bot: true });
    }
    const now = Date.now();
    room.match = (room.match || 0) + 1;
    room.phase = "playing";
    room.hunt = R.create({
      names: room.players.map((p) => p.name), bots: room.players.map((p) => !!p.bot),
      seed: crypto.randomInt(2 ** 31), start: now - (now % R.C.STEP), museum: room.settings.museum,
    });
    room.hunt.ids = room.players.map((p) => p.id);
  },
  tick(room) {
    if (room.phase !== "playing" || !room.hunt) return false;
    sync(room);
    R.advance(room.hunt, Date.now());
    if (room.hunt.phase === "finished") room.phase = "finished";
    return true;
  },
  // Winners place first together. A draw gives everyone first place.
  results: (room) => R.standings(room.hunt).map((seat) => ({
    id: room.hunt.ids[seat], place: room.hunt.winner < 0 || room.hunt.players[seat].team === room.hunt.winner ? 1 : 2,
  })),
  actions: {
    // One request carries a player's position and anything they just did. It
    // never fails for being late: a stale report is simply ignored, so a slow
    // phone never shows an error mid-chase.
    move(room, p, body) {
      const m = room.hunt, seat = seatOf(room, p.id), now = Date.now();
      if (room.phase !== "playing" || !m || seat < 0) return;
      R.report(m, seat, body, now);
      if (body.act === "hide") R.disguise(m, seat, now);
      else if (body.act === "drop") R.reveal(m, seat, now);
      if (Number.isInteger(body.touch)) R.touch(m, seat, body.touch, now);
      if (typeof body.grabbed === "string") {
        const target = seatOf(room, body.grabbed);
        if (target >= 0) R.claimCatch(m, seat, target, now);
      }
    },
  },
  view(room, me) {
    if (!room.hunt) return { hunt: null };
    return { hunt: { ids: room.hunt.ids, ...R.publicView(room.hunt, Date.now(), seatOf(room, me.id)) } };
  },
});
module.exports = api.handler;
module.exports._rules = R;
