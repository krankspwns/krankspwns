// Google web OAuth for the system authentication sheet. The app holds the
// verifier for the final grant. The server holds Google's PKCE verifier.
const crypto = require('node:crypto');
const kv = require('./kv');
const P = require('./platform');
const redirect = 'https://krankspwns.vercel.app/api/google-mobile';
const random = () => crypto.randomBytes(32).toString('base64url');
const valid = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

async function begin(body, ip) {
  const c = body.consent;
  P.need(P.config().google && valid(body.challenge), 400, 'Invalid Google sign-in request.');
  P.need(c?.accepted === true && c.age === true && c.version === P.CONSENT_VERSION, 428, 'Review the privacy notice and confirm your age.');
  const nonce = await P.issueNonce(ip);
  await kv.set('mobile-start:' + body.challenge, {
    nonce, consent: { accepted:true, age:true, version:c.version },
  }, 300);
}

async function start(challenge) {
  P.need(valid(challenge), 400, 'Invalid request.');
  const pending = await kv.take('mobile-start:' + challenge);
  // Older launchers and Apple still use the original sheet.
  if (!pending) return '/?games=1&appLogin=1#auto=' + challenge;
  if (!process.env.GOOGLE_CLIENT_SECRET) {
    await kv.set('mobile-button:' + challenge, pending, 300);
    return '/google-button.html#' + challenge;
  }
  const state = random(), verifier = random();
  await kv.set('mobile-google:' + P.sha(state), { ...pending, challenge, verifier }, 300);
  const params = new URLSearchParams({
    client_id: P.config().google, redirect_uri: redirect, response_type: 'code',
    scope: 'openid', prompt: 'select_account', nonce: pending.nonce, state,
    code_challenge_method: 'S256',
    code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
  });
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + params;
}

async function finish(req, pending, idToken) {
  const { challenge, nonce, consent } = pending;
  const { code } = await P.login(req, { provider:'google', idToken, nonce, consent, challenge }, true);
  return 'krankspwns://auth/complete#state=' + challenge + '&code=' + code;
}

async function callback(req) {
  const { state, code } = req.query;
  P.need(typeof state === 'string' && /^[A-Za-z0-9_-]{43}$/.test(state), 400, 'Invalid state.');
  const pending = await kv.take('mobile-google:' + P.sha(state));
  P.need(pending && typeof code === 'string' && code.length && code.length < 4096 && process.env.GOOGLE_CLIENT_SECRET, 400, 'Sign-in expired.');
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(10000),
    body: new URLSearchParams({
      client_id:P.config().google, client_secret:process.env.GOOGLE_CLIENT_SECRET,
      code, code_verifier:pending.verifier, redirect_uri:redirect, grant_type:'authorization_code',
    }),
  });
  P.need(response.ok, 401, 'Google sign-in failed.');
  const token = await response.json();
  P.need(typeof token.id_token === 'string', 401, 'Google sign-in failed.');
  return finish(req, pending, token.id_token);
}

// Until the OAuth redirect is configured, use the existing Google JS client
// in a single-purpose page with no game assets, account UI, or session cookie.
async function button(req, body) {
  const { challenge, idToken } = body;
  P.need(valid(challenge), 400, 'Invalid request.');
  const key = 'mobile-button:' + challenge;
  const pending = idToken ? await kv.take(key) : await kv.get(key);
  P.need(pending, 401, 'Sign-in expired.');
  if (!idToken) return { clientId:P.config().google, nonce:pending.nonce };
  return { url:await finish(req, { ...pending, challenge }, idToken) };
}
module.exports = { begin, start, callback, button };
