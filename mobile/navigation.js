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
