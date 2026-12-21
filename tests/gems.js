// Offline payment fixtures. The Stripe SDK signs and verifies test webhook payloads.
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { randomUUID } = require('node:crypto');
for (const k of ['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL', 'GEM_MODE']) delete process.env[k];
const Gems = require('../lib/gems');
const P = require('../lib/platform');
const C = require('../lib/catalog');
const kv = require('../lib/kv');
const webhook = require('../api/gem-webhook');
const platform = require('../api/platform');
const cfg = { key: 'sk_test_fake', secret: 'whsec_example', currency: 'sgd', live: false, origin: 'https://shop.example' };
const stripe = Gems.stripe(cfg);
const uid = randomUUID();
const response = () => ({ setHeader() {}, status(code) { this.code = code; return this; }, json(data) { this.body = data; } });
async function send(charge, valid = true) {
  const payload = JSON.stringify({ id: 'evt_example', type: charge.amount_refunded ? 'charge.refunded' : 'charge.succeeded', data: { object: charge } });
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: valid ? cfg.secret : 'wrong' });
  const req = Object.assign(Readable.from([Buffer.from(payload)]), { method: 'POST', headers: { 'stripe-signature': signature } });
  const res = response();
  await webhook(req, res);
  return res.code;
}
async function run() {
  assert.equal(Gems.catalog().enabled, false);
  const req = { method: 'POST', headers: { 'x-kp': '1' }, body: { action: 'gemBuy', requestId: randomUUID(), kind: 'deck', key: 'seraph' } };
  const denied = response();
  await platform(req, denied);
  assert.equal(denied.code, 401);
  const user = { id: uid, ...C.emptyWallet(9000), v: 1 };
  await kv.set('acct:' + uid, user);
  assert.equal(P.publicAccount(user).gems, 0);
  await assert.rejects(P.buy(uid, 'deck', 'seraph', randomUUID()), {status:400});
  await assert.rejects(P.equip(uid, 'deck', 'seraph', randomUUID()), {status:409});
  await assert.rejects(Gems.purchase(uid, 'deck', 'seraph', randomUUID()), {status:409});
  assert.throws(() => Gems.checkoutParams(cfg, uid, 1, '/'), {status:400});
  const params = Gems.checkoutParams(cfg, uid, 500, '//elsewhere.example');
  assert.equal(params.line_items[0].price_data.unit_amount, 500);
  assert.equal(params.line_items[0].price_data.currency, 'sgd');
  assert.ok(params.success_url.startsWith(cfg.origin + '/reckoning.html#'));
  const charge = { id: 'ch_Example', object: 'charge', amount: 500, amount_captured: 500, amount_refunded: 0,
    paid: true, captured: true, currency: 'sgd', status: 'succeeded', livemode: false, metadata: params.payment_intent_data.metadata };
  for (const change of [{currency:'usd'}, {livemode:true}, {amount:1}, {paid:false}, {captured:false}]) {
    await assert.rejects(Gems.settle(cfg, {...charge, ...change}), {status:400});
  }
  Gems.configuration = () => cfg;
  const cookie = P.COOKIE_PLAIN + '=' + await P.createSession(user);
  async function post(body) {
    const out = response();
    await platform({ ...req, headers: { ...req.headers, cookie, host:'shop.example' }, body:{requestId:randomUUID(), ...body} },out);
    return out;
  }
  let session;
  Gems.stripe = () => ({
    webhooks: stripe.webhooks,
    checkout: { sessions: {
      async create(opts) { assert.deepEqual(opts, params); return { url:'https://checkout.stripe.com/test' }; },
      async retrieve() { return session; },
    } },
  });
  const initiated = await post({action:'gemCheckout', amount:500, path:'//elsewhere.example', uid:'fake', currency:'usd'});
  assert.equal(initiated.body.url, 'https://checkout.stripe.com/test');
  session = { metadata:{ uid: 'someone-else' }, status:'complete', payment_status:'paid', payment_intent:{latest_charge:charge} };
  const verify = () => post({ action:'gemConfirm', session:'cs_test_example' });
  assert.equal((await verify()).code,409);
  session.metadata.uid = uid;
  session.payment_status = 'unpaid';
  assert.equal((await verify()).code,409);
  session.payment_status = 'paid';
  assert.equal(await send(charge, false), 400);
  assert.equal((await P.getUser(uid)).gems, undefined);
  assert.deepEqual(await Promise.all([send(charge), send(charge)]), [200,200]);
  assert.equal((await P.getUser(uid)).gems, 500);
  assert.equal((await verify()).body.account.gems,500);
  // Every paid item rejects WP, including direct requests with a large guest balance.
  for (const [tier, groups] of Object.entries(C.royalTiers)) {
    for (const [kind, keys] of Object.entries(groups)) for (const key of keys) {
      assert.throws(() => C.buyInto(C.emptyWallet(99999), kind, key), /Royals|not for sale/);
      assert.equal(C.royalCost(kind, key), C.royalPrices[tier][kind]);
    }
  }
  const buyer = randomUUID();
  await kv.set('acct:' + buyer, { id:buyer, ...C.emptyWallet(700), gems:1300, v:1 });
  for (const [kind,key] of [['av','reaper'],['deck','eclipse'],['table','sovereign'],['bd','prism'],['acc','aureole'],['av','sunfox'],
    ...C.royalTiers.legendary.acc.map(key => ['acc',key]), ...C.royalTiers.legendary.bd.map(key => ['bd',key])]) {
    await Gems.purchase(buyer,kind,key,randomUUID());
    assert.equal((await P.equip(buyer,kind,key,randomUUID())).eq[kind],key);
  }
  const wallet = await P.getUser(buyer);
  assert.equal(wallet.gems,0);
  assert.equal(wallet.pts,700);
  const id = randomUUID();
  await Promise.all([Gems.purchase(uid,'table','seraph',id), Gems.purchase(uid,'table','seraph',id)]);
  await assert.rejects(Gems.purchase(uid,'deck','seraph',id), {status:409});
  await assert.rejects(Gems.purchase(uid,'table','seraph',randomUUID()), {status:409});
  // A signed-in call still pays the server price, even with forged client values.
  const res = await post({...req.body, price:0, gems:5000});
  assert.equal(res.code,200);
  assert.equal(res.body.account.gems,100);
  assert.equal(res.body.account.pts,9000);
  const race = await Promise.allSettled(['leviathan','solstice'].map(k => Gems.purchase(uid, 'deck', k, randomUUID())));
  assert.equal(race.filter(r => r.status === 'fulfilled').length, 1);
  const result = await P.equip(uid, 'table', 'seraph', randomUUID());
  assert.equal(result.eq.table,'seraph');
  assert.equal(result.pts, 9000);
  assert.equal(result.gems, 0);
  assert.equal(P.publicAccount(result).gemReceipts, undefined);
  await send({...charge,amount_refunded:200});
  await send({...charge,amount_refunded:100});
  await send(charge);
  assert.equal((await P.getUser(uid)).gems, 0);
  assert.deepEqual((await P.getUser(uid)).owned.deck, []);
  await send({...charge,amount_refunded:500});
  assert.equal((await P.getUser(uid)).eq.table, '');
  assert.deepEqual((await P.getUser(uid)).owned.table, []);
  await send({...charge,id:'ch_Second',amount_refunded:500});
  await send({...charge,id:'ch_Second'});
  assert.equal((await P.getUser(uid)).gems, 0);
  console.log('Gems: signed payments, separate wallets, refunds, retries and concurrent purchases passed');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
