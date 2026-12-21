const Gems = require('../lib/gems');

async function webhook(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const cfg = Gems.configuration();
  if (!cfg) return res.status(503).json({ ok: false });
  let event;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 512 * 1024) return res.status(413).json({ ok: false });
      chunks.push(Buffer.from(chunk));
    }
    event = Gems.stripe(cfg).webhooks.constructEvent(Buffer.concat(chunks), req.headers['stripe-signature'], cfg.secret);
  } catch { return res.status(400).json({ ok: false }); }
  try {
    if (['charge.succeeded', 'charge.refunded'].includes(event.type)) await Gems.settle(cfg, event.data.object);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('Gem payment failed', event.id, e.status || 500);
    return res.status(500).json({ ok: false });
  }
}
module.exports = webhook;
module.exports.config = { api: { bodyParser: false } };
