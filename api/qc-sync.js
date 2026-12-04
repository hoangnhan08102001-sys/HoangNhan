// Đồng bộ dữ liệu "Theo dõi đổ bê tông" (đợt đổ, mặt bằng, hồ sơ CL, vật liệu…) – Upstash Redis.
// Mỗi bộ sưu tập là một hash "qc:<tên>"; "qc:ver" tăng sau mỗi lần ghi, "qc:cv" ghi phiên bản của từng bộ.
// GET  /api/qc-sync?v=<phiên bản máy đang có>  → chỉ trả các bộ đã thay đổi
// POST /api/qc-sync  {items:[{path:"pours/abc", data:{…}} | {path:"pours/abc", del:true} | {path:"pours/abc", patch:{…}}]}
const COLS = ['pours', 'plans', 'log', 'hscl', 'vl', 'mbrep', 'cfg', 'users', 'sanluong', 'ipc', 'haohut', 'slreports', 'slplans'];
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
      const [ver, cvRaw] = await redis([['GET', 'qc:ver'], ['HGETALL', 'qc:cv']]);
      const v = +ver || 0, have = req.query && req.query.v !== undefined ? +req.query.v : -1;
      if (have === v) return res.status(200).json({ ver: v, same: true });
      const cv = {}; for (let j = 0; j < (cvRaw || []).length; j += 2) cv[cvRaw[j]] = +cvRaw[j + 1] || 0;
      const want = COLS.filter(c => have < 0 || (cv[c] || 0) > have);
      const out = want.length ? await redis(want.map(c => ['HGETALL', 'qc:' + c])) : [];
      const data = {};
      want.forEach((c, i) => { const a = out[i] || [], o = {}; for (let j = 0; j < a.length; j += 2) { try { o[a[j]] = JSON.parse(a[j + 1]); } catch (e) {} } data[c] = o; });
      return res.status(200).json({ ver: v, data, full: have < 0 });
    }
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const items = Array.isArray(b.items) ? b.items : [b];
      if (!items.length || items.length > 500) return res.status(400).json({ error: 'items' });
      const parsed = [];
      for (const it of items) {
        const [c, id, extra] = String(it.path || '').split('/');
        if (!COLS.includes(c) || !ID.test(id || '') || extra !== undefined) return res.status(400).json({ error: 'path' });
        if (!it.del && !(it.data && typeof it.data === 'object') && !(it.patch && typeof it.patch === 'object')) return res.status(400).json({ error: 'data' });
        parsed.push({ c, id, it });
      }
      // patch: đọc bản hiện có rồi gộp trường
      const pt = parsed.filter(p => p.it.patch);
      const cur = pt.length ? await redis(pt.map(p => ['HGET', 'qc:' + p.c, p.id])) : [];
      const cmds = [], touched = new Set();
      parsed.forEach(p => {
        touched.add(p.c);
        if (p.it.del) cmds.push(['HDEL', 'qc:' + p.c, p.id]);
        else if (p.it.patch) { let o = {}; try { o = JSON.parse(cur[pt.indexOf(p)] || '{}') || {}; } catch (e) {} cmds.push(['HSET', 'qc:' + p.c, p.id, JSON.stringify(Object.assign(o, p.it.patch))]); }
        else cmds.push(['HSET', 'qc:' + p.c, p.id, JSON.stringify(p.it.data)]);
      });
      const [nv] = await redis([['INCR', 'qc:seq']]);
      cmds.push(['HSET', 'qc:cv', ...[...touched].flatMap(c => [c, String(nv)])]);
      cmds.push(['EVAL', "local c=tonumber(redis.call('GET',KEYS[1]) or '0') if tonumber(ARGV[1])>c then redis.call('SET',KEYS[1],ARGV[1]) end return 1", '1', 'qc:ver', String(nv)]);
      await redis(cmds);
      return res.status(200).json({ ver: nv });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
};
