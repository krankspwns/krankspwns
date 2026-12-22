const { test } = require('node:test');
const assert = require('node:assert/strict');
const { home, route } = require('./navigation');

test('room invites and game changes stay in the same webview', () => {
  for (const path of ['', '?room=ABCDE', 'reckoning.html', 'last-train.html', '?games=1']) {
    assert.equal(route(home + path), 'game');
  }
});

test('separate external sites from game storage', () => {
  for (const url of ['https://checkout.stripe.com/pay', 'https://krankspwns.vercel.app.example.org', 'https://krankspwns.vercel.app:8080']) {
    assert.equal(route(url), 'browser');
  }
});

test('reject malformed URLs, credentials and non-HTTPS schemes', () => {
  for (const url of [null, '', 'https://', 'https://a@b.com/', 'http://example.com', 'file:///data', 'javascript:void(0)', 'intent://x']) {
    assert.equal(route(url), 'block');
  }
});

test('app sign-in accepts only this game, callback and pending request', () => {
  const { callback, signInRequest, signInLink, signInResult } = require('./navigation');
  const state = 'a'.repeat(64);
  const request = 'login:' + state;
  assert.equal(signInRequest(home, request).url, home + '?games=1&appLogin=auto&challenge=' + state);
  const link = signInRequest(home, request).url;
  assert.deepEqual(signInLink(link), signInRequest(home, request));
  assert.equal(signInLink(link.replace(home, 'https://example.org/')), null);
  assert.equal(signInLink(link + '&redirect=other'), null);
  assert.equal(signInLink(home + '?games=1&appLogin=1'), null);
  assert.equal(signInRequest('https://other.example', request), null);
  assert.equal(signInRequest(home, request + '&redirect=elsewhere'), null);
  const url = callback + '#state=' + state + '&code=only-a-test-code';
  const result = { type:'success', url };
  assert.equal(signInResult(result, state), 'only-a-test-code');
  assert.equal(signInResult(result, 'b'.repeat(64)), null);
  assert.equal(signInResult({...result, type:'cancel'}, state), null);
  assert.equal(signInResult({...result, url:'other:' + url}, state), null);
  assert.equal(signInResult({...result, url:url + 'extra'}, state), null);
});
