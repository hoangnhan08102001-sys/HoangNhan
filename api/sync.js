// Đồng bộ dữ liệu Register DV02.3 giữa các máy – lưu trong Upstash Redis (Vercel Storage).
const A = require('./_auth');
const SN = require('./_snap');
const AU = require('./_audit');
const COLS = ['regedits', 'ncredits', 'regsets', 'ncrset', 'bvset', 'tiendo', 'settings'];
// trang (quyền) ứng với từng bộ dữ liệu
const PG = { regedits: 'reg', ncredits: 'reg', regsets: 'reg', ncrset: 'reg', bvset: 'reg', tiendo: 'td', settings: '*' };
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
  const redis = async cmds => {
    const r = await fetch(url.replace(/\/$/, '') + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
    if (!r.ok) { let m = ''; try { m = (await r.text()).replace(/\s+/g, ' ').slice(0, 200); } catch (_) {} throw new Error('Redis HTTP ' + r.status + (m ? ' – ' + m : '')); }
    return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
  };
  try {
    const ctx = await A.context(req, redis);
    if (!ctx.ok) return A.deny(res, ctx);
    const asof = req.query && req.query.asof;
    if (req.method !== 'GET' && asof) return res.status(409).json({ error: 'asof', message: 'Đang xem dữ liệu ngày cũ – không sửa được' });
    if (req.method === 'GET' && SN.okDate(asof) && asof < SN.vnDate()) {
      const cols = COLS.filter(c => ctx.can(PG[c], 'v')), v = +asof.replace(/-/g, '');
      if (req.query.v !== undefined && +req.query.v === v) return res.status(200).json({ ver: v, same: true });
      const r = await SN.readAt(redis, cols.map(c => 'c:' + c), asof), data = {}, from = {};
      cols.forEach(c => { const o = {}, s = r.data['c:' + c]; for (const id in s) { try { o[id] = JSON.parse(s[id]); } catch (e) {} } data[c] = o; from[c] = r.from['c:' + c]; });
      // cài đặt (link SharePoint, đăng nhập Microsoft) luôn lấy bản hiện tại
      if (data.settings) { const [cur] = await redis([['HGETALL', 'c:settings']]); const o = {}; for (let j = 0; j < (cur || []).length; j += 2) { try { o[cur[j]] = JSON.parse(cur[j + 1]); } catch (e) {} } data.settings = o; }
      return res.status(200).json({ ver: v, data, asof, from });
    }
    if (req.method === 'GET') {
      const [ver, cvRaw] = await redis([['GET', 'ver'], ['HGETALL', 'cv']]);
      const v = +ver || 0, have = req.query && req.query.v !== undefined ? +req.query.v : -1;
      if (req.query && req.query.v !== undefined && +req.query.v === v) return res.status(200).json({ ver: v, same: true });
      if (!(req.query && req.query.v !== undefined) || +req.query.v < 0) await SN.ensureBase(redis, COLS.filter(c => c !== 'settings').map(c => 'c:' + c)).catch(() => {});
      /* máy mới (p=1): chỉ gửi các bộ đã đổi kể từ phiên bản máy đang có – giảm băng thông */
      const cv = {}; for (let j = 0; j < (cvRaw || []).length; j += 2) cv[cvRaw[j]] = +cvRaw[j + 1] || 0;
      const part = have >= 0 && req.query.p === '1' && Object.keys(cv).length > 0;
      const cols = part ? COLS.filter(c => (cv[c] || 0) > have) : COLS;
      const out = cols.length ? await redis(cols.map(c => ['HGETALL', 'c:' + c])) : [];
      const data = {};
      cols.forEach((c, i) => { if (!ctx.can(PG[c], 'v')) return; const a = out[i] || [], o = {}; for (let j = 0; j < a.length; j += 2) { try { o[a[j]] = JSON.parse(a[j + 1]); } catch (e) {} } data[c] = o; });
      return res.status(200).json(part ? { ver: v, data, part: true } : { ver: v, data });
    }
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const items = Array.isArray(b.items) ? b.items : [b];
      if (!items.length || items.length > 500) return res.status(400).json({ error: 'items' });
      const cmds = [], aud = [];
      const cur = await redis(items.map(it => { const [c, id] = String(it.path || '').split('/'); return COLS.includes(c) && ID.test(id || '') ? ['HGET', 'c:' + c, id] : ['ECHO', '']; }));
      for (const it of items) {
        const [c, id, extra] = String(it.path || '').split('/');
        if (!COLS.includes(c) || !ID.test(id || '') || extra !== undefined || !it.data || typeof it.data !== 'object') return res.status(400).json({ error: 'path' });
        if (c === 'settings' ? (id === 'ms' ? !ctx.admin : !ctx.can('reg', 'e')) : !ctx.can(PG[c], 'e')) return A.deny(res, { status: 403, error: 'forbidden' });
        cmds.push(['HSET', 'c:' + c, id, JSON.stringify(it.data)]);
        if (c !== 'settings' || id === 'sp' || id === 'ms') { const old = AU.parse(cur[items.indexOf(it)]); aud.push({ p: c === 'settings' ? 'reg' : PG[c], c, id, act: old ? 'edit' : 'add', old, now: it.data }); }
      }
      { const cs = [...new Set(items.map(it => String(it.path).split('/')[0]))];   // tăng phiên bản + ghi phiên bản từng bộ (cv) trong một lệnh
        cmds.push(['EVAL', "local n=redis.call('INCR',KEYS[1]) for i=1,#ARGV do redis.call('HSET',KEYS[2],ARGV[i],n) end return n", '2', 'ver', 'cv', ...cs]); }
      const o = await redis(cmds);
      const keys = [...new Set(items.map(it => String(it.path).split('/')[0]).filter(c => c !== 'settings'))].map(c => 'c:' + c);
      if (keys.length) await redis(SN.snapCmds(keys)).catch(() => {});
      { const ac = AU.cmds(req, ctx, aud); if (ac.length) await redis(ac).catch(() => {}); }
      return res.status(200).json({ ver: o[o.length - 1] });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
};
