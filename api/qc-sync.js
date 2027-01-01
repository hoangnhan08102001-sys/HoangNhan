// Đồng bộ dữ liệu "Theo dõi đổ bê tông" (đợt đổ, mặt bằng, hồ sơ CL, vật liệu…) – Upstash Redis.
// Mỗi bộ sưu tập là một hash "qc:<tên>"; "qc:ver" tăng sau mỗi lần ghi, "qc:cv" ghi phiên bản của từng bộ.
// GET  /api/qc-sync?v=<phiên bản máy đang có>  → chỉ trả các bộ đã thay đổi
// POST /api/qc-sync  {items:[{path:"pours/abc", data:{…}} | {path:"pours/abc", del:true} | {path:"pours/abc", patch:{…}}]}
const A = require('./_auth');
const SN = require('./_snap');
const AU = require('./_audit');
const COLS = ['pours', 'plans', 'log', 'hscl', 'vl', 'mbrep', 'cfg', 'users', 'sanluong', 'ipc', 'haohut', 'slreports', 'slplans', 'quanso', 'hsipc', 'billgs', 'tdplan', 'sl3d', 'slnhanh', 'hsnt', 'hsvl', 'ctk'];
// quyền xem (danh sách trang được đọc) và quyền sửa (trang) của từng bộ dữ liệu
const RD = { pours: ['kh', 'hs', 'vl', 'sl'], plans: ['kh'], log: ['kh', 'hs', 'vl'], mbrep: ['kh'], hscl: ['hs'], vl: ['vl'], cfg: ['*'], users: ['*'], sanluong: ['sl'], ipc: ['ipc'], haohut: ['hh', 'sl'], slreports: ['sl'], slplans: ['sl'], quanso: ['qs'], hsipc: ['hsipc'], billgs: ['bill'], tdplan: ['td'], sl3d: ['sl'], slnhanh: ['sl'], hsnt: ['hsnt'], hsvl: ['hsvl'], ctk: ['ctk'] };
const WR = { pours: 'kh', plans: 'kh', mbrep: 'kh', hscl: 'hs', vl: 'vl', sanluong: 'sl', ipc: 'ipc', haohut: 'hh', slreports: 'sl', slplans: 'sl', quanso: 'qs', hsipc: 'hsipc', billgs: 'bill', tdplan: 'td', sl3d: 'sl', slnhanh: 'sl', hsnt: 'hsnt', hsvl: 'hsvl', ctk: 'ctk' };
const CFG = { flycam: 'fc', slprog: 'sl', ckhs: 'hs', mb: 'kh', slpours: 'sl', slitems: 'sl', sltot: 'sl', slcomps: 'sl', sphs: 'hs', spvl: 'vl' };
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
      const cols = COLS.filter(c => ctx.can(RD[c], 'v')), v = +asof.replace(/-/g, '');
      if (req.query.v !== undefined && +req.query.v === v) return res.status(200).json({ ver: v, same: true });
      const r = await SN.readAt(redis, cols.map(c => 'qc:' + c), asof), data = {}, from = {};
      cols.forEach(c => { const o = {}, s = r.data['qc:' + c]; for (const id in s) { try { o[id] = JSON.parse(s[id]); } catch (e) {} } data[c] = o; from[c] = r.from['qc:' + c]; });
      return res.status(200).json({ ver: v, data, full: true, asof, from });
    }
    if (req.method === 'GET') {
      const [ver, cvRaw] = await redis([['GET', 'qc:ver'], ['HGETALL', 'qc:cv']]);
      const v = +ver || 0, have = req.query && req.query.v !== undefined ? +req.query.v : -1;
      if (have === v) return res.status(200).json({ ver: v, same: true });
      const cv = {}; for (let j = 0; j < (cvRaw || []).length; j += 2) cv[cvRaw[j]] = +cvRaw[j + 1] || 0;
      const only = String((req.query && req.query.c) || '').split(',').filter(c => COLS.includes(c));
      if (have < 0 && !only.length) await SN.ensureBase(redis, COLS.map(c => 'qc:' + c)).catch(() => {});
      const want = COLS.filter(c => ctx.can(RD[c], 'v') && (!only.length || only.includes(c)) && (have < 0 || (cv[c] || 0) > have));
      const data = {}, parts = {};
      let full = want;
      /* máy mới (p=1): chỉ gửi các bản ghi đã đổi (theo qc:dv:<bộ> = phiên bản từng bản ghi) thay vì cả bộ – giảm băng thông */
      if (have >= 0 && req.query.p === '1' && want.length) {
        const dv = await redis(want.map(c => ['HGETALL', 'qc:dv:' + c]));
        full = []; const ask = [];
        want.forEach((c, i) => { const a = dv[i] || [], ids = []; for (let j = 0; j < a.length; j += 2) if (+a[j + 1] > have) ids.push(a[j]);
          if (!ids.length) full.push(c); else ask.push([c, ids]); });
        if (ask.length) {
          const got = await redis(ask.map(([c, ids]) => ['HMGET', 'qc:' + c, ...ids]));
          ask.forEach(([c, ids], i) => { const o = {}; ids.forEach((id, k) => { const x = (got[i] || [])[k]; if (x == null) o[id] = null; else { try { o[id] = JSON.parse(x); } catch (e) {} } }); parts[c] = o; });
        }
      }
      const out = full.length ? await redis(full.map(c => ['HGETALL', 'qc:' + c])) : [];
      full.forEach((c, i) => { const a = out[i] || [], o = {}; for (let j = 0; j < a.length; j += 2) { try { o[a[j]] = JSON.parse(a[j + 1]); } catch (e) {} } data[c] = o; });
      return res.status(200).json(Object.keys(parts).length ? { ver: v, data, parts, full: have < 0 } : { ver: v, data, full: have < 0 });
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
        // log và users: ai được sửa ít nhất một trang là ghi được; cfg theo từng mục
        const need = c === 'cfg' ? (CFG[id] || '*') : (c === 'log' || c === 'users') ? '*' : WR[c];
        if (!ctx.can(need, 'e')) return A.deny(res, { status: 403, error: 'forbidden' });
        parsed.push({ c, id, it });
      }
      // patch: đọc bản hiện có rồi gộp trường
      const cur = await redis(parsed.map(p => ['HGET', 'qc:' + p.c, p.id]));
      const PGC = c => WR[c] || (c === 'log' ? 'kh' : c), aud = [];
      const cmds = [], touched = new Set();
      parsed.forEach(p => {
        touched.add(p.c);
        const old = AU.parse(cur[parsed.indexOf(p)]);
        let now = null;
        if (p.it.del) cmds.push(['HDEL', 'qc:' + p.c, p.id]);
        else if (p.it.patch) { now = Object.assign({}, old || {}, p.it.patch); cmds.push(['HSET', 'qc:' + p.c, p.id, JSON.stringify(now)]); }
        else { now = p.it.data; cmds.push(['HSET', 'qc:' + p.c, p.id, JSON.stringify(now)]); }
        if (p.c !== 'log' && p.c !== 'users' && !(p.it.del && !old)) aud.push({ p: p.c === 'cfg' ? (CFG[p.id] || 'cfg') : PGC(p.c), c: p.c, id: p.id, act: p.it.del ? 'del' : old ? 'edit' : 'add', old, now });
      });
      const [nv] = await redis([['INCR', 'qc:seq']]);
      cmds.push(['HSET', 'qc:cv', ...[...touched].flatMap(c => [c, String(nv)])]);
      [...touched].forEach(c => cmds.push(['HSET', 'qc:dv:' + c, ...parsed.filter(p => p.c === c).flatMap(p => [p.id, String(nv)])]));
      cmds.push(['EVAL', "local c=tonumber(redis.call('GET',KEYS[1]) or '0') if tonumber(ARGV[1])>c then redis.call('SET',KEYS[1],ARGV[1]) end return 1", '1', 'qc:ver', String(nv)]);
      cmds.push(...SN.snapCmds([...touched].map(c => 'qc:' + c)));
      cmds.push(...AU.cmds(req, ctx, aud));
      await redis(cmds);
      return res.status(200).json({ ver: nv });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
};
