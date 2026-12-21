// Paid cosmetics have a separate catalogue. WP and guest purchase paths never see these prices.
const kv = require('./kv');
const P = require('./platform');
const packs = [100, 500, 1000];
// Retain the original storage fields and Stripe identifiers for previous orders and callbacks.
const { royalTiers: tiers, royalPrices, royalCost } = require('./catalog');

function configuration() {
  const { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret, GEM_ORIGIN: origin,
    GEM_MODE: mode } = process.env;
  if (!['test', 'live'].includes(mode) || !key?.startsWith('sk_' + mode + '_') ||
      !secret?.startsWith('whsec_')) return;
  if (process.env.VERCEL_ENV && (mode === 'live') !== (process.env.VERCEL_ENV === 'production')) return;
  if (!(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) ||
      !(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN)) return;
  try {
    const url = new URL(origin);
    if (url.origin !== origin || url.protocol !== 'https:') return;
    return { key, secret, origin, currency: 'sgd', live: mode === 'live' };
  } catch { return; }
}
function catalog() {
  const cfg = configuration();
  return { packs, tiers, royalPrices, finishes: tiers.immortal.deck, prices: royalPrices.immortal, enabled: !!cfg, test: cfg?.live === false,
    currency: 'SGD' };
}
function stripe(cfg) {
  const Stripe = require('stripe');
  return new Stripe(cfg.key, { timeout: 8000, maxNetworkRetries: 1 });
}
function checkoutParams(cfg, uid, amount, path) {
  P.need(packs.includes(amount), 400, 'Choose a Royals pack.');
  const page = ['/', '/index.html', '/reckoning.html', '/bridge.html', '/last-train.html', '/hot-joker.html',
    '/grand-con.html', '/grand-heist.html'].includes(path) ? path : '/reckoning.html';
  const metadata = { product: 'crown-gems-v1', uid, gems: String(amount), origin: cfg.origin };
  return {
    mode: 'payment', payment_method_types: ['card'],
    line_items: [{ quantity: 1, price_data: { currency: cfg.currency, unit_amount: amount,
      product_data: { name: amount + ' Royals', description: 'Cosmetic items only · No cash value' } } }],
    payment_intent_data: { metadata }, metadata,
    success_url: cfg.origin + page + '#gems={CHECKOUT_SESSION_ID}',
    cancel_url: cfg.origin + page + '#gems=cancel',
  };
}
async function checkout(uid, body, idem, host) {
  const cfg = module.exports.configuration();
  P.need(cfg && new URL(cfg.origin).host === host, 503, 'Royals checkout is unavailable.');
  P.need(idem, 400, 'Please refresh and try again.');
  P.need(await kv.hit('gem-checkout:' + uid, 60) <= 8, 429, 'Please wait before trying again.');
  const params = checkoutParams(cfg, uid, body.amount, body.path);
  const session = await module.exports.stripe(cfg).checkout.sessions.create(params, { idempotencyKey: 'gems:' + uid + ':' + idem });
  return { url: session.url };
}

// Only signed Stripe charge events or a server-side retrieval may reach this function.
// Keep one permanent receipt per charge on the same atomic document as the balance.
// Cumulative refunds can arrive before the success event or in any order.
async function settle(cfg, charge) {
  const m = charge?.metadata;
  if (m?.product !== 'crown-gems-v1' || m.origin !== cfg.origin) return;
  const amount = Number(m.gems);
  P.need(charge.object === 'charge' && /^ch_[A-Za-z0-9]+$/.test(charge.id) && m.uid &&
    charge.livemode === cfg.live && charge.paid && charge.captured && charge.status === 'succeeded' &&
    charge.currency === cfg.currency && packs.includes(amount) && charge.amount === amount &&
    charge.amount_captured === amount && Number.isInteger(charge.amount_refunded) &&
    charge.amount_refunded >= 0 && charge.amount_refunded <= amount, 400, 'Invalid Royals payment.');
  return kv.update('acct:' + m.uid, user => {
    if (!user) return; // never recreate a deleted account
    const receipts = user.gemReceipts ||= {};
    const previous = receipts[charge.id];
    if (previous && previous.refunded >= charge.amount_refunded) return;
    const refunded = charge.amount_refunded;
    user.gems = (user.gems || 0) + (previous ? previous.refunded : amount) - refunded;
    receipts[charge.id] = { amount, refunded, currency: charge.currency, created: charge.created };
    // Use unspent Royals first. Reverse the newest unlocks only as far as needed,
    // returning any excess to the wallet. Never debit WP or a payment method.
    if (user.gems < 0) {
      const orders = Object.values(user.gemOrders || {}).reverse().filter(o => !o.reversed);
      for (const order of orders) {
        const [kind, key] = order.item.split(':');
        user.owned[kind] = user.owned[kind].filter(k => k !== key);
        if (user.eq[kind] === key) user.eq[kind] = '';
        order.reversed = Date.now();
        user.gems += order.cost;
        if (user.gems >= 0) break;
      }
    }
    return user;
  });
}
async function confirm(uid, id) {
  const cfg = module.exports.configuration();
  P.need(cfg && typeof id === 'string' && /^cs_(test|live)_[a-zA-Z0-9]{1,200}$/.test(id), 400, 'Invalid checkout.');
  P.need(await kv.hit('gem-confirm:' + uid, 60) <= 12, 429, 'Please try again later.');
  const session = await module.exports.stripe(cfg).checkout.sessions.retrieve(id, { expand: ['payment_intent.latest_charge'] });
  const charge = session.payment_intent?.latest_charge;
  P.need(session.metadata?.uid === uid && charge?.metadata?.uid === uid &&
    session.payment_status === 'paid' && session.status === 'complete', 409, 'Payment has not been confirmed.');
  const user = await settle(cfg, charge);
  P.need(user, 409, 'Payment has not been confirmed.');
  return user;
}
async function purchase(uid, kind, key, idem) {
  const cost = typeof kind === 'string' && royalCost(kind, key);
  P.need(cost, 400, 'Unknown Royals item.');
  return kv.update('acct:' + uid, user => {
    P.need(user, 404, 'Account not found.');
    const owned = user.owned[kind] ||= [];
    if (user.gemOrders?.[idem]) {
      P.need(user.gemOrders[idem].item === kind + ':' + key, 409, 'Request already used.');
      P.need(!user.gemOrders[idem].reversed, 409, 'This order was refunded.');
      return;
    }
    P.need(!owned.includes(key), 409, 'You already own that.');
    P.need((user.gems || 0) >= cost, 409, 'Not enough Royals.');
    user.gems -= cost;
    owned.push(key);
    (user.gemOrders ||= {})[idem] = { item: kind + ':' + key, cost, at: Date.now() };
    return user;
  });
}
module.exports = { configuration, catalog, stripe, checkoutParams, checkout, settle, confirm, purchase };
