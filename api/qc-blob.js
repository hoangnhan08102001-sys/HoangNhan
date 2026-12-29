// Lưu tệp (ảnh / PDF mặt bằng, ảnh hiện trường) cho trang Theo dõi đổ bê tông – Upstash Redis, chia thành nhiều phần.
// POST   /api/qc-blob  {id, i, n, type, name, b64}  (cần PIN) – ghi phần thứ i trên n phần
// GET    /api/qc-blob?id=<id>   (cũng phục vụ qua /_blob/<id>) – trả nguyên tệp
// DELETE /api/qc-blob?id=<id>   (cần PIN)
const ID = /^[a-f0-9]{16,64}$/;
const A = require('./_auth');
function env() {
  const e = process.env, k = Object.keys(e);
  const url = e.KV_REST_API_URL || e.UPSTASH_REDIS_REST_URL || e[k.find(x => /REST_API_URL$|REDIS_REST_URL$/.test(x))];
  const tok = e.KV_REST_API_TOKEN || e.UPSTASH_REDIS_REST_TOKEN || e[k.find(x => /REST_API_TOKEN$|REDIS_REST_TOKEN$/.test(x) && !/READ_ONLY/.test(x))];
  return { url, tok };
}
module.exports = async (req, res) => {
  const { url, tok } = env();
  if (!url || !tok) return res.status(503).json({ configured: false });
  const redis = async cmds => {
    const r = await fetch(url.replace(/\/$/, '') + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
    if (!r.ok) { let m = ''; try { m = (await r.text()).replace(/\s+/g, ' ').slice(0, 200); } catch (_) {} throw new Error('Redis HTTP ' + r.status + (m ? ' – ' + m : '')); }
    return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
  };
  const PIN = process.env.APP_PIN;
  const pinOk = () => !PIN || String(req.headers['x-app-pin'] || '') === String(PIN);
  try {
    const id = String((req.query && req.query.id) || '').toLowerCase();
    if (req.method === 'GET') {
      if (!ID.test(id)) return res.status(404).end();
      const [m] = await redis([['HGET', 'qcb:meta', id]]);
      if (!m) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
      const meta = JSON.parse(m), keys = Array.from({ length: meta.n }, (_, i) => 'qcb:' + id + ':' + i);
      const [parts] = await redis([['MGET', ...keys]]);
      if (!parts || parts.some(p => p == null)) return res.status(404).end();
      const buf = Buffer.concat(parts.map(p => Buffer.from(p, 'base64')));
      res.setHeader('Content-Type', meta.type || 'application/octet-stream');
      res.setHeader('Content-Length', String(buf.length));
      res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
      if (meta.name) res.setHeader('Content-Disposition', 'inline; filename*=UTF-8\'\'' + encodeURIComponent(meta.name));
      return res.status(200).send(buf);
    }
    res.setHeader('Cache-Control', 'no-store');
    { const ctx = await A.context(req, redis); if (!ctx.ok || !ctx.can('*', 'e')) return A.deny(res, ctx.ok ? { status: 403, error: 'forbidden' } : ctx); }
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const bid = String(b.id || '').toLowerCase(), i = +b.i, n = +b.n;
      if (!ID.test(bid) || !(n >= 1 && n <= 12) || !(i >= 0 && i < n) || typeof b.b64 !== 'string' || b.b64.length > 1400000) return res.status(400).json({ error: 'bad' });
      const cmds = [['SET', 'qcb:' + bid + ':' + i, b.b64]];
      if (i === n - 1) cmds.push(['HSET', 'qcb:meta', bid, JSON.stringify({ n, type: String(b.type || '').slice(0, 100), name: String(b.name || '').slice(0, 200), size: +b.size || 0, at: Date.now() })]);
      await redis(cmds);
      return res.status(200).json({ ok: true, id: bid });
    }
    if (req.method === 'DELETE') {
      if (!ID.test(id)) return res.status(400).json({ error: 'id' });
      const [m] = await redis([['HGET', 'qcb:meta', id]]);
      const n = m ? (JSON.parse(m).n || 0) : 0;
      await redis([['HDEL', 'qcb:meta', id], ...(n ? [['DEL', ...Array.from({ length: n }, (_, i) => 'qcb:' + id + ':' + i)]] : [])]);
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
};
