// GET /api/snap                → {today, dates:[ngày có thay đổi], first, detail:{ngày:[khoá]}} – để chọn ngày xem lại
// GET /api/snap?dl=YYYY-MM-DD  → toàn bộ dữ liệu đã lưu cuối ngày đó (chỉ Admin) – để tải bản sao lưu
const A = require('./_auth');
const SN = require('./_snap');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const redis = A.makeRedis();
  if (!redis) return res.status(503).json({ configured: false });
  try {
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
