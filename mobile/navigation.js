const home = 'https://krankspwns.vercel.app/';

// Never send custom schemes from web content directly to installed apps.
function route(url) {
  if (typeof url !== 'string' || !/^https:\/\//i.test(url)) return 'block';
  try {
    const target = new URL(url);
    if (target.username || target.password) return 'block';
    return target.origin === new URL(home).origin ? 'game' : 'browser';
  } catch {
    return 'block';
  }
}

module.exports = { home, route };

// Only the fixed game origin and callback are allowed. The request contains
// a public challenge, never the verifier held in the initiating WebView.
const callback = 'krankspwns://auth/complete';
function signInRequest(url, data) {
  if (route(url) !== 'game' || typeof data !== 'string' || !/^login:[a-f0-9]{64}$/.test(data)) return null;
  const state = data.slice(6);
  return { state, url: home + '?games=1&appLogin=auto&challenge=' + state };
}

// WKWebView sends target=_blank through onOpenWindow even when its
// JavaScript messaging object is missing. Accept only the exact app URL.
function signInLink(url) {
  const prefix = home + '?games=1&appLogin=auto&challenge=';
  if (typeof url !== 'string' || !url.startsWith(prefix)) return null;
  return signInRequest(home, 'login:' + url.slice(prefix.length));
}

function signInResult(result, state) {
  if (result.type !== 'success' || typeof result.url !== 'string') return null;
  const prefix = callback + '#state=' + state + '&code=';
  const code = result.url.slice(prefix.length);
  return result.url.startsWith(prefix) && /^[A-Za-z0-9_-]{16}$/.test(code) ? code : null;
}

Object.assign(module.exports, { callback, signInRequest, signInLink, signInResult });
