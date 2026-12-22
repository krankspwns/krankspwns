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
