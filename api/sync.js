// Đồng bộ dữ liệu Register DV02.3 giữa các máy – lưu trong Upstash Redis (Vercel Storage).
const COLS = ['regedits', 'ncredits', 'regsets', 'ncrset', 'tiendo', 'settings'];
const ID = /^[A-Za-z0-9._~:@+-]{1,200}$/;
function env() {
  const e = process.env, k = Object.keys(e);
  const url = e.KV_REST_API_URL || e.UPSTASH_REDIS_REST_URL || e[k.find(x => /REST_API_URL$|REDIS_REST_URL$/.test(x))];
  const tok = e.KV_REST_API_TOKEN || e.UPSTASH_REDIS_REST_TOKEN || e[k.find(x => /REST_API_TOKEN$|REDIS_REST_TOKEN$/.test(x) && !/READ_ONLY/.test(x))];
  return { url, tok };
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { url, tok } = env();
  if (!url || !tok) return res.status(503).json({ configured: false });
  const PIN = process.env.APP_PIN;
  if (PIN && String(req.headers['x-app-pin'] || '') !== String(PIN)) return res.status(401).json({ error: 'pin' });
  const redis = async cmds => {
    const r = await fetch(url.replace(/\/$/, '') + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
    if (!r.ok) throw new Error('Redis HTTP ' + r.status);
    return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
  };
  try {
    if (req.method === 'GET') {
      const [ver] = await redis([['GET', 'ver']]);
      const v = +ver || 0;
      if (req.query && req.query.v !== undefined && +req.query.v === v) return res.status(200).json({ ver: v, same: true });
      const out = await redis(COLS.map(c => ['HGETALL', 'c:' + c]));
      const data = {};
      COLS.forEach((c, i) => { const a = out[i] || [], o = {}; for (let j = 0; j < a.length; j += 2) { try { o[a[j]] = JSON.parse(a[j + 1]); } catch (e) {} } data[c] = o; });
      return res.status(200).json({ ver: v, data });
    }
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const items = Array.isArray(b.items) ? b.items : [b];
      if (!items.length || items.length > 500) return res.status(400).json({ error: 'items' });
      const cmds = [];
      for (const it of items) {
        const [c, id, extra] = String(it.path || '').split('/');
        if (!COLS.includes(c) || !ID.test(id || '') || extra !== undefined || !it.data || typeof it.data !== 'object') return res.status(400).json({ error: 'path' });
        cmds.push(['HSET', 'c:' + c, id, JSON.stringify(it.data)]);
      }
      cmds.push(['INCR', 'ver']);
      const o = await redis(cmds);
      return res.status(200).json({ ver: o[o.length - 1] });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
};
