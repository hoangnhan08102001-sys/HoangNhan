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
const A = require('./_auth');
const SN = require('./_snap');
const AU = require('./_audit');

async function redis(cmds) {
  const r = await fetch(URL_.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) { let m = ''; try { m = (await r.text()).replace(/\s+/g, ' ').slice(0, 200); } catch (_) {} throw new Error('Redis HTTP ' + r.status + (m ? ' – ' + m : '')); }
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
  try {
    const ctx = await A.context(req, redis);
    if (ctx.mode === 'pin') { if (PIN && String(req.headers['x-app-pin'] || '') !== PIN) return res.status(401).json({ error: 'Sai mã PIN' }); }
    else if (!ctx.ok || !ctx.can('nt', 'v')) return A.deny(res, ctx.ok ? { status: 403, error: 'forbidden' } : ctx);
    if (req.method === 'POST' && ctx.mode === 'ms' && !ctx.can('nt', 'e')) return A.deny(res, { status: 403, error: 'forbidden' });
    const asof = req.query && req.query.asof;
    if (req.method !== 'GET' && asof) return res.status(409).json({ error: 'Đang xem dữ liệu ngày cũ – không sửa được' });
    if (req.method === 'GET' && SN.okDate(asof) && asof < SN.vnDate()) {
      const vv = +asof.replace(/-/g, '');
      if (req.query.v !== undefined && Number(req.query.v) === vv) return res.status(200).json({ same: true, ver: vv });
      const r = await SN.readAt(redis, [P + ':items'], asof), s = r.data[P + ':items'], items = {};
      for (const id in s) { try { items[id] = JSON.parse(s[id]); } catch (e) {} }
      return res.status(200).json({ ver: vv, items, asof, from: r.from[P + ':items'] });
    }
    if (req.method === 'GET') {
      await SN.ensureBase(redis, [P + ':items']).catch(() => {});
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
      const cmds = [], aud = [];
      const ids = [...set.map(s => String((s && s.id) || '')), ...del.map(String)].filter(x => ID_RE.test(x));
      const curA = ids.length ? await redis(ids.map(x => ['HGET', P + ':items', x])) : [], CUR = {}; ids.forEach((x, i) => { CUR[x] = AU.parse(curA[i]); });
      for (const s of set) {
        if (!s || !ID_RE.test(String(s.id || '')) || !s.data || typeof s.data !== 'object') continue;
        const nw = clean(s.data); cmds.push(['HSET', P + ':items', String(s.id), JSON.stringify(nw)]); aud.push({ p: 'nt', c: 'nghiemthu', id: String(s.id), act: CUR[String(s.id)] ? 'edit' : 'add', old: CUR[String(s.id)], now: nw });
      }
      for (const id of del) if (ID_RE.test(String(id || ''))) { cmds.push(['HDEL', P + ':items', String(id)]); if (CUR[String(id)]) aud.push({ p: 'nt', c: 'nghiemthu', id: String(id), act: 'del', old: CUR[String(id)] }); }
      cmds.push(['INCR', P + ':ver']);
      const vi = cmds.length - 1;
      cmds.push(...SN.snapCmds([P + ':items']));
      cmds.push(...AU.cmds(req, ctx, aud));
      const r = await redis(cmds);
      return res.status(200).json({ ok: true, ver: r[vi], changed: vi });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: String((e && e.message) || e) });
  }
};
