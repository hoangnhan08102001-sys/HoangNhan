// GET /api/audit?n=2000 → {rows:[{t,u,n,p,c,id,l,a,ch:[{f,a,b}]}], total} – chỉ Admin (hoặc người có mã PIN khi chưa bật phân quyền)
const A = require('./_auth');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const redis = A.makeRedis();
  if (!redis) return res.status(503).json({ configured: false });
  try {
    const own = await A.owner(req, redis);
    if (!own) return res.status(403).json({ error: 'forbidden', message: 'Chỉ chủ app xem được lịch sử chỉnh sửa' });
    const n = Math.max(1, Math.min(20000, +((req.query && req.query.n) || 3000) || 3000));
    const [rows, total] = await redis([['LRANGE', 'audit', '0', String(n - 1)], ['LLEN', 'audit']]);
    const out = []; for (const r of rows || []) { try { out.push(JSON.parse(r)); } catch (e) {} }
    return res.status(200).json({ rows: out, total: +total || 0 });
  } catch (e) { return res.status(500).json({ error: String(e && e.message || e) }); }
};
