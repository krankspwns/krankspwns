#!/usr/bin/env node
// Plays bot-only Joker Bomb matches with the room's rules (lib/joker-bomb-rules.js)
// and with the Unity practice rules (Native/BombRules.cs), and checks that every
// pass, blast, pie, slip, jump and the final standings match event for event.
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const R = require('../../lib/joker-bomb-rules');
const project = path.join(__dirname, 'BombTests/Bomb.csproj');
execFileSync('dotnet', ['build', project, '-nologo', '-v', 'q'], { stdio: 'ignore' });
const dll = path.join(__dirname, 'BombTests/bin/Debug/net8.0/Bomb.dll');
const f6 = (v) => (Object.is(v, -0) ? 0 : v).toFixed(6);
function trace(n, arena, seed) {
  const m = R.create({ names: Array.from({ length: n }, (_, i) => 'P' + i), bots: Array(n).fill(true), seed, start: 0, arena, rounds: 5 });
  m.players.forEach((p) => { p.remote = false; });
  let out = '', last = 0, t = 0;
  while (m.phase !== 'finished' && t < 600000) {
    t += R.C.STEP; R.advance(m, t);
    for (const e of m.events) if (e.seq > last) { out += `${e.seq} ${e.t} ${e.kind} ${e.a} ${e.b} ${f6(e.x)} ${f6(e.z)}\n`; last = e.seq; }
  }
  return out + `end ${t} ${R.standings(m).join(',')} ${m.players.map((p) => p.wins + '/' + p.points).join(',')} rng ${m.rng >>> 0}\n`;
}
let cases = 0, lines = 0;
for (const arena of ['ring', 'circus']) for (const n of [3, 5, 7, 10]) for (const seed of [1, 77, 4242]) {
  const js = trace(n, arena, seed);
  const cs = execFileSync('dotnet', [dll, 'trace', String(n), arena, String(seed)], { encoding: 'utf8' }).replace(/-0\.000000/g, '0.000000');
  if (js !== cs) {
    const a = js.split('\n'), b = cs.split('\n'), i = a.findIndex((l, k) => l !== b[k]);
    console.error(`Joker Bomb rules differ (${arena}, ${n} seats, seed ${seed}) at line ${i + 1}:\n room:  ${a[i]}\n unity: ${b[i]}`);
    process.exit(1);
  }
  cases++; lines += js.split('\n').length;
}
console.log(`Joker Bomb room and Unity rules agree on ${cases} bot matches (${lines} events)`);
