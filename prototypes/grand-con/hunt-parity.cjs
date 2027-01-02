#!/usr/bin/env node
// Plays bot-only Museum Hide and Seek matches with the room's rules
// (lib/museum-hide-rules.js) and with the Unity practice rules
// (Native/HuntRules.cs and HuntBots.cs), and checks that every disguise, catch,
// theft, alarm and position match.
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const R = require('../../lib/museum-hide-rules');
const project = path.join(__dirname, 'HuntTests/Hunt.csproj');
execFileSync('dotnet', ['build', project, '-nologo', '-v', 'q'], { stdio: 'ignore' });
const dll = path.join(__dirname, 'HuntTests/bin/Debug/net8.0/Hunt.dll');
const f6 = (v) => (Object.is(v, -0) ? 0 : v).toFixed(6);
function trace(n, museum, seed) {
  const m = R.create({ names: Array.from({ length: n }, (_, i) => 'P' + i), bots: Array(n).fill(true), seed, start: 0, museum });
  let out = '', last = 0, t = 0;
  while (m.phase !== 'finished' && t < 600000) {
    t += R.C.STEP; R.advance(m, t);
    for (const e of m.events) if (e.seq > last) { out += `${e.seq} ${e.t} ${e.kind} ${e.a} ${e.b} ${f6(e.x)} ${f6(e.z)}\n`; last = e.seq; }
    if (t % 5000 === 0) out += `at ${t} ${m.players.map((p) => f6(p.x) + ',' + f6(p.z)).join(' ')}\n`;
  }
  return out + `end ${t} ${m.winner} ${m.score.join(',')} ${R.standings(m).join(',')} ${m.players.map((p) => p.stolen + '/' + p.catches + '/' + p.wrong).join(',')} rng ${m.rng >>> 0}\n`;
}
let cases = 0, lines = 0;
for (const museum of ['plain', 'museum']) for (const n of [4, 6, 10, 12]) for (const seed of [1, 77, 4242]) {
  const js = trace(n, museum, seed);
  const cs = execFileSync('dotnet', [dll, 'trace', String(n), museum, String(seed)], { encoding: 'utf8' }).replace(/-0\.000000/g, '0.000000');
  if (js !== cs) {
    const a = js.split('\n'), b = cs.split('\n'), i = a.findIndex((l, k) => l !== b[k]);
    console.error(`Museum Hide and Seek rules differ (${museum}, ${n} players, seed ${seed}) at line ${i + 1}:\n room:  ${a[i]}\n unity: ${b[i]}`);
    process.exit(1);
  }
  cases++; lines += js.split('\n').length;
}
console.log(`Museum Hide and Seek room and Unity rules agree on ${cases} bot matches (${lines} events and positions)`);
