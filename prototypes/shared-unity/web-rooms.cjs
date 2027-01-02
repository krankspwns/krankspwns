#!/usr/bin/env node
// Isolated loopback host for the unchanged room handlers in api/. Unity room
// clients speak the same HTTP protocol as the web tables, so this lets a
// desktop player or a headless test exercise real rooms with the in-memory
// store. It never reads production storage, accounts or voice services.
//
//   node prototypes/shared-unity/web-rooms.cjs [--port N] [--owner-fixture] [--test-clock]
//
// Hidden Alliance and Last Laugh stay owner-only, exactly as in production,
// unless --owner-fixture is given. That flag opens the private titles inside
// this process only, the same way tests/all-games-fixture.js does for the
// repository's own room suites. Use it only for local tests.
const http = require('node:http');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const ROUTES = { 'hot-joker': 'hot-joker', 'joker-bomb': 'joker-bomb', 'museum-hide': 'museum-hide', bridge: 'bridge', game: 'game', 'last-train': 'last-train' };
const LIMIT = 64 * 1024;

function isolated(env = process.env) {
  return !Object.keys(env).some((k) => /REDIS|KV_REST|LIVEKIT|DATABASE_URL|STRIPE|GOOGLE_CLIENT|SESSION_SECRET/.test(k));
}

function createHost({ ownerFixture = false, testClock = false } = {}) {
  if (!isolated()) throw Error('Isolated local runs only. Remove storage, voice and account settings from the environment.');
  if (ownerFixture) require(path.join(ROOT, 'lib/game-access')).privateGames.length = 0;
  // Tests may move this process's clock forward through phase timers.
  let offset = 0;
  if (testClock) { const real = Date.now; Date.now = () => real() + offset; }
  const handlers = {};
  const load = (name) => handlers[name] ||= require(path.join(ROOT, 'api', ROUTES[name]));
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const name = url.pathname.replace(/^\/api\//, '');
    const reply = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    if (testClock && req.method === 'POST' && url.pathname === '/__clock') {
      const step = Number(url.searchParams.get('advance'));
      if (Number.isFinite(step) && step >= 0 && step <= 600000) offset += step;
      return reply(200, { offset });
    }
    if (!Object.hasOwn(ROUTES, name)) return reply(404, { error: 'Unknown room service.' });
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > (name === "last-train" ? 704 * 1024 : LIMIT)) req.destroy(); else chunks.push(c); });
    req.on('end', async () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      let status = 200, out = null;
      const shim = {
        setHeader(k, v) { if (!res.headersSent) res.setHeader(k, v); },
        status(s) { status = s; return this; },
        json(v) { out = v; },
      };
      const query = Object.fromEntries(url.searchParams);
      const fake = { method: req.method, url: req.url, query, headers: { ...req.headers, 'x-forwarded-for': 'loopback' }, body: raw || '{}' };
      try { await load(name)(fake, shim); }
      catch (error) { status = 500; out = { error: 'Something went wrong. Please try again.' }; console.error(error); }
      reply(status, out ?? { error: 'No reply.' });
    });
  });
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const portAt = args.indexOf('--port');
  const port = portAt >= 0 ? Number(args[portAt + 1]) : 0;
  const ownerFixture = args.includes('--owner-fixture');
  const testClock = args.includes('--test-clock');
  const server = createHost({ ownerFixture, testClock });
  server.listen(port, '127.0.0.1', () => {
    // The Unity launcher and tests read this exact line.
    console.log('WEB_ROOMS http://127.0.0.1:' + server.address().port + (ownerFixture ? ' owner-fixture' : ''));
  });
}

module.exports = { createHost, isolated, ROUTES };
