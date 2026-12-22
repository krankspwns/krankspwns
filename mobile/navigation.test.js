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

test('landscape stays upright in a wide window and fills a portrait Expo Go host sideways', () => {
  const { gameFrame } = require('./landscape');
  for (const [width, height] of [[390,763],[393,759],[768,1004],[320,567.5]]) {
    const frame = gameFrame(width, height);
    assert.equal(frame.width, height);
    assert.equal(frame.height, width);
    assert.equal(frame.left + frame.width / 2, width / 2);
    assert.equal(frame.top + frame.height / 2, height / 2);
    assert.deepEqual(frame.transform, [{rotate:'90deg'}]);
    assert.deepEqual(gameFrame(height,width), {width:height,height:width});
  }
});

test('controls respect the cutout in native and rotated landscape', () => {
  const { gameInsets } = require('./landscape');
  const landscape = { left: 59, right: 59, top: 0, bottom: 21 };
  assert.deepEqual(gameInsets(landscape, false), landscape);
  assert.deepEqual(gameInsets({ left: 0, right: 0, top: 59, bottom: 34 }, true),
    { left: 59, right: 34, top: 0, bottom: 0 });
});
