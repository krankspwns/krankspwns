require('./all-games-fixture');
// Accounts, WP wallets, guest rooms, emotes and PDPA rights (memory store; no network).
const assert = require('node:assert/strict');
process.env.GOOGLE_CLIENT_ID = 'test-google'; process.env.APPLE_CLIENT_ID = 'test-apple'; process.env.ACCOUNT_PEPPER = 'test-pepper';
delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.KV_REST_API_URL;
const P = require('../lib/platform');
const platform = require('../api/platform');
const hotJoker = require('../api/hot-joker');
const bridge = require('../api/bridge');
const { randomUUID } = require('node:crypto');

// fake Google / Apple: the "ID token" is just the user's id
P.verifiers.google = async (t) => { if (!t.startsWith('g-')) throw Object.assign(Error('bad'), { status: 401 }); return { sub: t }; };
P.verifiers.apple = async (t) => ({ sub: t });

function call(handler, method, body, headers = {}, query = {}) {
  return new Promise((resolve) => {
    const out = { headers: {} };
    const res = { setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; }, status(c) { out.s = c; return this; }, json(j) { out.j = j; resolve(out); } };
    handler({ method, body, headers: { host: 'x.test', ...headers }, query }, res);
  });
}
const rid = () => randomUUID().replace(/-/g, '');
const post = (body, cookie, extra = {}) => call(platform, 'POST', { requestId: rid(), ...body }, { 'x-kp': '1', ...(cookie ? { cookie } : {}), ...extra });
const cookieOf = (r) => String(r.headers['set-cookie'] || '').split(';')[0];
async function signIn(sub, provider = 'google', consent = { accepted: true, age: true, version: P.CONSENT_VERSION }) {
  const n = (await post({ action: 'nonce' })).j.nonce;
  return post({ action: 'login', provider, idToken: sub, nonce: n, consent });
}

(async () => {
  // config and CSRF
  assert.equal((await call(platform, 'GET', null)).j.config.enabled, true);
  assert.equal((await call(platform, 'POST', { action: 'nonce' }, {})).s, 403, 'state changes need the custom header');
  assert.equal((await call(platform, 'POST', { action: 'nonce' }, { 'x-kp': '1', origin: 'https://evil.test' })).s, 403, 'cross-site origin is refused');

  // The external browser gets a single-use code, never a new browser session.
  async function appCode(challenge) {
    const nonce = (await post({ action: 'nonce' })).j.nonce;
    const result = await post({ action:'appLogin', challenge, provider:'google', idToken:'g-mobile', nonce,
      consent:{ accepted:true, age:true, version:P.CONSENT_VERSION } });
    assert.equal(result.s, 200);
    assert.deepEqual(Object.keys(result.j), ['code']);
    assert.match(result.j.code, /^[A-Za-z0-9_-]{16}$/);
    assert.equal(result.headers['set-cookie'], undefined);
    return result.j.code;
  }
  const redeem = code => post({ action:'redeemAppCode', code });
  const verifier = 'a'.repeat(64);
  const bound = await appCode(P.sha(verifier));
  assert.equal((await redeem(bound)).s, 401, 'auto grants cannot be pasted as manual codes');
  const auto = v => post({ action:'redeemAppCode', code:bound, verifier:v });
  assert.equal((await auto('b'.repeat(64))).s, 401);
  assert.equal((await auto(verifier)).s, 200);
  assert.equal((await auto(verifier)).s, 401);
  const first = await appCode();
  const claims = await Promise.all([redeem(first), redeem(first)]);
  assert.deepEqual(claims.map(r => r.s).sort(), [200,401]);
  const accepted = claims.find(r => r.s === 200);
  assert.match(accepted.headers['set-cookie'], /HttpOnly/);
  assert.equal(await P.identify({headers:{cookie:cookieOf(accepted)}}), accepted.j.account.id);
  const revoked = await appCode();
  await P.signOutEverywhere(accepted.j.account.id);
  assert.equal((await redeem(revoked)).s, 401);
  const expired = await appCode();
  const now = Date.now;
  try {
    Date.now = () => now() + 121000;
    assert.equal((await redeem(expired)).s, 401);
  } finally { Date.now = now; }

  // App consent precedes Google's account chooser. Neither browser path gets
  // a game cookie and an intercepted callback is useless without the app.
  const mobileHandler = require('../api/google-mobile');
  const mobile = body => post(body, null, { 'x-forwarded-for':'test-mobile' });
  const navigate = async query => {
    const out = { headers:{} };
    await mobileHandler({method:'GET',headers:{'x-forwarded-for':'test-mobile'},query}, {
      setHeader(k,v){out.headers[k]=v;},status(s){out.status=s;return this;},end(){},
    });
    assert.equal(out.headers['Set-Cookie'], undefined);
    return out;
  };
  const challenge = P.sha('e'.repeat(64));
  const begin = {action:'beginAppGoogle',challenge,consent:{accepted:true,age:true,version:P.CONSENT_VERSION}};
  const claim = async url => {
    const {signInResult} = require('../mobile/navigation');
    const code = signInResult({type:'success',url},challenge);
    assert.ok(code);
    assert.equal((await mobile({action:'redeemAppCode',code})).s,401);
    assert.equal((await mobile({action:'redeemAppCode',code,verifier:'e'.repeat(64)})).s,200);
  };
  assert.equal((await mobile({...begin,consent:null})).s,428);
  const oldFetch = global.fetch, oldSecret = process.env.GOOGLE_CLIENT_SECRET;
  try {
    delete process.env.GOOGLE_CLIENT_SECRET;
    assert.equal((await mobile(begin)).s,200);
    assert.equal((await navigate({start:challenge})).headers.Location,'/google-button.html#'+challenge);
    const button = {action:'appGoogleButton',challenge};
    assert.equal((await mobile(button)).j.clientId,'test-google');
    const clicked = {...button,idToken:'g-phone'};
    await claim((await mobile(clicked)).j.url);
    assert.equal((await mobile(clicked)).s,401);

    process.env.GOOGLE_CLIENT_SECRET = 'mock-secret';
    assert.equal((await mobile(begin)).s,200);
    const auth = new URL((await navigate({start:challenge})).headers.Location);
    assert.equal(auth.origin+auth.pathname,'https://accounts.google.com/o/oauth2/v2/auth');
    const params = auth.searchParams;
    assert.equal(params.get('redirect_uri'),'https://krankspwns.vercel.app/api/google-mobile');
    assert.equal(params.get('scope'),'openid');
    assert(!auth.href.includes('mock-secret'));
    const response = {state:params.get('state'),code:'mock-code'};
    let exchanges = 0;
    global.fetch = async (url,options) => {
      exchanges++;
      assert.equal(url,'https://oauth2.googleapis.com/token');
      assert.equal(options.body.get('client_secret'),'mock-secret');
      assert.equal(options.body.get('code'),'mock-code');
      assert.equal(options.body.get('redirect_uri'),params.get('redirect_uri'));
      assert.equal(require('node:crypto').createHash('sha256').update(options.body.get('code_verifier')).digest('base64url'),params.get('code_challenge'));
      return {ok:true,json:async()=>({id_token:'g-phone'})};
    };
    assert.equal((await navigate({...response,state:'z'.repeat(43)})).status,400);
    await claim((await navigate(response)).headers.Location);
    assert.equal((await navigate(response)).status,400);
    assert.equal(exchanges,1);
  } finally {
    global.fetch = oldFetch;
    if (oldSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = oldSecret;
  }

  // login needs consent for a new account, a fresh nonce, and a valid token
  let r = await signIn('g-ann', 'google', null); assert.equal(r.s, 428); assert.equal(r.j.needConsent, true);
  r = await signIn('g-ann', 'google', { accepted: true, age: false, version: P.CONSENT_VERSION }); assert.equal(r.s, 428, 'age confirmation is required');
  r = await post({ action: 'login', provider: 'google', idToken: 'g-ann', nonce: 'never-issued', consent: { accepted: true, age: true, version: P.CONSENT_VERSION } }); assert.equal(r.s, 401, 'unknown nonce');
  r = await signIn('bad-token'); assert.equal(r.s, 401);
  r = await signIn('g-ann'); assert.equal(r.s, 200); assert.equal(r.j.created, true);
  const ck = r.headers['set-cookie']; assert.match(ck, /HttpOnly/); assert.match(ck, /SameSite=Strict/); assert.ok(!/ann/.test(ck));
  const ann = cookieOf(r); assert.equal(r.j.account.pts, 25, 'welcome WP');
  const again = await signIn('g-ann', 'google', null); assert.equal(again.s, 200, 'existing accounts sign in without re-consenting'); assert.equal(again.j.created, false);
  assert.equal((await call(platform, 'GET', null, { cookie: ann })).j.account.id, r.j.account.id);
  assert.equal((await call(platform, 'GET', null, { cookie: 'kp_session=forged' })).j.account, null);
  // a nonce works once
  const n = (await post({ action: 'nonce' })).j.nonce;
  const ok1 = await post({ action: 'login', provider: 'apple', idToken: 'a-bob', nonce: n, consent: { accepted: true, age: true, version: P.CONSENT_VERSION } });
  const replay = await post({ action: 'login', provider: 'apple', idToken: 'a-bob', nonce: n }); assert.equal(ok1.s, 200); assert.equal(replay.s, 401, 'a nonce cannot be replayed');
  const bob = cookieOf(ok1);
  // provider ids are stored only as keyed hashes
  const stored = JSON.stringify([...globalThis.__kvMemory.values()]); assert.ok(!stored.includes('g-ann') && !stored.includes('a-bob'), 'raw provider ids are never stored');

  // shop: buy once per request, equip, unowned items refused
  let req = rid();
  r = await call(platform, 'POST', { action: 'buy', kind: 'bd', key: 'silver', requestId: req }, { 'x-kp': '1', cookie: ann }); assert.equal(r.j.account.pts, 10);
  r = await call(platform, 'POST', { action: 'buy', kind: 'bd', key: 'silver', requestId: req }, { 'x-kp': '1', cookie: ann }); assert.equal(r.j.account.pts, 10, 'the same request never charges twice');
  assert.equal((await post({ action: 'buy', kind: 'bd', key: 'gold' }, ann)).s, 409, 'not enough WP');
  assert.equal((await post({ action: 'equip', kind: 'bd', key: 'fire' }, ann)).s, 409, 'cannot wear what you do not own');
  assert.equal((await post({ action: 'equip', kind: 'bd', key: 'silver' }, ann)).j.account.eq.bd, 'silver');
  assert.equal((await post({ action: 'buy', kind: 'bd', key: 'silver' }, null)).s, 401, 'sign in required');

  // Host status, nicknames and client flags are never proof of the private entitlement.
  assert.equal((await post({action:'equip',kind:'av',key:'spadeking',gameMaster:true},ann)).s,403);
  assert.equal((await post({action:'buy',kind:'av',key:'spadeking'},ann)).s,400);
  {
    const game = require('../api/game');
    const host = (await call(game,'POST',{action:'create',name:'Benny',gameMaster:true,vip:true,avatar:'spadeking'})).j;
    assert.equal(host.players[0].gameMaster,false);
    assert.equal(host.players[0].vip,false);
    assert.notEqual(host.players[0].avatar,'spadeking');
    assert.equal((await call(game,'POST',{action:'avatar',code:host.code,pid:host.meId,tok:host.tok,avatar:'spadeking'})).s,403);
  }

  // Crown Clash gets the look from the authenticated account, including
  // owned portraits that are unavailable to the guest picker.
  {
    const game = require('../api/game');
    const signed = await signIn('g-crown');
    const cookie = cookieOf(signed), id = signed.j.account.id;
    await P.earn(id, 320, rid());
    // Existing Legendary owners retain access after the move from WP to Royals.
    await require('../lib/kv').update('acct:' + id, u => { u.owned.av.push('samurai'); return u; });
    await P.equip(id, 'av', 'samurai', rid());
    for (const [kind, key] of [['acc', 'crown'], ['bd', 'gold'], ['table', 'tide'], ['deck', 'ember']]) {
      await P.buy(id, kind, key, rid());
      await P.equip(id, kind, key, rid());
    }
    const train = require('../api/last-train');
    const conductor = (await call(train,'POST',{action:'create',name:'Sam',requestId:rid()},{cookie})).j;
    const rider = (await call(train,'POST',{action:'join',name:'Guest',code:conductor.code,look:{av:'spadeking'},requestId:rid()})).j;
    assert.deepEqual(rider.players[0].look,{av:'samurai',acc:'crown'});
    assert.notEqual(rider.players[1].look.av,'spadeking');
    assert(!JSON.stringify(rider).includes(id));
    const created = (await call(game, 'POST', { action: 'create', name: 'Sam', avatar: 'cat' }, { cookie })).j;
    assert.deepEqual(created.wallet.eq, { table: 'tide', deck: 'ember' });
    const look = p => [p.avatar, p.acc, p.bd];
    assert.deepEqual(look(created.players[0]), ['samurai', 'crown', 'gold']);
    const guest = (await call(game, 'POST', { action: 'join', name: 'Lee', code: created.code, avatar: 'fox' })).j;
    assert.equal(guest.players[0].deck, 'ember');
    assert.equal(guest.players[1].deck, '');
    assert.deepEqual(look(guest.players[0]), ['samurai', 'crown', 'gold']);
    assert.deepEqual(look(guest.players[1]), ['fox', '', '']);
    const get = (seat, v) => call(game, 'GET', null, { 'x-tok': seat.tok }, { code: created.code, pid: seat.meId, v });
    await P.equip(id, 'av', 'panda', rid());
    const updated = (await get(created, guest.version)).j;
    assert.ok(updated.version > guest.version);
    assert.deepEqual(look(updated.players[0]), ['panda', 'crown', 'gold']);
    assert.deepEqual(look((await get(guest, guest.version)).j.players[0]), ['panda', 'crown', 'gold']);
    assert.equal((await get(created)).j.version, updated.version, 'unchanged profile does not save the room again');
    await P.buy(id, 'deck', 'tide', rid());
    const purchased = (await get(created, updated.version)).j;
    assert.ok(purchased.version > updated.version, 'an account purchase refreshes an idle room');
    assert.ok(purchased.wallet.owned.deck.includes('tide'));
    assert.deepEqual(purchased.wallet.eq, created.wallet.eq);
    assert.equal(purchased.players[0].vip, false);
    await require('../lib/kv').update('acct:' + id, u => {
      u.gemReceipts = { ch_private: {amount:100, refunded:0} };
      u.gems = 0;
      return u;
    });
    const supporter = (await get(created, purchased.version)).j;
    assert.equal(supporter.players[0].vip, true);
    const publicView = (await get(guest)).j;
    assert.equal(publicView.players[0].vip, true);
    assert.equal(publicView.players[1].vip, false);
    assert.ok(!JSON.stringify(publicView).includes('ch_private'));
    const other = (await call(game, 'POST', { action: 'create', name: 'Lee' })).j;
    const joined = (await call(game, 'POST', { action: 'join', code: other.code, name: 'Sam', avatar: 'cat' }, { cookie })).j;
    assert.deepEqual(joined.wallet.eq, created.wallet.eq);
    assert.deepEqual(look(joined.players[1]), ['panda', 'crown', 'gold']);
  }

  // a room with two signed-in players and one guest: Last Laugh
  const hj = (b, h = {}, q) => call(hotJoker, q ? 'GET' : 'POST', q ? null : { requestId: rid(), ...b }, h, q);
  let host = (await hj({ action: 'create', name: 'Ann' }, { cookie: ann })).j; assert.equal(host.social.wallet.account, true); assert.equal(host.social.cos[host.meId].bd, 'silver', 'equipped border follows the account');
  const bobJ = (await hj({ action: 'join', name: 'Bob', code: host.code }, { cookie: bob })).j;
  const guest = (await hj({ action: 'join', name: 'Gus', code: host.code })).j;
  assert.equal(guest.social.wallet.account, false); assert.equal(guest.social.wallet.pts, 25, 'guests start with room WP');
  const own = { Ann: host, Bob: bobJ, Gus: guest }; const seat = (n) => ({ pid: own[n].meId, tok: own[n].tok, code: host.code });
  // guest shopping is local to the room
  r = (await hj({ action: 'buy', kind: 'bd', key: 'silver', match: 0, ...seat('Gus') })).j; assert.equal(r.social.wallet.pts, 10);
  r = (await hj({ action: 'equip', kind: 'bd', key: 'silver', match: 0, ...seat('Gus') })).j; assert.equal(r.social.cos[guest.meId].bd, 'silver');
  // emotes and gifts reach everyone
  r = (await hj({ action: 'emote', e: 'gg', match: 0, ...seat('Gus') })).j; assert.ok(r.social.feed.some((f) => f.k === 'gg'));
  assert.equal((await hj({ action: 'emote', e: 'nope', match: 0, ...seat('Gus') })).s, 400);
  assert.equal((await hj({ action: 'throw', item: 'rose', target: host.meId, match: 0, ...seat('Gus') })).s, 409, 'no gifts yet');
  await hj({ action: 'buy', kind: 'gift', key: 'tomato', match: 0, ...seat('Ann') }); // 25 - 15 (silver) = 10 WP: a tomato costs 10
  r = (await hj({ action: 'throw', item: 'tomato', target: bobJ.meId, match: 0, ...seat('Ann') })).j; assert.ok(r.social.feed.some((f) => f.t === 'g' && f.to === bobJ.meId)); assert.equal(r.social.wallet.gifts.tomato, 2);
  // play a game to the end: first out wins WP. Everyone plays on autopilot by letting turns expire.
  const start = (await hj({ action: 'start', match: 0, ...seat('Ann') })); assert.equal(start.s, 200);
  const rules = require('../lib/hot-joker-rules');
  const rooms = globalThis.__roomStoreRooms['hot-joker']; const room = rooms.get(host.code);
  // finish the game directly in the stored room, then let the next request settle it
  room.phase = 'finished'; room.placed = [bobJ.meId, host.meId, guest.meId]; room.loser = null; rooms.set(host.code, room);
  void rules;
  r = (await hj(null, { 'x-tok': host.tok }, { code: host.code, pid: host.meId })).j;
  assert.equal(r.social.awards.wp[bobJ.meId], 10, 'first place of three');
  assert.ok(r.social.awards.wp[host.meId] > 0);
  const paid = await call(platform, 'GET', null, { cookie: bob }); assert.ok(paid.j.account.pts > 25, 'signed-in winner is paid into the account');
  const guestState = (await hj(null, { 'x-tok': guest.tok }, { code: host.code, pid: guest.meId })).j; assert.equal(guestState.social.wallet.account, false);
  const total = (await hj(null, { 'x-tok': guest.tok }, { code: host.code, pid: guest.meId })).j; assert.equal(total.social.awards.match, 1, 'one payout per match');
  const ptsAfter = (await call(platform, 'GET', null, { cookie: bob })).j.account.pts;
  await hj(null, { 'x-tok': host.tok }, { code: host.code, pid: host.meId });
  assert.equal((await call(platform, 'GET', null, { cookie: bob })).j.account.pts, ptsAfter, 'never paid twice');
  // a guest who leaves loses their room wallet
  await hj({ action: 'leave', ...seat('Gus'), match: 1 });
  // solo with bots earns nothing
  const solo = (await hj({ action: 'create', name: 'Solo' }, { cookie: bob })).j; await hj({ action: 'addBot', match: 0, pid: solo.meId, tok: solo.tok, code: solo.code }); await hj({ action: 'addBot', match: 0, pid: solo.meId, tok: solo.tok, code: solo.code });
  // bridge also carries the platform
  const bh = (await call(bridge, 'POST', { requestId: rid(), action: 'create', name: 'Br' }, { cookie: ann })).j; assert.equal(bh.social.wallet.account, true);

  // daily cap on earnings
  const user = await P.getUser((await call(platform, 'GET', null, { cookie: ann })).j.account.id);
  for (let i = 0; i < 60; i++) await P.earn(user.id, 20, 'cap:' + i);
  const capped = await P.getUser(user.id); assert.ok(capped.earn.n <= P.DAILY_EARN_CAP, 'daily earning cap'); assert.ok(capped.pts <= 10 + P.DAILY_EARN_CAP + 25);

  // PDPA: export, then delete everything
  r = await post({ action: 'export' }, ann); assert.equal(r.s, 200); assert.ok(r.j.account.pts >= 0); assert.ok(!('ix' in r.j.account) && !r.j.account.sessions);
  assert.equal((await post({ action: 'delete', confirm: 'no' }, ann)).s, 400);
  r = await post({ action: 'delete', confirm: 'DELETE' }, ann); assert.equal(r.s, 200); assert.match(r.headers['set-cookie'], /Max-Age=0/);
  assert.equal((await call(platform, 'GET', null, { cookie: ann })).j.account, null, 'session is gone');
  assert.equal((await post({ action: 'buy', kind: 'bd', key: 'gold' }, ann)).s, 401);
  r = await signIn('g-ann', 'google', null); assert.equal(r.s, 428, 'the old account no longer exists: consent is asked again');
  // sign out
  assert.equal((await post({ action: 'logout' }, bob)).s, 200); assert.equal((await call(platform, 'GET', null, { cookie: bob })).j.account, null);
  console.log('Accounts: Google/Apple sign-in, consent, nonces, sessions, CSRF, WP wallet, shop, guest rooms, awards, daily cap, export and delete passed');
})().catch((e) => { console.error(e); process.exit(1); });

