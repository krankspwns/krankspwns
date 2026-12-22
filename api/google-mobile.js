const google = require('../lib/mobile-google');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  try {
    if (req.method !== 'GET') return res.status(405).end();
    const url = req.query.start ? await google.start(req.query.start) : await google.callback(req);
    res.setHeader('Location', url);
    return res.status(302).end();
  } catch {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(400).end('Sign-in was cancelled or expired. Close this sheet and try again in the game.');
  }
};
