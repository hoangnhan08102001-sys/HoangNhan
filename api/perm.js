// Phân quyền người dùng.
// GET  /api/perm            → {enabled, cfg:{tenant,client}, me:{email,name,admin,pages}|null, error?}
// GET  /api/perm?all=1      → thêm toàn bộ bảng quyền (chỉ Admin)
// POST /api/perm {action:'enable'}            – bật phân quyền: cần mã PIN cũ + đăng nhập Microsoft; người bật thành Admin đầu tiên
// POST /api/perm {action:'save', perm:{...}}  – lưu bảng quyền (chỉ Admin)
// POST /api/perm {action:'disable'}           – tắt phân quyền, quay lại mã PIN chung (chỉ Admin)
const A = require('./_auth');
const AU = require('./_audit');
const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const redis = A.makeRedis();
  if (!redis) return res.status(503).json({ configured: false });
  try {
    const { perm, ms } = await A.loadPerm(redis);
    const cfg = { tenant: ms.tenant || '', client: ms.client || '' };
    // người gọi theo token Microsoft (nếu có), kể cả khi chưa bật phân quyền
    let who = null;
    const m = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || ''));
    if (m && cfg.client) { try { who = await A.verify(m[1], cfg); } catch (e) { who = null; } }
    const isAdmin = who && perm.admins.includes(who.email);
    const isOwn = !!(who && A.isOwner(who.email));
    const me = () => {
      if (!who) return null;
      const u = perm.users[who.email] || null, pages = {};
      for (const k of A.PAGES) pages[k] = isAdmin ? 'e' : A.pageOf(u, k);
      return { email: who.email, name: (u && u.n) || who.name, admin: !!isAdmin, owner: isOwn, pages };
    };
    const PIN = process.env.APP_PIN;
    const pinOk = !PIN || String(req.headers['x-app-pin'] || '') === String(PIN);

    if (req.method === 'GET') {
      const out = { enabled: !!perm.enabled, cfg, me: me(), pinOk };
      if (req.query && req.query.all && (isOwn || isAdmin)) out.perm = { admins: perm.admins, users: perm.users, enabled: !!perm.enabled, at: perm.at || null, by: perm.by || null };
      return res.status(200).json(out);
    }
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      if (b.action === 'enable') {
        if (perm.enabled) return res.status(409).json({ error: 'Phân quyền đã được bật' });
        if (!pinOk) return res.status(401).json({ error: 'pin', message: 'Cần mã PIN của đội để bật phân quyền' });
        if (who && !isOwn) return res.status(403).json({ error: 'forbidden', message: 'Chỉ chủ app được bật phân quyền' });
        if (!who) return res.status(401).json({ error: 'login', message: 'Cần đăng nhập Microsoft trước khi bật phân quyền' });
        const np = { enabled: true, admins: [...new Set([...(perm.admins || []), who.email])], users: perm.users || {}, at: Date.now(), by: who.email };
        A.clearPerm(); await redis([['SET', 'perm', JSON.stringify(np)], ...AU.cmds(req, { mode: 'ms', email: who.email, name: who.name }, [{ p: 'perm', c: 'perm', id: 'bật phân quyền', act: 'edit', old: { enabled: false }, now: { enabled: true, admins: np.admins.join(', ') } }])]);
        return res.status(200).json({ ok: true });
      }
      if (!isOwn && !isAdmin) return res.status(403).json({ error: 'forbidden', message: 'Chỉ chủ app hoặc Admin được thay đổi phân quyền' });
      if (b.action === 'disable') {
        if (!isOwn) return res.status(403).json({ error: 'forbidden', message: 'Chỉ chủ app được tắt phân quyền' });
        A.clearPerm(); await redis([['SET', 'perm', JSON.stringify({ ...perm, enabled: false, at: Date.now(), by: who && who.email })], ...AU.cmds(req, who ? { mode: 'ms', email: who.email, name: who.name } : null, [{ p: 'perm', c: 'perm', id: 'tắt phân quyền', act: 'edit', old: { enabled: true }, now: { enabled: false } }])]);
        return res.status(200).json({ ok: true });
      }
      if (b.action === 'save') {
        const p = b.perm || {};
        const admins = [...new Set((p.admins || []).map(x => String(x).trim().toLowerCase()).filter(x => EM.test(x)))];
        if (perm.enabled && who && !admins.includes(who.email)) admins.push(who.email); // không tự khoá mình
        if (!isOwn) for (const e of perm.admins || []) if (A.isOwner(e) && !admins.includes(e)) admins.push(e); // Admin không bỏ được quyền của chủ app
        if (perm.enabled && !admins.length) return res.status(400).json({ error: 'Cần ít nhất 1 Admin' });
        const users = {};
        for (const [em, u] of Object.entries(p.users || {})) {
          const e = String(em).trim().toLowerCase(); if (!EM.test(e)) continue;
          const pg = {}; for (const k of A.PAGES) { const v = u && u.p && u.p[k]; if (v === 'v' || v === 'e') pg[k] = v; }
          users[e] = { n: String((u && u.n) || '').slice(0, 80), p: pg, v2: true, v3: true, v4: true, v5: true };
        }
        const flat = (ad, us) => { const o = { admins: ad.join(', ') }; for (const [e, u] of Object.entries(us)) o[e] = ad.includes(e) ? 'Admin' : A.PAGES.map(k => u.p && u.p[k] ? k + ':' + (u.p[k] === 'e' ? 'Sửa' : 'Xem') : '').filter(Boolean).join(' ') || '—'; return o; };
        A.clearPerm(); await redis([['SET', 'perm', JSON.stringify({ enabled: !!perm.enabled, admins, users, at: Date.now(), by: who ? who.email : 'pin' })], ...AU.cmds(req, who ? { mode: 'ms', email: who.email, name: who.name } : null, [{ p: 'perm', c: 'perm', id: 'bảng phân quyền', act: 'edit', old: flat(perm.admins || [], perm.users || {}), now: flat(admins, users) }])]);
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: 'action' });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
};
