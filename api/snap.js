// GET /api/snap                → {today, dates:[ngày có thay đổi], first, detail:{ngày:[khoá]}} – để chọn ngày xem lại
// GET /api/snap?dl=YYYY-MM-DD  → toàn bộ dữ liệu đã lưu cuối ngày đó (chỉ Admin) – để tải bản sao lưu
// --- Sao lưu tự động về ổ NAS (chỉ ĐỌC, dùng khoá BACKUP_KEY đặt trong Vercel, gửi qua header x-backup-key) ---
// GET /api/snap?nas=keys        → danh sách khoá dữ liệu, mỗi dòng: <khoá đã mã hoá URL>\t<kiểu>
// GET /api/snap?nas=get&k=<khoá> → {k, type, ttl, v} – nội dung đầy đủ của 1 khoá
// GET /api/snap?nas=blobs       → danh sách tệp/ảnh, mỗi dòng: <id>\t<đuôi tệp>\t<tên tệp đã mã hoá URL>  (tải tệp qua /api/qc-blob?id=)
const A = require('./_auth');
const SN = require('./_snap');
const crypto = require('crypto'), zlib = require('zlib');
const SKIP = [/^snap:/, /^snapidx:/, /^qcb:[a-f0-9]+:\d+$/, /^nv:lock:/, /^remind:sent:/];
function nasOk(req) {
  const want = String(process.env.BACKUP_KEY || '').trim(), got = String(req.headers['x-backup-key'] || '').trim();
  if (want.length < 24 || !got) return false;
  const a = crypto.createHash('sha256').update(want).digest(), b = crypto.createHash('sha256').update(got).digest();
  return crypto.timingSafeEqual(a, b);
}
function send(req, res, type, body) {
  res.setHeader('Content-Type', type);
  if (/\bgzip\b/.test(String(req.headers['accept-encoding'] || '')) && body.length > 2048) { res.setHeader('Content-Encoding', 'gzip'); return res.status(200).send(zlib.gzipSync(Buffer.from(body))); }
  return res.status(200).send(body);
}
async function nas(req, res, redis) {
  if (!String(process.env.BACKUP_KEY || '').trim()) return res.status(503).json({ error: 'no_key', message: 'Chưa đặt BACKUP_KEY trong Vercel' });
  if (!nasOk(req)) { await new Promise(r => setTimeout(r, 800)); return res.status(401).json({ error: 'key', message: 'Sai khoá sao lưu' }); }
  const m = String(req.query.nas);
  if (m === 'keys') {
    let cur = '0', all = [];
    for (let i = 0; i < 500; i++) { const [r] = await redis([['SCAN', cur, 'COUNT', '1000']]); cur = String(r[0]); all = all.concat(r[1] || []); if (cur === '0') break; }
    const keys = [...new Set(all)].filter(k => !SKIP.some(x => x.test(k))).sort();
    const types = keys.length ? await redis(keys.map(k => ['TYPE', k])) : [];
    return send(req, res, 'text/plain; charset=utf-8', keys.map((k, i) => encodeURIComponent(k) + '\t' + types[i]).join('\n') + '\n');
  }
  if (m === 'get') {
    const k = String(req.query.k || '');
    if (!k || SKIP.some(x => x.test(k))) return res.status(400).json({ error: 'k' });
    const [t, ttl] = await redis([['TYPE', k], ['TTL', k]]);
    const cmd = { string: ['GET', k], hash: ['HGETALL', k], list: ['LRANGE', k, '0', '-1'], set: ['SMEMBERS', k], zset: ['ZRANGE', k, '0', '-1', 'WITHSCORES'] }[t];
    if (!cmd) return res.status(404).json({ error: 'none', type: t });
    let [v] = await redis([cmd]);
    if (t === 'hash' && Array.isArray(v)) { const o = {}; for (let i = 0; i < v.length; i += 2) o[v[i]] = v[i + 1]; v = o; }
    return send(req, res, 'application/json; charset=utf-8', JSON.stringify({ k, type: t, ttl, v }));
  }
  if (m === 'blobs') {
    const [h] = await redis([['HGETALL', 'qcb:meta']]), out = [];
    for (let i = 0; h && i < h.length; i += 2) {
      let me = {}; try { me = JSON.parse(h[i + 1]) || {}; } catch (e) {}
      const nm = String(me.name || ''), ext = ((nm.match(/\.([A-Za-z0-9]{1,6})$/) || [])[1] || String(me.type || '').split('/')[1] || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'bin';
      if (/^[a-f0-9]{16,64}$/.test(h[i])) out.push(h[i] + '\t' + ext + '\t' + encodeURIComponent(nm));
    }
    return send(req, res, 'text/plain; charset=utf-8', out.join('\n') + '\n');
  }
  return res.status(400).json({ error: 'nas' });
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const redis = A.makeRedis();
  if (!redis) return res.status(503).json({ configured: false });
  try {
    if (req.query && req.query.nas) return await nas(req, res, redis);
    const ctx = await A.context(req, redis);
    if (!ctx.ok) return A.deny(res, ctx);
    const dl = req.query && req.query.dl;
    if (dl) {
      if (!(await A.owner(req, redis))) return res.status(403).json({ error: 'forbidden', message: 'Chỉ chủ app tải được bản sao lưu' });
      if (!SN.okDate(dl)) return res.status(400).json({ error: 'date' });
      const r = await SN.dumpAt(redis, dl), data = {};
      for (const k in r.data) { const o = {}; for (const id in r.data[k]) { try { o[id] = JSON.parse(r.data[k][id]); } catch (e) { o[id] = r.data[k][id]; } } data[k] = o; }
      return res.status(200).json({ app: 'SunBlanca DV02.3', date: dl, exportedAt: new Date().toISOString(), from: r.from, data });
    }
    const detail = await SN.listDetail(redis), dates = Object.keys(detail).sort();
    const own = await A.owner(req, redis);
    return res.status(200).json({ today: SN.vnDate(), dates, first: dates[0] || null, detail: own ? detail : undefined });
  } catch (e) { return res.status(500).json({ error: String(e && e.message || e) }); }
};
