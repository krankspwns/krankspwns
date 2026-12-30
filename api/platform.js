// Account endpoint: sign-in with Google or Apple, session, profile, shop and the PDPA rights (export and delete).
const P = require('../lib/platform');
const C = require('../lib/catalog');
const { need } = P;
const Gems = require('../lib/gems');
const mobileGoogle = require('../lib/mobile-google');

function sameOrigin(req) {
  const origin = req.headers?.origin; if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}
const clearCookie = (req) => P.cookie(req, '', 0);

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    need(['GET', 'POST'].includes(req.method), 405, 'Method not allowed.');
    const uid = await P.identify(req);
    if (req.method === 'GET') {
      const account = uid ? await P.getUser(uid) : null;
      if (uid && !account) res.setHeader('Set-Cookie', clearCookie(req));
      return res.status(200).json({ config: { ...P.config(), friends: true, privateGames: require('../lib/game-access').privateGames }, gems: Gems.catalog(), catalog: { ...C.PRICES, uses: C.GIFT_USES, avatars: C.AVATARS }, dailyCap: P.DAILY_EARN_CAP, account: account ? P.publicAccount(account) : null });
    }
    // state changes need our own header (a cross-site form cannot send it) and a same-site origin
    need(req.headers?.['x-kp'] === '1' && sameOrigin(req), 403, 'Request blocked.');
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const ip = String(req.headers?.['x-forwarded-for'] || 'local').split(',')[0].trim();
    const action = body.action;
    if (action === 'nonce') return res.status(200).json({ nonce: await P.issueNonce(ip) });
    if (action === 'beginAppGoogle') {
      await mobileGoogle.begin(body, ip);
      return res.status(200).json({ ready: true });
    }
    if (action === 'appGoogleButton') return res.status(200).json(await mobileGoogle.button(req, body));
    if (action === 'appLogin') return res.status(200).json(await P.login(req, body, true));
    if (action === 'login' || action === 'redeemAppCode') {
      if (action === 'redeemAppCode') need(!uid, 409, 'You are already signed in. Refresh the game.');
      const out = action === 'login' ? await P.login(req, body) : await P.redeemAppCode(body.code, ip, body.verifier);
      res.setHeader('Set-Cookie', P.cookie(req, out.tok, 30 * 86400));
      return res.status(200).json({ account: out.account, created: out.created });
    }
    if (action === 'logout') { await P.endSession(req); res.setHeader('Set-Cookie', clearCookie(req)); return res.status(200).json({ ok: true }); }
    need(uid, 401, 'Please sign in.');
    if (action === 'friends') return res.status(200).json(await require('../lib/friends').handle(uid,body));
    const idem = typeof body.requestId === 'string' && /^[a-zA-Z0-9_-]{16,80}$/.test(body.requestId) ? body.requestId : null;
    let user;
    if (action === 'gemCheckout') return res.status(200).json(await Gems.checkout(uid, body, idem, req.headers.host));
    if (action === 'gemConfirm') user = await Gems.confirm(uid, body.session);
    else if (action === 'gemBuy') {
      need(idem, 400, 'Please refresh and try again.');
      user = await Gems.purchase(uid, body.kind, body.key, idem);
    }
    else if (action === 'buy') { need(idem, 400, 'Please refresh and try again.'); user = await P.buy(uid, body.kind, String(body.key || ''), idem); }
    else if (action === 'equip') { user = await P.equip(uid, body.kind, body.key, idem); }
    else if (action === 'nick') { user = await P.setNick(uid, body.nick); }
    else if (action === 'logoutAll') { await P.signOutEverywhere(uid); res.setHeader('Set-Cookie', clearCookie(req)); return res.status(200).json({ ok: true }); }
    else if (action === 'export') { res.setHeader('Content-Disposition', 'attachment; filename="krankspwns-my-data.json"'); return res.status(200).json(await P.exportData(uid)); }
    else if (action === 'delete') {
      need(body.confirm === 'DELETE', 400, 'Type DELETE to confirm.');
      await P.deleteAccount(uid); res.setHeader('Set-Cookie', clearCookie(req)); return res.status(200).json({ ok: true });
    } else need(false, 400, 'Unknown action.');
    return res.status(200).json({ account: P.publicAccount(user || await P.getUser(uid)) });
  } catch (error) {
    if (error.type?.startsWith('Stripe')) return res.status(502).json({ error: 'Checkout is unavailable. Please try again.' });
    const status = error instanceof SyntaxError ? 400 : error.status || 500;
    if (status === 500) console.error(error.message);
    res.status(status).json({ error: status === 500 ? 'Something went wrong. Please try again.' : error.message, needConsent: error.needConsent || undefined });
  }
}
module.exports = handler;



