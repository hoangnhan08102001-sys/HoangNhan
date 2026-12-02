// API đồng bộ cho app "Kế hoạch nghiệm thu SOL EC" – chạy trên Vercel (Node 18+).
// Kho dữ liệu: Upstash Redis (Vercel Marketplace) qua REST API.
//   Biến môi trường (Vercel tự thêm khi gắn Upstash Redis):
//     KV_REST_API_URL + KV_REST_API_TOKEN   hoặc   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
//   Mã PIN của đội (khuyến nghị):  NT_PIN   (nếu không có sẽ dùng APP_PIN)
//   Tiền tố khoá Redis (tuỳ chọn): NT_PREFIX  – mặc định "sol-nt"
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PIN = process.env.NT_PIN || process.env.APP_PIN || '';
const P = process.env.NT_PREFIX || 'sol-nt';
const FIELDS = ['d', 'rq', 't', 'w', 'loc', 'bm', 's', 'nt', 'tv', 'pmu', 'gc', 'st'];
const ID_RE = /^[A-Za-z0-9._~:@+-]{1,200}$/;

async function redis(cmds) {
  const r = await fetch(URL_.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error('Redis HTTP ' + r.status);
  const out = await r.json();
  return out.map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
function clean(d) {
  const o = {};
  for (const k of FIELDS) o[k] = String(d && d[k] != null ? d[k] : '').slice(0, 2000);
  if (!o.s) o.s = 'I';
  return o;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOK) return res.status(503).json({ error: 'Chưa gắn kho dữ liệu Upstash Redis' });
  if (PIN && String(req.headers['x-app-pin'] || '') !== PIN) return res.status(401).json({ error: 'Sai mã PIN' });
  try {
    if (req.method === 'GET') {
      const v = Number(req.query && req.query.v != null ? req.query.v : -1);
      const [ver] = await redis([['GET', P + ':ver']]);
      const cur = Number(ver || 0);
      if (v === cur) return res.status(200).json({ same: true, ver: cur });
      const [flat] = await redis([['HGETALL', P + ':items']]);
      const items = {};
      for (let i = 0; i + 1 < (flat || []).length; i += 2) {
        try { items[flat[i]] = JSON.parse(flat[i + 1]); } catch (e) { /* bỏ qua dòng hỏng */ }
      }
      return res.status(200).json({ ver: cur, items });
    }
    if (req.method === 'POST') {
      let b = req.body;
      if (typeof b === 'string') b = JSON.parse(b || '{}');
      const set = Array.isArray(b && b.set) ? b.set : [];
      const del = Array.isArray(b && b.del) ? b.del : [];
      if (set.length + del.length > 1000) return res.status(400).json({ error: 'Quá nhiều dòng trong một lần gửi' });
      const cmds = [];
      for (const s of set) {
        if (!s || !ID_RE.test(String(s.id || '')) || !s.data || typeof s.data !== 'object') continue;
        cmds.push(['HSET', P + ':items', String(s.id), JSON.stringify(clean(s.data))]);
      }
      for (const id of del) if (ID_RE.test(String(id || ''))) cmds.push(['HDEL', P + ':items', String(id)]);
      cmds.push(['INCR', P + ':ver']);
      const r = await redis(cmds);
      return res.status(200).json({ ok: true, ver: r[r.length - 1], changed: cmds.length - 1 });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e) });
  }
};
