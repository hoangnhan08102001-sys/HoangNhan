// Phân quyền dùng chung cho các API.
// - Chưa bật phân quyền (perm.enabled = false): giữ cách cũ – mã PIN chung APP_PIN.
// - Đã bật: mỗi yêu cầu phải kèm "Authorization: Bearer <ID token Microsoft>" của người dùng.
//   Máy chủ kiểm tra chữ ký token bằng khoá công khai của Microsoft, lấy email, tra bảng quyền trong Redis (khoá "perm").
// Quyền mỗi trang: '' = không xem, 'v' = chỉ xem, 'e' = xem và sửa. Admin (perm.admins) có toàn quyền.
const crypto = require('crypto');

const PAGES = ['reg', 'hs', 'vl', 'hsnt', 'hsvl', 'hsipc', 'kh', 'nt', 'ctk', 'fc', 'td', 'sl', 'qs', 'hh', 'hht', 'ipc', 'ps', 'bill', 'hd', 'hst', 'tb'];
// 'hst' = Báo cáo HST (doanh thu, đối tác, nhân sự, lesson learn – số liệu nhạy cảm) – không kế thừa, phải cấp riêng
// 'hd' = Hỏi đáp hợp đồng (tab hỏi đáp trong Theo dõi IPC, tốn phí API mỗi câu hỏi) – không kế thừa từ mục khác, phải cấp riêng
// đầu mục tách ra sau: người chưa được lưu lại theo bảng mới (u.v2) thì lấy theo quyền của mục gốc
const PARENT = { hsipc: 'ipc', qs: 'sl', hht: 'hh', ps: 'ipc', bill: 'ipc' };
// tách thêm đợt 3: 'hsnt' (Hồ sơ nghiệm thu công việc) – người chưa lưu theo bảng mới (u.v3) lấy theo quyền 'hs'
const PARENT3 = { hsnt: 'hs', hsvl: 'vl' };
// đợt 4: 'ctk' (Combine thiết kế) – người chưa lưu theo bảng mới (u.v4) lấy theo quyền 'reg'
const PARENT4 = { ctk: 'reg', tb: 'ipc' }; // tb = Thiết bị (chi phí thiết bị) – mặc định theo quyền Theo dõi IPC
// đợt 5: 'fc' (Báo cáo hình ảnh Flycam) – người chưa lưu theo bảng mới (u.v5) lấy theo quyền 'reg'
const PARENT5 = { fc: 'reg' };
const pageOf = (u, k) => { if (!u || !u.p) return ''; if (u.p[k]) return u.p[k]; if (!u.v5 && PARENT5[k]) return u.p[PARENT5[k]] || ''; if (!u.v4 && PARENT4[k]) return u.p[PARENT4[k]] || ''; if (!u.v3 && PARENT3[k]) return u.p[PARENT3[k]] || ''; return (!u.v2 && PARENT[k] && u.p[PARENT[k]]) || ''; };
// Chủ app: người duy nhất xem/sửa được Phân quyền, Lịch sử chỉnh sửa và Bản lưu theo ngày.
// Đổi bằng biến môi trường APP_OWNER trên Vercel (nhiều email cách nhau dấu phẩy).
const OWNERS = String(process.env.APP_OWNER || 'hoangnhan.nguyen@solenc.vn').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
const isOwner = (email) => !!email && OWNERS.includes(String(email).toLowerCase());
// xác định chủ app theo token Microsoft (dùng được cả khi chưa bật phân quyền)
async function owner(req, redis) {
  const m = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || ''));
  if (!m) return null;
  const { ms } = await loadPerm(redis);
  if (!ms.client) return null;
  try { const w = await verify(m[1], ms); return isOwner(w.email) ? w : null; } catch (e) { return null; }
}

// chủ app hoặc Admin trong bảng phân quyền: được chỉnh bảng phân quyền và nhắc nhở (lịch sử, bản lưu vẫn chỉ chủ app)
async function manager(req, redis) {
  const m = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || ''));
  if (!m) return null;
  const { perm, ms } = await loadPerm(redis);
  if (!ms.client) return null;
  try { const w = await verify(m[1], ms); return isOwner(w.email) || (perm.admins || []).includes(w.email) ? w : null; } catch (e) { return null; }
}

function env() {
  const e = process.env, k = Object.keys(e);
  const url = e.KV_REST_API_URL || e.UPSTASH_REDIS_REST_URL || e[k.find(x => /REST_API_URL$|REDIS_REST_URL$/.test(x))];
  const tok = e.KV_REST_API_TOKEN || e.UPSTASH_REDIS_REST_TOKEN || e[k.find(x => /REST_API_TOKEN$|REDIS_REST_TOKEN$/.test(x) && !/READ_ONLY/.test(x))];
  return { url, tok };
}
function makeRedis() {
  const { url, tok } = env();
  if (!url || !tok) return null;
  return async cmds => {
    const r = await fetch(url.replace(/\/$/, '') + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
    if (!r.ok) { let m = ''; try { m = (await r.text()).replace(/\s+/g, ' ').slice(0, 200); } catch (_) {} throw new Error('Redis HTTP ' + r.status + (m ? ' – ' + m : '')); }
    return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
  };
}

const b64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
let JW = { tenant: '', at: 0, keys: {} };
async function jwk(tenant, kid) {
  if (JW.tenant !== tenant || Date.now() - JW.at > 6 * 3600e3 || !JW.keys[kid]) {
    const r = await fetch('https://login.microsoftonline.com/' + encodeURIComponent(tenant) + '/discovery/v2.0/keys');
    if (!r.ok) throw new Error('Không lấy được khoá Microsoft (' + r.status + ')');
    const j = await r.json(), keys = {};
    for (const k of j.keys || []) if (k.kid) keys[k.kid] = k;
    JW = { tenant, at: Date.now(), keys };
  }
  return JW.keys[kid];
}
async function verify(token, cfg) {
  const p = String(token || '').split('.');
  if (p.length !== 3) throw new Error('token');
  const h = JSON.parse(b64u(p[0]).toString('utf8')), body = JSON.parse(b64u(p[1]).toString('utf8'));
  if (h.alg !== 'RS256') throw new Error('alg');
  const k = await jwk(cfg.tenant, h.kid);
  if (!k) throw new Error('kid');
  const key = crypto.createPublicKey({ key: { kty: k.kty, n: k.n, e: k.e }, format: 'jwk' });
  const ok = crypto.verify('RSA-SHA256', Buffer.from(p[0] + '.' + p[1]), key, b64u(p[2]));
  if (!ok) throw new Error('sig');
  const now = Date.now() / 1000;
  if (body.aud !== cfg.client) throw new Error('aud');
  if (cfg.tenant && body.tid && String(body.tid).toLowerCase() !== String(cfg.tenant).toLowerCase() && /^[0-9a-f-]{36}$/i.test(cfg.tenant)) throw new Error('tid');
  if (!(body.exp > now - 120) || (body.nbf && body.nbf > now + 300)) throw new Error('exp');
  const email = String(body.preferred_username || body.upn || body.email || '').toLowerCase();
  if (!email) throw new Error('email');
  return { email, name: body.name || email };
}

function parse(s, d) { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } }

// Đọc cấu hình phân quyền + cấu hình đăng nhập Microsoft
// nhớ tạm 30 giây trong máy chủ đang chạy (giảm số lệnh Upstash: mỗi lần trang hỏi dữ liệu không phải đọc lại cấu hình quyền)
let PC = { at: 0, v: null };
function clearPerm() { PC = { at: 0, v: null }; }
async function loadPerm(redis) {
  if (PC.v && Date.now() - PC.at < 30000) { const [p, ms] = JSON.parse(PC.v); return build(p, ms); }
  const [p, ms] = await redis([['GET', 'perm'], ['HGET', 'c:settings', 'ms']]);
  PC = { at: Date.now(), v: JSON.stringify([p, ms]) };
  return build(p, ms);
}
function build(p, ms) {
  const perm = parse(p, {}) || {};
  perm.admins = (perm.admins || []).map(x => String(x).toLowerCase());
  perm.users = perm.users || {};
  return { perm, ms: parse(ms, {}) || {} };
}

// Xác định người gọi. Trả về ctx: {ok, status, error, mode, email, name, admin, pages, can(page, lvl)}
async function context(req, redis) {
  const { perm, ms } = await loadPerm(redis);
  if (!perm.enabled) {
    const PIN = process.env.APP_PIN;
    const ok = !PIN || String(req.headers['x-app-pin'] || '') === String(PIN);
    return { ok, status: ok ? 200 : 401, error: ok ? '' : 'pin', mode: 'pin', admin: ok, perm, ms, can: () => ok };
  }
  const m = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || ''));
  if (!m) return { ok: false, status: 401, error: 'login', mode: 'ms', perm, ms, can: () => false };
  let who;
  try { who = await verify(m[1], ms); } catch (e) { return { ok: false, status: 401, error: 'login', detail: String(e.message || e), mode: 'ms', perm, ms, can: () => false }; }
  const admin = perm.admins.includes(who.email);
  const u = perm.users[who.email] || null;
  const pages = {};
  for (const k of PAGES) pages[k] = admin ? 'e' : pageOf(u, k);
  const any = admin || PAGES.some(k => pages[k]);
  const can = (page, lvl) => {
    if (admin) return true;
    const list = Array.isArray(page) ? page : [page];
    return list.some(pg => pg === '*' ? any && (lvl !== 'e' || PAGES.some(k => pages[k] === 'e')) : (lvl === 'e' ? pages[pg] === 'e' : !!pages[pg]));
  };
  return { ok: any, status: any ? 200 : 403, error: any ? '' : 'noaccess', mode: 'ms', email: who.email, name: (u && u.n) || who.name, admin, pages, perm, ms, can };
}

function deny(res, ctx) {
  return res.status(ctx.status || 403).json({ error: ctx.error || 'forbidden', message: ctx.error === 'login' ? 'Cần đăng nhập Microsoft' : ctx.error === 'noaccess' ? 'Tài khoản chưa được cấp quyền' : ctx.error === 'pin' ? 'Sai mã PIN' : 'Bạn không có quyền sửa mục này' });
}

module.exports = { PAGES, PARENT, pageOf, OWNERS, isOwner, owner, manager, makeRedis, context, deny, loadPerm, clearPerm, verify };
